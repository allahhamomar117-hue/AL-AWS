-- ============================================================
-- إعادة ترقيم الفواتير إلى تسلسل بسيط: 1, 2, 3, 4, ...
-- ============================================================
-- شغّل هذا الملف مرة واحدة فقط على قاعدة بيانات موجودة مسبقاً
-- كانت أرقام فواتيرها تبدأ من 1001، أو تحتوي فواتير بلا رقم (NULL).
--
-- ملاحظة: هذا يعدّل بيانات فعلية. خذ نسخة احتياطية قبل التشغيل
-- (Supabase > Database > Backups) إذا كانت البيانات مهمة.
-- ============================================================

begin;

-- 1. ترتيب الفواتير من الأقدم للأحدث وإعطاؤها أرقاماً متسلسلة.
--    نستخدم created_at إن وُجد، وإلا التاريخ، ثم رقم الفاتورة القديم.
create temporary table invoice_renumber on commit drop as
select
  id,
  row_number() over (
    order by
      coalesce(date, current_date) asc,
      invoice_number asc nulls last,
      id asc
  ) as new_number
from invoices;

-- 2. إزاحة مؤقتة لتفادي تعارض الأرقام أثناء التحديث
--    (لو كان على العمود قيد UNIQUE).
update invoices
set invoice_number = invoice_number + 1000000
where invoice_number is not null;

-- 3. تثبيت الأرقام الجديدة
update invoices i
set invoice_number = r.new_number
from invoice_renumber r
where i.id = r.id;

-- 4. ضبط العداد ليشير إلى الفاتورة القادمة
update invoice_settings
set invoice_counter = coalesce((select max(invoice_number) from invoices), 0) + 1
where id = 1;

commit;

-- للتحقق بعد التشغيل:
-- select invoice_number, client_name, date from invoices order by invoice_number;
