import { Printer } from 'lucide-react';

interface PrintButtonProps {
  children: string;
  onBeforePrint?: () => void;
  onAfterPrint?: () => void;
}

const PrintButton = ({
  children,
  onBeforePrint,
  onAfterPrint,
}: PrintButtonProps) => {
  const handlePrint = () => {
    onBeforePrint?.();
    window.setTimeout(() => {
      window.print();
      onAfterPrint?.();
    }, 100);
  };

  return (
    <button
      type="button"
      onClick={handlePrint}
      className="inline-flex items-center gap-2 rounded-lg border border-[#0044AA]/25 bg-white px-3 py-2 text-sm font-semibold text-[#0044AA] transition-colors hover:bg-blue-50 no-print"
    >
      <Printer aria-hidden="true" size={16} />
      {children}
    </button>
  );
};

export default PrintButton;
