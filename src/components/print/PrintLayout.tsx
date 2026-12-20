import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface PrintLayoutProps {
  title: string;
  companyName: string;
  logoUrl?: string | null;
  address?: string | null;
  phone?: string | null;
  documentNumber?: string | number | null;
  documentNumberLabel?: string;
  date?: string | null;
  dateLabel?: string;
  notes?: string | null;
  qrCodeData?: string | null;
  showQr?: boolean;
  showSignatures?: boolean;
  recipientSignatureLabel?: string;
  managementSignatureLabel?: string;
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
  documentNumberLabel = 'رقم المستند',
  date,
  dateLabel = 'التاريخ',
  notes,
  qrCodeData,
  showQr = false,
  showSignatures = true,
  recipientSignatureLabel = 'توقيع المستلم',
  managementSignatureLabel = 'ختم وتوقيع إدارة المعمل',
  className = '',
  children,
}: PrintLayoutProps) => {
  const printRoot =
    typeof document === 'undefined'
      ? null
      : document.getElementById('print-root');

  const documentContent = (
    <article
      className={`print-document relative isolate overflow-hidden rounded-lg bg-white p-4 text-[#0B1F3A] sm:p-6 ${className}`}
    >
      <header className="relative z-10 mb-4 flex items-stretch justify-between gap-3 border-t-2 border-[#0B2B4B] pb-3 print-brand-rule" dir="rtl">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={logoUrl || '/logo1.png'}
            alt={`شعار ${companyName}`}
            className="print-company-logo h-12 w-16 shrink-0 object-contain"
          />
          <div className="min-w-0 text-right">
            <p className="text-base font-black text-[#0B2B4B]">
              {companyName || 'شركة الأوس'}
            </p>
            <p className="mt-1 text-[10px] text-slate-600">
              {address || 'القدم - قبل جسر سبينة'}
            </p>
            <p className="text-[10px] text-slate-600" dir="ltr">
              {phone || '0944418415'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col justify-center border-s-2 border-[#0B2B4B] bg-[#0B2B4B] px-4 py-2 text-left text-white">
          <h1 className="text-lg font-black">{title}</h1>
          <p className="text-[9px] font-semibold text-blue-100" dir="ltr">
            ALAWS
          </p>
        </div>
      </header>

      {(documentNumber !== undefined && documentNumber !== null) || date ? (
        <div className="print-document-meta mb-4 flex flex-wrap items-center justify-between gap-2 border-y border-[#cbd5e1] bg-[#eff4fa] px-3 py-2 text-xs text-slate-600">
          {documentNumber !== undefined && documentNumber !== null && (
            <p>{documentNumberLabel}: <strong className="font-mono text-[#0B1F3A]">{documentNumber}</strong></p>
          )}
          {date && <p>{dateLabel}: <strong className="font-mono text-[#0B1F3A]">{date}</strong></p>}
        </div>
      ) : null}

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
              <div className="border-t border-slate-400 pt-2">{recipientSignatureLabel}</div>
            </div>
            <div className="pt-6">
              <div className="border-t border-slate-400 pt-2">
                {managementSignatureLabel}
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
        <p className="mt-5 border-b-2 border-[#0B2B4B] pb-2 text-center text-[10px] font-semibold text-[#0B2B4B]">
          شكراً لثقتكم بشركة الأوس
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
