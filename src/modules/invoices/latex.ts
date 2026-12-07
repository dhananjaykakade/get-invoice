import { currencies, money, scaled, type visibleTotals, type Invoice, type InvoicePresentation } from "./domain";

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

export function invoiceLatex(invoice: Invoice, totals: ReturnType<typeof visibleTotals>, presentation: InvoicePresentation) {
  const e = escapeLatex;
  const isDraft = presentation === "agency-draft";
  const { layout } = invoice.settings;
  const ledger = layout === "ledger";
  const compact = layout === "compact";
  const contact = (party: Invoice["client"] & { phone?: string; website?: string }) =>
    [party.address, party.email, party.phone, party.website, party.taxId && `Tax ID: ${party.taxId}`].filter(Boolean).map((value) => e(value!)).join("\\newline{} ");
  const detail = [["Invoice date", invoice.invoiceDate], ["Due date", invoice.dueDate], ["Billing period", invoice.period], ["Purchase order", invoice.purchaseOrder], ["Payment terms", invoice.terms]]
    .filter(([label, value]) => value && (layout !== "statement" || label !== "Due date"))
    .map(([label, value]) => `\\textbf{${label}}: ${e(value)}\\par`).join("\n");
  const taxLabel = !isDraft && invoice.taxLabel ? invoice.taxLabel : "Taxes";
  const taxRows = !isDraft && totals.taxBreakdown ? totals.taxBreakdown.map(({ label, amount }) => [e(label), amount]) : [[taxLabel, totals.taxes]];
  const summary = [["Subtotal", totals.subtotal], ["Discounts", totals.discounts], ...taxRows, ["Additional charges", totals.charges], ["Grand total", totals.total], ["Amount paid", totals.paid], ["Outstanding balance", totals.balance]]
    .map(([label, value]) => `${label}${label === "Outstanding balance" ? " (" + invoice.currency + ")" : ""} & ${e(value)} \\\\`).join("\n");
  const lines = invoice.lines.map((line, index) => {
    const treatment = !isDraft && line.taxTreatment ? `\\newline{}${e(line.taxTreatment)}` : "";
    return `${e(line.description)}${treatment} & ${e(line.quantity)} ${line.unit ? e(line.unit) : ""} & ${e(money(scaled(line.unitPrice, currencies[invoice.currency]), invoice.currency))} & ${e(line.discount)}\\% & ${e(line.tax)}\\% & ${e(totals.lines[index])} \\\\`;
  }).join("\n");
  const sections = [["Payment instructions", invoice.payment], ["Bank details", invoice.bank], ["Notes", invoice.footer], ["Terms and conditions", invoice.conditions]]
    .filter(([, value]) => value).map(([label, value]) => `\\section*{${label}}\n${e(value)}\\par`).join("\n");
  const logo = invoice.assets.logo ? String.raw`\includegraphics[width=37mm,height=15mm,keepaspectratio]{logo.png}\par\smallskip` : "";
  const sender = String.raw`${logo}
{\Large\bfseries ${e(invoice.company.name)}}\par
${contact(invoice.company)}`;
  const recipient = String.raw`{\bfseries\color{SecondaryText} Bill to}\par
\textbf{${e(invoice.client.name)}}\par
${contact(invoice.client)}`;
  const invoiceTitle = String.raw`{\color{PrimaryText}\Huge\bfseries Invoice}\par
{\color{SecondaryText}\large\bfseries ${e(invoice.number)}}\par`;
  const currency = String.raw`\textbf{${invoice.currency}}`;
  const status = `${isDraft ? String.raw`\textbf{Draft}\hfill` : ""}${currency}`;

  let heading = String.raw`${ledger ? "" : String.raw`\noindent{\color{Primary}\rule{\linewidth}{3pt}}\par\vspace{8pt}`}
\begin{minipage}[t]{0.51\linewidth}\vspace{0pt}\RaggedRight
${sender}
\end{minipage}\hfill
\begin{minipage}[t]{0.44\linewidth}\vspace{0pt}\RaggedRight
${invoiceTitle}
${status}
\end{minipage}
\vspace{12pt}
${ledger ? String.raw`\noindent{\color{Primary}\rule{\linewidth}{1.5pt}}\par` : ""}
\begin{minipage}[t]{0.51\linewidth}\vspace{0pt}\RaggedRight
${recipient}
\end{minipage}\hfill
\begin{minipage}[t]{0.44\linewidth}\vspace{0pt}\RaggedRight
${detail}
\end{minipage}`;

  if (layout === "statement") heading = String.raw`\begin{minipage}[t]{0.49\linewidth}\vspace{0pt}\RaggedRight
${invoiceTitle}
${isDraft ? String.raw`\textbf{Draft}` : ""}
\end{minipage}\hfill
\begin{minipage}[t]{0.45\linewidth}\vspace{0pt}\RaggedLeft
${sender}
\end{minipage}\par\vspace{8pt}
{\color{Primary}\rule{\linewidth}{1.5pt}}\par
\begin{minipage}[t]{0.55\linewidth}\vspace{0pt}\RaggedRight
{\color{SecondaryText}\bfseries Outstanding balance}\par
{\color{PrimaryText}\LARGE\bfseries ${invoice.currency} ${e(totals.balance)}}
\end{minipage}\hfill
\begin{minipage}[t]{0.39\linewidth}\vspace{0pt}\RaggedLeft
{\color{SecondaryText}\bfseries Due date}\par
{\large\bfseries ${e(invoice.dueDate)}}
\end{minipage}\par
{\color{Primary}\rule{\linewidth}{0.5pt}}\par\vspace{8pt}
\begin{minipage}[t]{0.51\linewidth}\vspace{0pt}\RaggedRight
${recipient}
\end{minipage}\hfill
\begin{minipage}[t]{0.44\linewidth}\vspace{0pt}\RaggedRight
${detail}
\end{minipage}`;

  if (compact) heading = String.raw`\begin{minipage}[t]{0.51\linewidth}\vspace{0pt}\RaggedRight
${sender}\par\vspace{4pt}
${recipient}
\end{minipage}\hfill
\begin{minipage}[t]{0.44\linewidth}\vspace{0pt}\RaggedRight
{\color{PrimaryText}\Large\bfseries Invoice}\par
{\color{SecondaryText}\bfseries ${e(invoice.number)}}\par
${status}\par\vspace{4pt}
${detail}
\end{minipage}`;

  if (layout === "classic") heading = String.raw`\begin{center}
${logo}
${invoiceTitle}
{\small${isDraft ? String.raw`\textbf{Draft} \enspace\textbar\enspace ` : ""}${currency}}
\end{center}
{\color{Primary}\rule{\linewidth}{0.5pt}}\par\vspace{6pt}
\begin{minipage}[t]{0.47\linewidth}\vspace{0pt}\RaggedRight
{\bfseries\color{SecondaryText} From}\par
\textbf{${e(invoice.company.name)}}\par
${contact(invoice.company)}
\end{minipage}\hfill
\begin{minipage}[t]{0.47\linewidth}\vspace{0pt}\RaggedRight
${recipient}
\end{minipage}\par\vspace{8pt}
{\color{Primary}\rule{\linewidth}{0.5pt}}\par
{\RaggedRight\small
${detail}
}`;

  return String.raw`% ${isDraft ? "Invoice Compliance — editable draft" : "Get Invoice — editable invoice"}. Compile twice with XeLaTeX.
% Money uses minor units with per-line half-up rounding and tax after discount.
% The source package includes any image files referenced below.
\documentclass[10pt,a4paper]{article}
\usepackage[margin=${compact ? 14 : 17}mm]{geometry}
\usepackage{fontspec,array,longtable,booktabs,graphicx,xcolor,fancyhdr,ragged2e}
\setmainfont{${invoice.settings.font === "serif" ? "Noto Serif" : "Noto Sans"}}
\newfontfamily\cjkfont{Noto Sans CJK SC}
\definecolor{Primary}{HTML}{${invoice.settings.primary.slice(1)}}
\definecolor{PrimaryText}{HTML}{${titleColor(invoice.settings.primary)}}
\definecolor{SecondaryText}{HTML}{${titleColor(invoice.settings.secondary)}}
\setlength{\parindent}{0pt}
\setlength{\parskip}{${compact ? 2 : 4}pt}
\setlength{\headheight}{14pt}
\setlength{\tabcolsep}{3pt}
\emergencystretch=4em
\pagestyle{fancy}
\fancyhf{}
\fancyfoot[L]{${isDraft ? String.raw`\footnotesize Draft invoice` : ""}}
\fancyfoot[R]{\footnotesize Page \thepage}
\renewcommand{\headrulewidth}{0pt}
\newcolumntype{L}[1]{>{\RaggedRight\arraybackslash}p{#1}}
\newcolumntype{R}[1]{>{\raggedleft\arraybackslash}p{#1}}
\begin{document}
${heading}
\vspace{${compact ? 6 : 10}pt}
\renewcommand{\arraystretch}{${compact ? "1.05" : "1.35"}}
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
