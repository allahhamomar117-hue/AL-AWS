import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface PrintLayoutProps {
  title: string;
  companyName: string;
  logoUrl?: string | null;
  address?: string | null;
  phone?: string | null;
  documentNumber?: string | number | null;
  date?: string | null;
  notes?: string | null;
  className?: string;
  children: ReactNode;
}

const PrintLayout = ({
  title,
  companyName,
  logoUrl,
  address,
  phone,
  documentNumber,
  date,
  notes,
  className = '',
  children,
}: PrintLayoutProps) => {
  const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPrintRoot(document.getElementById('print-root'));
  }, []);

  const documentContent = (
    <article
      className={`print-document relative isolate overflow-hidden rounded-lg bg-white p-6 text-[#0B1F3A] ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-0 bg-[url('/images/factory-pattern.jpg')] bg-repeat bg-size-[500px_auto] opacity-[0.14] [print-color-adjust:exact]"
      />
      <header className="relative z-10 mb-6 flex items-start justify-between gap-5 border-b-2 border-[#0044AA] pb-4 print-brand-rule">
        <div className="flex min-w-0 items-center gap-4">
          <img
            src={logoUrl || '/logo.png'}
            alt={`شعار ${companyName}`}
            className="print-company-logo h-16 w-20 shrink-0 object-contain"
          />
          <div className="min-w-0 text-sm">
            <p className="font-black text-[#0044AA]">
              {companyName || 'AL AWS'}
            </p>
            {address && (
              <p className="mt-1 text-xs text-slate-600">{address}</p>
            )}
            {phone && (
              <p className="mt-1 text-xs text-slate-600" dir="ltr">
                {phone}
              </p>
            )}
          </div>
        </div>
        <div className="shrink-0 text-left">
          <h1 className="text-xl font-black text-[#0044AA]">{title}</h1>
          {documentNumber !== undefined && documentNumber !== null && (
            <p className="mt-2 text-xs text-slate-600">
              رقم المستند:{' '}
              <strong className="font-mono text-[#0B1F3A]">
                {documentNumber}
              </strong>
            </p>
          )}
          {date && (
            <p className="mt-1 text-xs text-slate-600">
              التاريخ:{' '}
              <strong className="font-mono text-[#0B1F3A]">{date}</strong>
            </p>
          )}
        </div>
      </header>

      <div className="relative z-10 min-w-0">{children}</div>

      <footer className="relative z-10 mt-8 border-t border-slate-200 pt-4">
        {notes && (
          <div className="mb-5 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-6">
            <strong className="mb-1 block">ملاحظات وشروط</strong>
            <p className="whitespace-pre-wrap">{notes}</p>
          </div>
        )}
        <div className="print-signatures grid grid-cols-2 gap-8 text-center text-xs">
          <div className="pt-6">
            <div className="border-t border-slate-400 pt-2">توقيع المستلم</div>
          </div>
          <div className="pt-6">
            <div className="border-t border-slate-400 pt-2">
              ختم وتوقيع إدارة المعمل
            </div>
          </div>
        </div>
        <p className="mt-5 text-center text-[10px] font-semibold text-slate-500">
          شكراً لثقتكم، ونسعد بخدمتكم دائماً
        </p>
      </footer>
    </article>
  );

  return (
    <>
      {documentContent}
      {printRoot && createPortal(documentContent, printRoot)}
    </>
  );
};

export default PrintLayout;
