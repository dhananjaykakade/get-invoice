import { FileTextIcon } from "@radix-ui/react-icons";

export function Brand() {
  return (
    <div className="brand">
      <FileTextIcon className="brand-mark" aria-hidden="true" />
      <span>Invoice Compliance</span>
    </div>
  );
}
