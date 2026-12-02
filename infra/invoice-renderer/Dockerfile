FROM debian:13-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    texlive-xetex texlive-latex-extra poppler-utils fonts-noto-core fonts-noto-cjk \
    python3 python3-pil && rm -rf /var/lib/apt/lists/*
COPY render.py /opt/invoice-render.py
ENV HOME=/work TEXMFVAR=/work/texmf-var TEXMFCONFIG=/work/texmf-config \
    openin_any=p openout_any=p SOURCE_DATE_EPOCH=1767225600
USER 65532:65532
WORKDIR /work
ENTRYPOINT ["python3", "-I", "/opt/invoice-render.py"]
