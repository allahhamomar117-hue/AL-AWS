import type { CSSProperties, ReactNode } from 'react';
import { BrandImage } from '../../shared/CompanyBrand';
import { getBrand, useTenant } from '../../shared/contexts/tenantState';
import { createPortal } from 'react-dom';

interface PrintLayoutProps {
  title: string;
  englishTitle?: string;
  documentNumber?: string | number | null;
  documentNumberLabel?: string;
  documentNumberValueClassName?: string;
  documentNumberValueStyle?: CSSProperties;
  date?: string | null;
  dateLabel?: string;
  dateValueClassName?: string;
  dateValueStyle?: CSSProperties;
  notes?: string | null;
  qrCodeData?: string | null;
  showQr?: boolean;
  showSignatures?: boolean;
  recipientSignatureLabel?: string;
  managementSignatureLabel?: string;
  className?: string;
  headerClassName?: string;
  metaClassName?: string;
  footerContent?: ReactNode;
  children: ReactNode;
}

const normalizeEnglishNumerals = (value: string) =>
  value
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));

const PrintLayout = ({
  title,
  englishTitle,
  documentNumber,
  documentNumberLabel = 'رقم المستند',
  documentNumberValueClassName = '',
  documentNumberValueStyle,
  date,
  dateLabel = 'التاريخ',
  dateValueClassName = '',
  dateValueStyle,
  notes,
  qrCodeData,
  showQr = false,
  showSignatures = true,
  recipientSignatureLabel = 'توقيع المستلم',
  managementSignatureLabel = 'ختم وتوقيع إدارة المعمل',
  className = '',
  headerClassName = '',
  metaClassName = '',
  footerContent,
  children,
}: PrintLayoutProps) => {
  const { company, isDemoGuest, appSettings, invoiceSettings } = useTenant();
  const brand = getBrand(company, appSettings.logo_url, isDemoGuest);
  const address =
    !brand.demo &&
    (invoiceSettings.address || (brand.official && 'القدم - قبل جسر سبينة'));
  const phone =
    !brand.demo && (invoiceSettings.phone || (brand.official && '0944418415'));
  const printRoot =
    typeof document === 'undefined'
      ? null
      : document.getElementById('print-root');

  const documentContent = (
    <article
      dir="rtl"
      lang="ar"
      className={`print-layout print-document relative isolate w-full max-w-full box-border overflow-hidden bg-white p-4 text-[#0B1F3A] sm:p-6 print:min-h-[210mm] print:flex print:flex-col print:p-4 ${className}`}
    >
      <div
        className="print-watermark absolute inset-0 flex items-center justify-center pointer-events-none z-0 overflow-hidden"
        aria-hidden="true"
      >
        <BrandImage brand={brand} decorative />
      </div>
      <header
        className={`print-document-header relative z-10 ${headerClassName}`}
        dir="ltr"
      >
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
          <BrandImage
            brand={brand}
            className="print-brand-image shrink-0 object-contain"
            decorative
          />
          <div className="print-company-copy">
            <strong className="whitespace-nowrap text-[18px] font-bold leading-tight">
              {normalizeEnglishNumerals(brand.name)}
            </strong>
            {address && <span>{normalizeEnglishNumerals(address)}</span>}
            {phone && <span dir="ltr">{normalizeEnglishNumerals(phone)}</span>}
          </div>
        </div>
      </header>

      {(documentNumber !== undefined && documentNumber !== null) || date ? (
        <div
          className={`print-document-meta relative z-10 mb-4 flex w-full items-center justify-between gap-2 border-y border-[#cbd5e1] bg-[#eff4fa] px-3 py-2 text-xs text-slate-600 print:text-[14px] print:font-semibold ${metaClassName}`}
        >
          {documentNumber !== undefined && documentNumber !== null && (
            <p className="flex min-w-0 items-center gap-2 whitespace-nowrap">
              {documentNumberLabel}:{' '}
              <strong
                dir="ltr"
                className={`print-document-number ${documentNumberValueClassName} font-mono text-[22px] font-extrabold text-[#0B1F3A]`}
                style={documentNumberValueStyle}
              >
                {normalizeEnglishNumerals(String(documentNumber))}
              </strong>
            </p>
          )}
          {date && (
            <>
              {documentNumber !== undefined && documentNumber !== null && (
                <span
                  className="print-meta-divider h-7 w-px shrink-0 bg-slate-300"
                  aria-hidden="true"
                />
              )}
              <p className="flex min-w-0 items-center gap-2 whitespace-nowrap">
                {dateLabel}:{' '}
                <strong
                  dir="ltr"
                  className={`print-document-date ${dateValueClassName} font-mono text-[18px] font-bold text-[#0B1F3A]`}
                  style={dateValueStyle}
                >
                  {normalizeEnglishNumerals(date)}
                </strong>
              </p>
            </>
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
            <p className="whitespace-pre-wrap">
              {normalizeEnglishNumerals(notes)}
            </p>
          </div>
        )}
        {showSignatures && (
          <div
            className={`print-signatures mb-4 print:mb-6 grid ${showQr ? 'grid-cols-3' : 'grid-cols-2'} items-end gap-5 text-center text-xs`}
          >
            <div className="pt-6">
              <div>{recipientSignatureLabel}</div>
              <div className="mt-[42px] border-t border-slate-400" />
            </div>
            <div className="pt-6">
              <div>{managementSignatureLabel}</div>
              <div className="mt-[42px] border-t border-slate-400" />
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
                  <div className="flex h-19 w-19 items-center justify-center border border-dashed border-slate-300 text-[13px] font-semibold text-slate-400">
                    QR Code
                  </div>
                )}
                <span className="text-[13px] text-slate-500">
                  امسح للتواصل / التحقق
                </span>
              </div>
            )}
          </div>
        )}
        <div
          className="print-footer-copy mt-4 flex w-full items-center justify-between gap-2 border-t border-slate-300 pt-3"
          dir="rtl"
        >
          <strong className="print-footer-thanks">
            {brand.official ? 'شكراً لثقتكم بشركة الأوس' : 'شكراً لثقتكم بنا'}
          </strong>
          {phone && (
            <div
              className="print-footer-contact flex items-center gap-2"
              dir="rtl"
            >
              <span>للاستفسار والتواصل</span>
              <strong dir="ltr">{normalizeEnglishNumerals(phone)}</strong>
            </div>
          )}
        </div>
        <div className="print-footer-stripes" aria-hidden="true">
          <svg
            viewBox="0 0 1000 12"
            preserveAspectRatio="none"
            className="w-full h-[8px]"
          >
            <polygon points="0,0 716,0 731,12 0,12" fill="#0B2545" />
            <polygon points="728,0 798,0 813,12 743,12" fill="#0044AA" />
            <polygon points="810,0 1000,0 1000,12 825,12" fill="#0B2545" />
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
