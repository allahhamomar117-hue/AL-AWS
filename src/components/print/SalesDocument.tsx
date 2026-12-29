import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BrandImage } from '../../shared/CompanyBrand';
import { getBrand, useTenant } from '../../shared/contexts/tenantState';
import { useLang } from '../../shared/hooks/useLang';
import { normalizeEnglishNumerals } from '../../utils/format';
import '@fontsource-variable/cairo/wght.css';
import './sales.css';

// Scale the finished sheet without letting the viewport reflow its text.
const PaperPreview = ({ children }: { children: ReactNode }) => {
  const viewport = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const frame = viewport.current;
    const sheet = frame?.firstElementChild;
    if (!frame || !(sheet instanceof HTMLElement)) return;

    const fit = () => {
      const width = sheet.offsetWidth;
      if (!width || !frame.clientWidth) return;
      const scale = Math.min(1, frame.clientWidth / width);
      sheet.style.transform = `scale(${scale})`;
      frame.style.height = `${Math.ceil(sheet.offsetHeight * scale)}px`;
    };
    let pending = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(fit);
    });
    observer.observe(frame);
    observer.observe(sheet);
    fit();
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={viewport} className="print-preview">
      {children}
    </div>
  );
};

interface PageRange {
  start: number;
  end?: number;
  last: boolean;
  zoom?: number;
}

const fullDocument = { start: 0, last: true };

const PaperPages = ({
  renderPage,
  printRoot,
  preview,
}: {
  renderPage: (page: PageRange) => ReactNode;
  printRoot: HTMLElement | null;
  preview: boolean;
}) => {
  const measure = useRef<HTMLDivElement>(null);
  const [ranges, setRanges] = useState<PageRange[]>([fullDocument]);

  useLayoutEffect(() => {
    const sheet = measure.current?.firstElementChild;
    if (!(sheet instanceof HTMLElement)) return;
    const paginate = () => {
      const height = sheet.getBoundingClientRect().height;
      if (!height) return;
      const paperHeight = parseFloat(getComputedStyle(sheet).minHeight);
      const rows = Array.from(
        sheet.querySelectorAll<HTMLElement>('[data-print-row]')
      );
      const sizes = rows.map((row) => row.getBoundingClientRect().height);
      // Pack backwards because only the final page includes totals and signatures.
      const next: PageRange[] = [];
      if (height > paperHeight + 0.5) {
        const rowsHeight = sizes.reduce((sum, size) => sum + size, 0);
        const bodyHeight = sheet
          .querySelector('.sales-body')!
          .getBoundingClientRect().height;
        const signatureHeight =
          sheet
            .querySelector('footer > [data-last-page]')
            ?.getBoundingClientRect().height ?? 0;
        const available = paperHeight - height + bodyHeight + signatureHeight;
        const finalBlocks = Array.from(
          sheet.querySelectorAll('[data-last-page]')
        );
        const finalHeight = finalBlocks.reduce(
          (sum, block) => sum + block.getBoundingClientRect().height,
          0
        );
        const lastSpace = paperHeight - height + rowsHeight;
        const earlierSpace = lastSpace + finalHeight;
        let end = sizes.length;
        do {
          const last = next.length === 0;
          const capacity = last ? lastSpace : earlierSpace;
          let start = end;
          let used = 0;
          while (start && (!used || used + sizes[start - 1] <= capacity - 1)) {
            used += sizes[--start];
          }
          // A single detailed line or quotation may exceed the available space.
          // Fit only that page's content, leaving the letterhead at its normal size.
          const zoom =
            used > capacity
              ? Math.max(0.1, (available - 4) / (available + used - capacity))
              : 1;
          next.push({ start, end, last, zoom });
          end = start;
        } while (end > 0);
        next.reverse();
      } else {
        next.push(fullDocument);
      }
      setRanges((current) =>
        current.length === next.length &&
        current.every(
          ({ start, end, zoom }, i) =>
            start === next[i].start &&
            end === next[i].end &&
            zoom === next[i].zoom
        )
          ? current
          : next
      );
    };
    const observer = new ResizeObserver(paginate);
    observer.observe(sheet);
    paginate();
    return () => observer.disconnect();
  }, [renderPage]);

  const pages = ranges.map(renderPage);
  return (
    <>
      <div
        className="print-preview print-measure"
        aria-hidden="true"
        ref={measure}
      >
        {renderPage(fullDocument)}
      </div>
      {preview &&
        pages.map((page, index) => (
          <PaperPreview key={ranges[index].start}>{page}</PaperPreview>
        ))}
      {printRoot && createPortal(pages, printRoot)}
    </>
  );
};

interface SalesDocumentProps {
  kind: 'invoice' | 'delivery-note' | 'quote' | 'statement';
  number: string | number;
  date: string;
  batch?: string | number;
  note?: ReactNode;
  signature?: ReactNode;
  children: (page: PageRange) => ReactNode;
}

export default function SalesDocument({
  kind,
  number,
  date,
  batch,
  note,
  signature,
  children,
}: SalesDocumentProps) {
  const { company, isDemoGuest, appSettings, invoiceSettings } = useTenant();
  const { t, tr, isArabic } = useLang();
  const brand = getBrand(
    company,
    appSettings.logo_url,
    isDemoGuest,
    t('demo.company_name')
  );
  const printBrand = brand.official
    ? {
        ...brand,
        logo:
          brand.logo === brand.fallbackLogo ? '/alaws-print.png' : brand.logo,
        fallbackLogo: '/alaws-print.png',
      }
    : brand;
  const watermarkBrand = brand.official
    ? { ...printBrand, logo: '/alaws-watermark.svg' }
    : printBrand;
  const address =
    !brand.demo &&
    (invoiceSettings.address || (brand.official && 'القدم – قبل جسر سبينة'));
  const phone =
    !brand.demo && (invoiceSettings.phone || (brand.official && '0944418415'));
  const statement = kind === 'statement';
  const delivery = kind === 'delivery-note';
  const quote = kind === 'quote';
  const [title, subtitle, numberLabel, dateLabel] = {
    invoice: [
      tr('فاتورة', 'Invoice'),
      'INVOICE',
      tr('رقم الفاتورة', 'Invoice number'),
      tr('تاريخ الإصدار', 'Issue date'),
    ],
    'delivery-note': [
      tr('سند تسليم بضائع', 'Delivery note'),
      'DELIVERY NOTE',
      tr('رقم السند', 'Document number'),
      tr('تاريخ التسليم', 'Delivery date'),
    ],
    quote: [
      tr('عرض سعر', 'Quotation'),
      'QUOTATION',
      tr('رقم العرض', 'Quote number'),
      tr('تاريخ العرض', 'Quote date'),
    ],
    statement: [
      tr('كشف حساب عميل', 'Account statement'),
      'STATEMENT',
      tr('رقم المستند', 'Document number'),
      tr('تاريخ الكشف', 'Statement date'),
    ],
  }[kind];
  const printRoot = document.getElementById('print-root');

  const renderPage = (page: PageRange) => (
    <article
      key={page.start}
      className={`print-document sales-document ${kind}-print-document`}
      dir="rtl"
      lang={isArabic ? 'ar' : 'en'}
    >
      {kind === 'invoice' && watermarkBrand.logo && (
        <div className="print-watermark" dir="ltr" aria-hidden="true">
          <BrandImage brand={watermarkBrand} decorative />
        </div>
      )}
      <header className="sales-header" dir="ltr">
        <div className="sales-title">
          <svg
            viewBox="0 0 200 91"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 0 H190 L150 91 H0Z" fill="var(--navy)" />
            <path d="M194 0 H200 V14 L166 91 H154Z" fill="var(--blue)" />
            <path d="M200 23 V38 L176 91 H170Z" fill="#95c7f7" />
          </svg>
          <h1 dir="auto">{title}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="sales-brand" dir="rtl">
          <BrandImage
            brand={printBrand}
            className="sales-logo"
            fallback={brand.official && <b className="sales-logo">AL-AWS</b>}
            decorative
          />
          <div>
            <strong>{normalizeEnglishNumerals(brand.name)}</strong>
            {address && <span>{normalizeEnglishNumerals(address)}</span>}
            {statement && phone && (
              <span dir="ltr">{normalizeEnglishNumerals(phone)}</span>
            )}
          </div>
        </div>
      </header>
      <div className="sales-meta">
        <p>
          {numberLabel}
          <strong
            dir="auto"
            className={String(number).length > 12 ? 'long-number' : undefined}
          >
            {normalizeEnglishNumerals(String(number || '—'))}
          </strong>
        </p>
        {delivery && (
          <p>
            {tr('رقم الدفعة', 'Batch number')}
            <strong>{batch}</strong>
          </p>
        )}
        <p>
          {dateLabel}
          <strong dir="ltr">{date}</strong>
        </p>
      </div>
      <div className="sales-body" style={{ zoom: page.zoom }}>
        {children(page)}
      </div>
      <footer>
        {page.last && (
          <div data-last-page style={{ zoom: page.zoom }}>
            {note && <div className="sales-note">{note}</div>}
            <div className="sales-signatures">
              {!statement && (
                <div>
                  {delivery
                    ? tr('توقيع السائق المستلم', 'Receiving driver signature')
                    : quote
                      ? tr('توقيع العميل', 'Customer signature')
                      : tr('توقيع المستلم', 'Recipient signature')}
                  {signature}
                </div>
              )}
              {!delivery && (
                <div>
                  {tr('ختم وتوقيع إدارة المعمل', 'Company stamp and signature')}
                </div>
              )}
            </div>
          </div>
        )}
        <div className="sales-contact">
          {statement ? (
            tr(
              'شكراً لثقتكم، ونسعد بخدمتكم دائماً',
              'Thank you for your trust. We are always happy to serve you.'
            )
          ) : (
            <>
              <strong>
                {brand.official
                  ? tr(
                      'شكراً لثقتكم بشركة الأوس',
                      'Thank you for choosing AL-AWS'
                    )
                  : tr('شكراً لثقتكم بنا', 'Thank you for your trust')}
              </strong>
              {phone && (
                <div>
                  {tr('للاستفسار والتواصل', 'For inquiries')}
                  <b dir="ltr">{normalizeEnglishNumerals(phone)}</b>
                </div>
              )}
            </>
          )}
        </div>
        <svg
          className="sales-stripes"
          viewBox="0 0 500 6"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 0 H362 L359.5 6 H0Z M407 0 H500 V6 H404.5Z"
            fill="var(--navy)"
          />
          <path d="M367 0 H402 L399.5 6 H364.5Z" fill="var(--blue)" />
        </svg>
      </footer>
    </article>
  );
  return (
    <PaperPages
      renderPage={renderPage}
      printRoot={printRoot}
      preview={!statement}
    />
  );
}
