import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface PrintLayoutProps {
  title: string;
  englishTitle?: string;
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
  footerContent?: ReactNode;
  children: ReactNode;
}

const PrintLayout = ({
  title,
  englishTitle,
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
  footerContent,
  children,
}: PrintLayoutProps) => {
  const printRoot =
    typeof document === 'undefined'
      ? null
      : document.getElementById('print-root');

  const documentContent = (
    <article
      className={`print-document relative isolate overflow-hidden bg-white p-4 text-[#0B1F3A] sm:p-6 print:min-h-[210mm] print:flex print:flex-col print:p-4 ${className}`}
    >
      <header className="print-document-header" dir="ltr">
        <div className="print-header-title-frame">
          <div className="print-header-title" dir="rtl">
            <h1>{title}</h1>
            {englishTitle && <p dir="ltr">{englishTitle}</p>}
          </div>
        </div>
        <svg
          className="print-header-slashes"
          viewBox="0 0 64 120"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <polygon points="35,0 39,0 4,120 0,120" fill="#ffffff" />
          <polygon points="39,0 53,0 18,120 4,120" fill="#0044AA" />
          <polygon points="53,0 57,0 22,120 18,120" fill="#ffffff" />
          <polygon points="57,0 64,0 29,120 22,120" fill="#60A5FA" />
        </svg>
        <div className="print-header-company" dir="rtl">
          <img
            src={logoUrl || '/logo1.png'}
            alt="ALAWS"
            className="print-company-logo"
          />
          <span className="print-company-divider" aria-hidden="true" />
          <div className="print-company-copy">
            <strong>{companyName || 'شركة الأوس'}</strong>
            <span>{address || 'القدم - قبل جسر سبينة'}</span>
            <span dir="ltr">{phone || '0944418415'}</span>
          </div>
        </div>
      </header>

      {(documentNumber !== undefined && documentNumber !== null) || date ? (
        <div className="print-document-meta mb-4 flex flex-wrap items-center justify-between gap-2 border-y border-[#cbd5e1] bg-[#eff4fa] px-3 py-2 text-xs text-slate-600">
          {documentNumber !== undefined && documentNumber !== null && (
            <p>
              {documentNumberLabel}:{' '}
              <strong className="font-mono text-[#0B1F3A]">
                {documentNumber}
              </strong>
            </p>
          )}
          {date && (
            <p>
              {dateLabel}:{' '}
              <strong className="font-mono text-[#0B1F3A]">{date}</strong>
            </p>
          )}
        </div>
      ) : null}

      <div className="print-content relative z-10 min-w-0 print:flex-1">
        {children}
      </div>

      <footer className="print-document-footer relative z-10 mt-8">
        {footerContent}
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
                {recipientSignatureLabel}
              </div>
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
        <div
          className="print-footer-copy flex items-end justify-between"
          dir="rtl"
        >
          <strong className="print-footer-thanks">
            شكراً لثقتكم بشركة الأوس
          </strong>
          <div className="print-footer-contact" dir="rtl">
            <span>للاستفسار والتواصل</span>
            <strong dir="ltr">{phone || '0944418415'}</strong>
          </div>
        </div>
        <div className="print-footer-stripes" aria-hidden="true">
          <svg viewBox="0 0 640 12" preserveAspectRatio="none">
            <polygon points="5,0 214,0 209,12 0,12" fill="#0F2C59" />
            <polygon points="219,0 425,0 420,12 214,12" fill="#0754B8" />
            <polygon points="430,0 640,0 635,12 425,12" fill="#0F2C59" />
          </svg>
        </div>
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
