import { currencies, money, scaled, visibleTotals, type Invoice } from "./domain";

const escaped: Record<string, string> = {
  "\\": "\\textbackslash{}", "{": "\\{", "}": "\\}", "#": "\\#", "$": "\\$",
  "%": "\\%", "&": "\\&", "_": "\\_", "^": "\\textasciicircum{}", "~": "\\textasciitilde{}",
  "<": "\\textless{}", ">": "\\textgreater{}",
};
const cjk = /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]+)/gu;

function escapeToken(token: string) {
  const chars = Array.from(token);
  return chars.map((char, i) => (chars.length > 20 && i > 0 && i % 16 === 0 ? "\\allowbreak{}" : "") + (escaped[char] ?? char)).join("");
}

export function escapeLatex(value: string) {
  return value.split(/\r\n|\r|\n/).map((line) => !line.trim() ? "\\strut{}" : line.split(cjk).map((part, index) => {
    if (index % 2) return `{\\cjkfont ${Array.from(part).join("\\allowbreak{}")}}`;
    return part.split(/\s+/u).map(escapeToken).join(" ");
  }).join("")).join("\\newline{} ");
}

function titleColor(hex: string) {
  const values = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const [r, g, b] = values.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const luminance = r * 0.2126 + g * 0.7152 + b * 0.0722;
  return 1.05 / (luminance + 0.05) >= 4.5 ? hex.slice(1) : "25322A";
}

export function invoiceLatex(invoice: Invoice) {
  const e = escapeLatex;
  const totals = visibleTotals(invoice);
  const ledger = invoice.settings.layout === "ledger";
  const contact = (party: Invoice["client"] & { phone?: string; website?: string }) =>
    [party.address, party.email, party.phone, party.website, party.taxId && `Tax ID: ${party.taxId}`].filter(Boolean).map((value) => e(value!)).join("\\newline{} ");
  const detail = [["Invoice date", invoice.invoiceDate], ["Due date", invoice.dueDate], ["Billing period", invoice.period], ["Purchase order", invoice.purchaseOrder], ["Payment terms", invoice.terms]]
    .filter(([, value]) => value).map(([label, value]) => `\\textbf{${label}}: ${e(value)}\\par`).join("\n");
  const summary = [["Subtotal", totals.subtotal], ["Discounts", totals.discounts], ["Taxes", totals.taxes], ["Additional charges", totals.charges], ["Grand total", totals.total], ["Amount paid", totals.paid], ["Outstanding balance", totals.balance]]
    .map(([label, value]) => `${label}${label === "Outstanding balance" ? " (" + invoice.currency + ")" : ""} & ${e(value)} \\\\`).join("\n");
  const lines = invoice.lines.map((line, index) =>
    `${e(line.description)} & ${e(line.quantity)} ${line.unit ? e(line.unit) : ""} & ${e(money(scaled(line.unitPrice, currencies[invoice.currency]), invoice.currency))} & ${e(line.discount)}\\% & ${e(line.tax)}\\% & ${e(totals.lines[index])} \\\\`).join("\n");
  const sections = [["Payment instructions", invoice.payment], ["Bank details", invoice.bank], ["Notes", invoice.footer], ["Terms and conditions", invoice.conditions]]
    .filter(([, value]) => value).map(([label, value]) => `\\section*{${label}}\n${e(value)}\\par`).join("\n");

  return String.raw`% Invoice Compliance — editable draft. Compile twice with XeLaTeX.
% Money uses minor units with per-line half-up rounding and tax after discount.
% The source package includes any image files referenced below.
\documentclass[10pt,a4paper]{article}
\usepackage[margin=17mm]{geometry}
\usepackage{fontspec,array,longtable,booktabs,graphicx,xcolor,fancyhdr,ragged2e}
\setmainfont{${invoice.settings.font === "serif" ? "Noto Serif" : "Noto Sans"}}
\newfontfamily\cjkfont{Noto Sans CJK SC}
\definecolor{Primary}{HTML}{${invoice.settings.primary.slice(1)}}
\definecolor{PrimaryText}{HTML}{${titleColor(invoice.settings.primary)}}
\definecolor{SecondaryText}{HTML}{${titleColor(invoice.settings.secondary)}}
\setlength{\parindent}{0pt}
\setlength{\parskip}{4pt}
\setlength{\headheight}{14pt}
\setlength{\tabcolsep}{3pt}
\emergencystretch=4em
\pagestyle{fancy}
\fancyhf{}
\fancyfoot[L]{\footnotesize Draft invoice}
\fancyfoot[R]{\footnotesize Page \thepage}
\renewcommand{\headrulewidth}{0pt}
\newcolumntype{L}[1]{>{\RaggedRight\arraybackslash}p{#1}}
\newcolumntype{R}[1]{>{\raggedleft\arraybackslash}p{#1}}
\begin{document}
${ledger ? "" : String.raw`\noindent{\color{Primary}\rule{\linewidth}{3pt}}\par\vspace{8pt}`}
\begin{minipage}[t]{0.51\linewidth}\vspace{0pt}\RaggedRight
${invoice.assets.logo ? String.raw`\includegraphics[width=37mm,height=15mm,keepaspectratio]{logo.png}\par\smallskip` : ""}
{\Large\bfseries ${e(invoice.company.name)}}\par
${contact(invoice.company)}
\end{minipage}\hfill
\begin{minipage}[t]{0.44\linewidth}\vspace{0pt}\RaggedRight
{\color{PrimaryText}\Huge\bfseries Invoice}\par
{\color{SecondaryText}\large\bfseries ${e(invoice.number)}}\par
\textbf{Draft}\hfill\textbf{${invoice.currency}}
\end{minipage}
\vspace{12pt}
${ledger ? String.raw`\noindent{\color{Primary}\rule{\linewidth}{1.5pt}}\par` : ""}
\begin{minipage}[t]{0.51\linewidth}\vspace{0pt}\RaggedRight
{\bfseries\color{SecondaryText} Bill to}\par
\textbf{${e(invoice.client.name)}}\par
${contact(invoice.client)}
\end{minipage}\hfill
\begin{minipage}[t]{0.44\linewidth}\vspace{0pt}\RaggedRight
${detail}
\end{minipage}
\vspace{10pt}
\renewcommand{\arraystretch}{1.35}
\begin{longtable}{@{}L{0.34\linewidth} L{0.13\linewidth} R{0.14\linewidth} R{0.08\linewidth} R{0.07\linewidth} R{0.17\linewidth}@{}}
\toprule
\textbf{Description} & \textbf{Quantity} & \textbf{Unit price} & \textbf{Disc.} & \textbf{Tax} & \textbf{Line total} \\
\midrule
\endhead
\bottomrule
\endfoot
${lines}
\end{longtable}
\noindent\hfill\begin{tabular}{@{}lr@{}}
\toprule
${summary}
\bottomrule
\end{tabular}
${sections}
${invoice.signatory || invoice.assets.signature || invoice.assets.stamp ? String.raw`\section*{Authorization}
${invoice.assets.signature ? String.raw`\includegraphics[width=30mm,height=14mm,keepaspectratio]{signature.png}\quad` : ""}
${invoice.assets.stamp ? String.raw`\includegraphics[width=25mm,height=18mm,keepaspectratio]{stamp.png}` : ""}
\par ${e(invoice.signatory)}` : ""}
\end{document}
`;
}
