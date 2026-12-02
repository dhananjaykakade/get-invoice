import base64
import io
import json
import pathlib
import re
import subprocess
import sys
import warnings

from PIL import Image, ImageOps


Image.MAX_IMAGE_PIXELS = 2_000_000
warnings.simplefilter('error', Image.DecompressionBombWarning)
ASSETS = ('logo', 'signature', 'stamp')
MAX_PAGES = 24


def run(*args):
    return subprocess.run(args, stdin=subprocess.DEVNULL, capture_output=True,
                          check=True, timeout=14).stdout


def normalize_assets(assets):
    normalized = {}
    for name in ASSETS:
        if not assets.get(name):
            continue
        try:
            data = base64.b64decode(assets[name], validate=True)
            if len(data) > 240_000:
                raise ValueError('oversized image')
            with Image.open(io.BytesIO(data), formats=('PNG', 'JPEG')) as original:
                image = ImageOps.exif_transpose(original).convert('RGBA')
                image.thumbnail((600, 320))
                path = pathlib.Path(name + '.png')
                image.save(path, optimize=True)
                normalized[path.name] = base64.b64encode(path.read_bytes()).decode('ascii')
        except (ValueError, OSError, Image.DecompressionBombError, Image.DecompressionBombWarning):
            raise SystemExit(4) from None
    return normalized


def render():
    raw = sys.stdin.buffer.read(1_650_001)
    if len(raw) > 1_650_000:
        raise ValueError('oversized renderer request')
    job = json.loads(raw)
    assets = normalize_assets(job['assets'])
    pathlib.Path('invoice.tex').write_text(job['tex'], encoding='utf-8')
    run('xelatex', '-no-shell-escape', '-interaction=nonstopmode', '-halt-on-error', 'invoice.tex')
    run('xelatex', '-no-shell-escape', '-interaction=nonstopmode', '-halt-on-error', 'invoice.tex')
    log = pathlib.Path('invoice.log').read_text(encoding='utf-8', errors='replace')
    if 'Missing character:' in log or re.search(r'Overfull \\hbox \(([2-9]|\d\d)[\d.]*pt', log):
        raise SystemExit(5)
    info = run('pdfinfo', 'invoice.pdf').decode('utf-8')
    count = int(re.search(r'^Pages:\s+(\d+)$', info, flags=re.MULTILINE).group(1))
    pdf = pathlib.Path('invoice.pdf').read_bytes()
    if not 1 <= count <= MAX_PAGES or len(pdf) > 2_000_000 or not pdf.startswith(b'%PDF-'):
        raise ValueError('invalid rendered PDF')
    result = {'pages': count}
    if job['preview']:
        run('pdftoppm', '-scale-to', '940', '-png', 'invoice.pdf', 'page')
        images = sorted(pathlib.Path('.').glob('page-*.png'), key=lambda path: int(path.stem.split('-')[-1]))
        if len(images) != count:
            raise ValueError('incomplete preview')
        result['images'] = [base64.b64encode(path.read_bytes()).decode('ascii') for path in images]
    else:
        result['pdf'] = base64.b64encode(pdf).decode('ascii')
        result['assets'] = assets
    print(json.dumps(result, separators=(',', ':')))


if __name__ == '__main__':
    try:
        render()
    except (ValueError, KeyError, OSError, AttributeError, subprocess.SubprocessError):
        sys.exit(3)
