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
      className="inline-flex items-center gap-2 rounded-xl border border-brand/30 bg-white px-4 py-2 text-sm font-semibold text-brand shadow-sm transition-all duration-200 hover:bg-brand hover:text-white no-print"
    >
      <Printer aria-hidden="true" size={16} />
      {children}
    </button>
  );
};

export default PrintButton;
