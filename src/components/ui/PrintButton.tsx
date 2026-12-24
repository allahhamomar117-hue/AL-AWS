import { useState } from 'react';
import { flushSync } from 'react-dom';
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
  const [preparing, setPreparing] = useState(false);
  const handlePrint = async (event: React.MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    if (preparing) return;
    flushSync(() => {
      setPreparing(true);
      onBeforePrint?.();
    });

    const documentNode = document.querySelector('#print-root .print-document');
    const images = Array.from(documentNode?.querySelectorAll('img') ?? []);
    let timeout: number | undefined;
    try {
      await Promise.race([
        Promise.allSettled([
          document.fonts.ready,
          ...images.map((image) => image.decode()),
        ]),
        new Promise((resolve) => {
          timeout = window.setTimeout(resolve, 3000);
        }),
      ]);
      if (!button.isConnected || !documentNode?.isConnected) return;
      window.print();
      onAfterPrint?.();
    } finally {
      window.clearTimeout(timeout);
      setPreparing(false);
    }
  };

  return (
    <button
      type="button"
      disabled={preparing}
      aria-busy={preparing}
      onClick={handlePrint}
      className="inline-flex items-center gap-2 rounded-lg border border-[#0044AA]/25 bg-white px-3 py-2 text-sm font-semibold text-[#0044AA] transition-colors hover:bg-blue-50 no-print"
    >
      <Printer aria-hidden="true" size={16} />
      {children}
    </button>
  );
};

export default PrintButton;
