import type { ReactNode } from 'react';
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
  qrCodeData?: string | null;
  showQr?: boolean;
  showSignatures?: boolean;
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
  qrCodeData,
  showQr = false,
  showSignatures = true,
  className = '',
  children,
}: PrintLayoutProps) => {
  const printRoot =
    typeof document === 'undefined'
      ? null
      : document.getElementById('print-root');

  const documentContent = (
    <article
      className={`print-document relative isolate overflow-hidden rounded-lg bg-white p-6 text-[#0B1F3A] ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 z-0 h-2 bg-brand"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[url('/images/factory-pattern.jpg')] bg-repeat bg-size-[500px_auto] opacity-[0.035] [print-color-adjust:exact]"
      />
      <header className="relative z-10 mb-6 flex items-start justify-between gap-5 border-b-2 border-[#0044AA] pb-4 print-brand-rule">
        <div className="flex min-w-0 items-center gap-4">
          <img
            src={logoUrl || '/logo1.png'}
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
        <div className="shrink-0 rounded-md border border-[#0044AA]/25 bg-[#EFF6FF] px-4 py-3 text-left">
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

      <div className="print-content relative z-10 min-w-0">{children}</div>

      <footer className="relative z-10 mt-8 border-t border-slate-200 pt-4">
        {notes && (
          <div className="mb-5 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-6">
            <strong className="mb-1 block">ملاحظات وشروط</strong>
            <p className="whitespace-pre-wrap">{notes}</p>
          </div>
        )}
        {showSignatures && (
          <div
            className={`print-signatures grid ${showQr ? 'grid-cols-3' : 'grid-cols-2'} items-end gap-5 text-center text-xs`}
          >
            <div className="pt-6">
              <div className="border-t border-slate-400 pt-2">
                توقيع المستلم
              </div>
            </div>
            <div className="pt-6">
              <div className="border-t border-slate-400 pt-2">
                ختم وتوقيع إدارة المعمل
              </div>
            </div>
            {showQr && (
              <div className="flex flex-col items-center gap-1">
                {qrCodeData ? (
                  <img
                    src={qrCodeData}
                    alt="رمز الاستجابة السريعة"
                    className="h-19 w-19 border border-slate-200 bg-white object-contain p-1"
                  />
                ) : (
                  <div className="flex h-19 w-19 items-center justify-center border border-dashed border-slate-300 text-[10px] font-semibold text-slate-400">
                    QR Code
                  </div>
                )}
                <span className="text-[9px] text-slate-500">
                  امسح للتواصل / التحقق
                </span>
              </div>
            )}
          </div>
        )}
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
