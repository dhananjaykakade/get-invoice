import { CheckIcon, FileTextIcon } from "@radix-ui/react-icons";

const sheets = [
  { number: "INV-0038", kind: "Consulting", total: "$850.00" },
  { number: "INV-0039", kind: "Studio work", total: "$1,200.00" },
  { number: "INV-0040", kind: "Illustration", total: "$640.00" },
  { number: "INV-0041", kind: "Development", total: "$1,800.00" },
  { number: "INV-0042", kind: "Design services", total: "$2,700.00" },
  { number: "INV-0043", kind: "Editorial", total: "$480.00" },
  { number: "INV-0044", kind: "Photography", total: "$950.00" },
];

function Sheet({ number, kind, total }: (typeof sheets)[number]) {
  return <div className="invoice-motion-sheet">
    <header><span>Invoice</span><span>{number}</span></header>
    <p>{kind}</p>
    <div className="invoice-motion-lines"><i /><i /></div>
    <strong>{total}</strong>
  </div>;
}

export function InvoiceMotion() {
  return <div id="invoice-motion" className="invoice-motion">
    <label className="invoice-motion-control">
      <input type="checkbox" /> Pause animation
    </label>
    <div className="invoice-motion-stage" aria-hidden="true">
      <svg className="invoice-motion-paths" viewBox="0 0 800 290" preserveAspectRatio="none" fill="none">
        <path className="invoice-motion-route" d="M120 255C202 234 231 38 400 38S552 213 680 237" />
        <path className="invoice-motion-signal" d="M120 255C202 234 231 38 400 38S552 213 680 237" pathLength="100" />
        <path className="invoice-motion-return" d="M400 54C346 118 381 176 400 230" />
      </svg>
      <div className="invoice-motion-hub"><FileTextIcon /></div>
      <div className="invoice-motion-status invoice-motion-status-total"><CheckIcon /> Total calculated <span>INV-0042</span></div>
      <div className="invoice-motion-status invoice-motion-status-preview"><CheckIcon /> Preview ready <span>INV-0042</span></div>

      <div className="invoice-motion-lane invoice-motion-lane-back">
        {[0, 1].map((copy) => <div key={copy} className="invoice-motion-group">
          {sheets.slice().reverse().map((sheet) => <Sheet key={sheet.number} {...sheet} />)}
        </div>)}
      </div>
      <div className="invoice-motion-lane invoice-motion-lane-front">
        {[0, 1].map((copy) => <div key={copy} className="invoice-motion-group">
          {sheets.map((sheet) => <Sheet key={sheet.number} {...sheet} />)}
        </div>)}
      </div>
      <div className="invoice-motion-selected"><Sheet {...sheets[4]} /></div>
    </div>
  </div>;
}
