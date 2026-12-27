import { AR_LOCALE, formatNumber } from '../utils/format';
import { PackagingEditor, PackagingRows } from './DeliveryPackaging';
import { newItem, totals, type Packaging } from './packagingTotals';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { LuEraser, LuEye, LuPenLine, LuX } from 'react-icons/lu';
import PrintLayout from './print/PrintLayout';
import PrintButton from './ui/PrintButton';
import { SkeletonShimmer } from '../shared/components/PageSkeleton';
import { useTenant } from '../shared/contexts/tenantState';
import CustomerSelect from '../shared/components/CustomerSelect';
import { supabase } from '../utils/supabaseClient';
import { formatDocumentNumber } from '../pages/Invoices/invoiceNumber';

const DELIVERY_COLUMNS =
  'id, company_id, document_number, customer_name, product_name, production_run_id, batch_number, packaging_details, quantity_kg, quantity_pieces, driver_name, vehicle_number, delivery_date, signature_data_url, signature_name, signature_signed_at';

interface CustomerOption {
  name: string;
}

interface ProductionRun {
  id: string;
  customer_name: string;
  product_name: string;
  produced_quantity: number;
  delivered_quantity: number;
  run_date: string;
}

interface DeliveryNote {
  id: string;
  company_id: string;
  document_number: number;
  customer_name: string;
  product_name: string;
  production_run_id: string | null;
  batch_number: number;
  packaging_details: Packaging | null;
  quantity_kg: number;
  quantity_pieces: number;
  invoice_id?: string | null;
  driver_name: string;
  vehicle_number: string;
  delivery_date: string;
  signature_data_url?: string | null;
  signature_name?: string | null;
  signature_signed_at?: string | null;
}

interface DeliveryNoteSignatureRow {
  id: string;
  signature_data_url: string | null;
  signature_name: string | null;
  signature_signed_at: string | null;
}

interface SignatureStroke {
  points: Array<{ x: number; y: number }>;
}

interface SignaturePadProps {
  initialName: string;
  saving: boolean;
  onCancel: () => void;
  onSave: (signatureDataUrl: string, signerName: string) => Promise<void>;
}

interface DeliveryNotesTabProps {
  historyOnly: boolean;
  searchTerm: string;
}

const SignaturePad = ({
  initialName,
  saving,
  onCancel,
  onSave,
}: SignaturePadProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<SignatureStroke[]>([]);
  const drawingRef = useRef(false);
  const [signerName, setSignerName] = useState(initialName);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const redraw = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(bounds.width * ratio));
      canvas.height = Math.max(1, Math.round(bounds.height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, bounds.width, bounds.height);
      context.strokeStyle = '#0B1F3A';
      context.lineWidth = 2.4;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      strokesRef.current.forEach((stroke) => {
        const [first, ...remaining] = stroke.points;
        if (!first) return;
        context.beginPath();
        context.moveTo(first.x * bounds.width, first.y * bounds.height);
        remaining.forEach((point) =>
          context.lineTo(point.x * bounds.width, point.y * bounds.height)
        );
        context.stroke();
      });
    };

    redraw();
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const getCanvasPoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) / bounds.width,
      y: (event.clientY - bounds.top) / bounds.height,
    };
  };

  const startStroke = (event: PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    strokesRef.current.push({ points: [getCanvasPoint(event)] });
    setHasInk(true);
  };

  const continueStroke = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    event.preventDefault();
    const point = getCanvasPoint(event);
    const stroke = strokesRef.current.at(-1);
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!stroke || !context || !canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const previous = stroke.points.at(-1);
    if (!previous) return;
    context.strokeStyle = '#0B1F3A';
    context.lineWidth = 2.4;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(previous.x * bounds.width, previous.y * bounds.height);
    context.lineTo(point.x * bounds.width, point.y * bounds.height);
    context.stroke();
    stroke.points.push(point);
  };

  const clearSignature = () => {
    strokesRef.current = [];
    setHasInk(false);
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (canvas && context) {
      const bounds = canvas.getBoundingClientRect();
      context.clearRect(0, 0, bounds.width, bounds.height);
    }
  };

  const saveSignature = async () => {
    const canvas = canvasRef.current;
    const cleanName = signerName.trim();
    if (!canvas || !hasInk || !cleanName) return;
    await onSave(canvas.toDataURL('image/png'), cleanName);
  };

  return (
    <div className="space-y-3 rounded-xl border border-[#0044AA]/20 bg-blue-50/50 p-3">
      <label className="block text-xs font-medium text-slate-700">
        اسم المستلم / السائق
        <input
          value={signerName}
          onChange={(event) => setSignerName(event.target.value)}
          className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
          autoComplete="name"
        />
      </label>
      <canvas
        ref={canvasRef}
        aria-label="مساحة رسم التوقيع"
        onPointerDown={startStroke}
        onPointerMove={continueStroke}
        onPointerUp={() => {
          drawingRef.current = false;
        }}
        onPointerCancel={() => {
          drawingRef.current = false;
        }}
        className="h-36 w-full touch-none rounded-lg border border-dashed border-slate-300 bg-white"
      />
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={clearSignature}
          disabled={!hasInk || saving}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 disabled:opacity-50"
        >
          <LuEraser aria-hidden="true" /> مسح
        </button>
        <button
          type="button"
          onClick={() => void saveSignature()}
          disabled={!hasInk || !signerName.trim() || saving}
          className="h-10 rounded-lg bg-brand px-4 text-sm text-white disabled:opacity-50"
        >
          {saving ? 'جارٍ حفظ التوقيع...' : 'حفظ التوقيع'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
        >
          إلغاء
        </button>
      </div>
    </div>
  );
};

const TODAY = new Date().toISOString().slice(0, 10);

const DeliveryNotesTab = ({
  historyOnly,
  searchTerm,
}: DeliveryNotesTabProps) => {
  const {
    companyId,
    membership,
    isDemoGuest,
    isDemoInteractive,
    notifyDemoBlocked,
  } = useTenant();
  const operator = membership.role === 'OPERATOR';
  const customAccess = operator && membership.permissions !== undefined;
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [runs, setRuns] = useState<ProductionRun[]>([]);
  const [notes, setNotes] = useState<DeliveryNote[]>([]);
  const [selectedRunId, setSelectedRunId] = useState('');
  const [packaging, setPackaging] = useState<Packaging>({ items: [newItem()], note: '' });
  const productName = packaging.items.map(item => item.name.trim()).join('، ');
  const { kg, pieces } = totals(packaging.items);
  const [batchNumber, setBatchNumber] = useState('1');
  const [driverName, setDriverName] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(TODAY);
  const [printingNoteId, setPrintingNoteId] = useState<string | null>(null);
  const [loadingPreviewNoteId, setLoadingPreviewNoteId] = useState<
    string | null
  >(null);
  const [signingNoteId, setSigningNoteId] = useState<string | null>(null);
  const [savingSignature, setSavingSignature] = useState(false);
  const [signatureError, setSignatureError] = useState('');
  const [signatureNotice, setSignatureNotice] = useState('');
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [loadingCustomerData, setLoadingCustomerData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const selectedRun = runs.find((run) => run.id === selectedRunId);
  const previewRef = useRef<HTMLDivElement>(null);
  const [tableZoom, setTableZoom] = useState(1);
  const noteBeingPrinted = notes.find((note) => note.id === printingNoteId);

  useLayoutEffect(() => {
    const preview = previewRef.current;
    const slot = preview?.querySelector<HTMLElement>('.delivery-table-space');
    const table = slot?.querySelector('table');
    if (!preview || !slot || !table) return;

    // Measure the unscaled rows once per layout change for both copies of PrintLayout.
    const fit = () => {
      const zoom = table.style.zoom;
      table.style.zoom = '1';
      const available = slot.getBoundingClientRect().height;
      let scale = 1;
      // Rounding borders and line heights at fractional zoom can add several pixels.
      for (let attempt = 0; attempt < 4; attempt++) {
        const height = table.getBoundingClientRect().height;
        if (height <= available) break;
        scale *= (available / height) * 0.96;
        table.style.zoom = String(scale);
      }
      table.style.zoom = zoom;
      if (available > 0) setTableZoom(scale);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(slot);
    observer.observe(table);
    return () => observer.disconnect();
  }, [noteBeingPrinted]);
  const runById = new Map(runs.map((run) => [run.id, run]));
  const filteredNotes = notes.filter((note) => {
    const run = note.production_run_id
      ? runById.get(note.production_run_id)
      : undefined;
    const searchText = historyOnly ? searchTerm.trim().toLocaleLowerCase() : '';
    return `${note.customer_name} ${note.product_name} ${run?.product_name ?? ''} ${note.driver_name} ${note.vehicle_number} ${note.delivery_date} ${note.batch_number} ${formatDocumentNumber(
      'D',
      note.document_number
    )} ${note.document_number}`
      .toLocaleLowerCase()
      .includes(searchText);
  });

  useEffect(() => {
    let active = true;
    const loadCustomers = async () => {
      const { data, error: loadError } = await supabase
        .from(operator ? 'operator_customers' : 'customers')
        .select('name')
        .eq('company_id', companyId)
        .order('name');
      if (!active) return;
      if (loadError) setError(loadError.message);
      const loaded = (data ?? []) as unknown as CustomerOption[];
      setCustomers(loaded);
      setCustomerName((current) => current || loaded[0]?.name || '');
      setLoadingCustomers(false);
    };
    void loadCustomers();
    return () => {
      active = false;
    };
  }, [companyId, operator]);

  useEffect(() => {
    if (!historyOnly && !customerName) {
      setRuns([]);
      setNotes([]);
      setLoadingCustomerData(false);
      return;
    }
    let active = true;
    const loadCustomerData = async () => {
      setLoadingCustomerData(true);
      setError('');
      let runsQuery = supabase
        .from(
          customAccess
            ? 'operator_customer_runs'
            : operator ? 'operator_production_runs' : 'production_runs'
        )
        .select(
          'id, customer_name, product_name, produced_quantity, delivered_quantity, run_date'
        )
        .eq('company_id', companyId)
        .neq('process_type', 'own_stock')
        .order('run_date', { ascending: false });
      let notesQuery = supabase
        .from(operator ? 'operator_delivery_notes' : 'delivery_notes')
        .select(
          operator ? DELIVERY_COLUMNS : `${DELIVERY_COLUMNS}, invoice_id`
        )
        .eq('company_id', companyId)
        .order('batch_number', { ascending: false });
      if (!historyOnly && customerName) {
        runsQuery = runsQuery.eq('customer_name', customerName);
        notesQuery = notesQuery.eq('customer_name', customerName);
      }
      const [runResult, noteResult] = await Promise.all([
        runsQuery,
        notesQuery,
      ]);
      if (!active) return;
      if (runResult.error || noteResult.error) {
        setError(
          runResult.error?.message ??
            noteResult.error?.message ??
            'تعذر تحميل بيانات التسليم.'
        );
      }
      const loadedRuns = (runResult.data ?? []) as unknown as ProductionRun[];
      const loadedNotes = (noteResult.data ?? []) as unknown as DeliveryNote[];
      setRuns(loadedRuns);
      setNotes(loadedNotes);
      setSelectedRunId('');
      setBatchNumber(String((loadedNotes[0]?.batch_number ?? 0) + 1));
      setLoadingCustomerData(false);
    };
    void loadCustomerData();
    return () => {
      active = false;
    };
  }, [companyId, customerName, historyOnly, refreshKey, operator, customAccess]);

  const printDeliveryNote = async (noteId: string) => {
    setLoadingPreviewNoteId(noteId);
    setError('');
    setSignatureError('');
    setSignatureNotice('');
    try {
      const { data, error: loadError } = await supabase
        .from(operator ? 'operator_delivery_notes' : 'delivery_notes')
        .select(DELIVERY_COLUMNS)
        .eq('id', noteId)
        .eq('company_id', companyId)
        .maybeSingle();
      if (loadError) throw new Error(loadError.message);
      if (!data) throw new Error('لم يتم العثور على سند التسليم.');
      const latestNote = data as unknown as DeliveryNote;
      setNotes((current) =>
        current.map((note) =>
          note.id === latestNote.id ? latestNote : note
        )
      );
      setPrintingNoteId(latestNote.id);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? `تعذر تحديث بيانات سند التسليم من قاعدة البيانات: ${caught.message}`
          : 'تعذر تحديث بيانات سند التسليم من قاعدة البيانات.'
      );
    } finally {
      setLoadingPreviewNoteId(null);
    }
  };

  const saveDeliveryNoteSignature = async (
    note: DeliveryNote,
    signatureDataUrl: string,
    signerName: string
  ) => {
    if (isDemoGuest && !isDemoInteractive) return notifyDemoBlocked();
    const signedAt = new Date().toISOString();
    const signature = {
      signature_data_url: signatureDataUrl,
      signature_name: signerName,
      signature_signed_at: signedAt,
    };
    setSavingSignature(true);
    setSignatureError('');
    setSignatureNotice('');
    setNotice('');
    try {
      const { data: updatedNote, error: saveError } = await supabase
        .from(operator ? 'operator_delivery_notes' : 'delivery_notes')
        .update(signature)
        .eq('id', note.id)
        .eq('company_id', companyId)
        .select(
          'id, signature_data_url, signature_name, signature_signed_at'
        )
        .maybeSingle();
      if (saveError) throw new Error(saveError.message);
      if (!updatedNote) throw new Error('لم يتم تحديث سجل إشعار التسليم.');
      const savedSignature =
        updatedNote as unknown as DeliveryNoteSignatureRow;
      setNotice('تم حفظ التوقيع في إشعار التسليم.');
      setSignatureNotice('تم حفظ التوقيع في قاعدة البيانات.');
      setNotes((current) =>
        current.map((item) =>
          item.id === note.id ? { ...item, ...savedSignature } : item
        )
      );
      setSigningNoteId(null);
    } catch (caught: unknown) {
      setSignatureError(
        caught instanceof Error
          ? `تعذر حفظ التوقيع في قاعدة البيانات: ${caught.message}`
          : 'تعذر حفظ التوقيع في قاعدة البيانات. تحقق من الاتصال والصلاحيات.'
      );
    } finally {
      setSavingSignature(false);
    }
  };

  const saveDeliveryNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest && !isDemoInteractive) {
      notifyDemoBlocked();
      return;
    }
    const batch = Number(batchNumber);
    if (
      !customerName.trim() ||
      !productName.trim() ||
      !Number.isFinite(batch) ||
      !Number.isInteger(batch) ||
      batch < 1 ||
      !Number.isFinite(kg) ||
      kg <= 0 ||
      !Number.isInteger(pieces) ||
      pieces < 0 || pieces > 2147483647 || kg >= 100000000000 ||
      !driverName.trim() ||
      !vehicleNumber.trim()
    ) {
      setError('تحقق من الزبون والصنف والدفعة والكميات وبيانات السائق والسيارة.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { error: saveError } = await supabase.rpc(
        'create_packaged_delivery_note',
        {
          p_company_id: companyId,
          p_customer_name: customerName,
          p_product_name: productName.trim(),
          p_production_run_id: selectedRun?.id ?? null,
          p_batch_number: batch,
          p_packaging_details: packaging,
          p_quantity_kg: kg,
          p_quantity_pieces: pieces,
          p_driver_name: driverName.trim(),
          p_vehicle_number: vehicleNumber.trim(),
          p_delivery_date: deliveryDate,
        }
      );
      if (saveError) throw new Error(saveError.message);
      setPackaging({ items: [newItem()], note: '' });
      setSelectedRunId('');
      setDriverName('');
      setVehicleNumber('');
      setDeliveryDate(TODAY);
      setNotice(
        selectedRun
          ? 'تم حفظ إشعار التسليم وتحديث رصيد التشغيل.'
          : 'تم حفظ إشعار التسليم.'
      );
      setRefreshKey((current) => current + 1);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : 'تعذر حفظ إشعار التسليم.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-4 font-cairo">
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {notice}
        </p>
      )}

      {isDemoGuest && !isDemoInteractive && (
        <span className="inline-flex rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
          وضع المعاينة للقراءة فقط
        </span>
      )}

      {!historyOnly && (!isDemoGuest || isDemoInteractive) && (
        <form
          onSubmit={saveDeliveryNote}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                إشعار تسليم جديد
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                اختر صنفًا من تشغيل الزبون أو اكتب اسم صنف جديد.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-bold text-slate-600">
              اسم الزبون
              <CustomerSelect
                required
                value={customerName}
                customers={customers.map((customer) => customer.name)}
                onChange={(nextCustomer) => {
                  setCustomerName(nextCustomer);
                  setSelectedRunId('');
                  setPackaging({ items: [newItem()], note: '' });
                  if (!nextCustomer) {
                    setRuns([]);
                    setNotes([]);
                    setBatchNumber('1');
                  }
                }}
                disabled={loadingCustomers || customers.length === 0}
                placeholder="اختر زبوناً مسجلاً"
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              رقم الدفعة
              <input
                required
                type="number"
                min="1"
                step="1"
                value={batchNumber}
                onChange={(event) => setBatchNumber(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
              />
            </label>
            <label className="text-xs font-bold text-slate-600 sm:col-span-2">
              تشغيل جاري (اختياري)
              <select
                value={selectedRunId}
                onChange={(event) => {
                  const runId = event.target.value;
                  setSelectedRunId(runId);
                  const run = runs.find((item) => item.id === runId);
                  if (run) setPackaging({
                    ...packaging,
                    items: [{ ...packaging.items[0], name: run.product_name }],
                  });
                }}
                disabled={packaging.items.length > 1 || loadingCustomerData || runs.length === 0}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
              >
                <option value="">بدون ربط بتشغيل</option>
                {runs
                  .filter(
                    (run) => run.produced_quantity > run.delivered_quantity
                  )
                  .map((run) => (
                    <option key={run.id} value={run.id}>
                      {run.product_name} · متبقي{' '}
                      {run.produced_quantity - run.delivered_quantity} قطعة ·{' '}
                      {run.run_date}
                    </option>
                  ))}
              </select>
            </label>
            <PackagingEditor value={packaging} change={setPackaging} linked={!!selectedRunId} />
            <label className="text-xs font-bold text-slate-600">
              اسم السائق
              <input
                required
                value={driverName}
                onChange={(event) => setDriverName(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              رقم السيارة
              <input
                required
                value={vehicleNumber}
                onChange={(event) => setVehicleNumber(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              التاريخ
              <input
                required
                type="date"
                value={deliveryDate}
                onChange={(event) => setDeliveryDate(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={
                saving ||
                !customerName.trim() ||
                !productName.trim() ||
                kg <= 0
              }
              className="h-10 rounded-lg bg-primary-700 px-5 text-sm font-bold text-white hover:bg-primary-800 disabled:opacity-50"
            >
              {saving ? 'جارٍ حفظ الإشعار...' : 'حفظ إشعار التسليم'}
            </button>
          </div>
        </form>
      )}

      {historyOnly && (
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="font-black text-slate-800">
            {historyOnly
              ? 'سجل إشعارات التسليم'
              : `إشعارات التسليم ${customerName ? `· ${customerName}` : ''}`}
          </h2>
          <span className="text-xs text-slate-500">
            {filteredNotes.length} دفعة
          </span>
        </div>
        {loadingCustomerData ? (
          <div role="status" aria-busy="true" className="space-y-3 p-4">
            {Array.from({ length: 4 }, (_, index) => (
              <SkeletonShimmer key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : filteredNotes.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">
            لا توجد دفعات تسليم لهذا الزبون.
          </p>
        ) : (
          <>
            <div className="space-y-2 p-3 lg:hidden">
              {filteredNotes.map((note) => (
                <article
                  key={note.id}
                  className="space-y-2 rounded-lg border border-slate-200 px-3 py-2"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="shrink-0 rounded-md bg-blue-50 px-2 py-1 text-xs font-black text-blue-800">
                      {formatDocumentNumber('D', note.document_number)}
                    </span>
                    <h3 className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900">
                      {note.customer_name}
                    </h3>
                    <span
                      className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${
                        note.signature_data_url
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {note.signature_data_url ? 'موقّع' : 'بانتظار التوقيع'}
                    </span>
                    {!operator && note.invoice_id && (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-800">
                        تمت الفوترة
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-600">
                    {note.delivery_date} · {formatNumber(note.quantity_kg, 3)} كغ
                    {' · '}
                    {note.quantity_pieces ? formatNumber(note.quantity_pieces, 0) + ' قطعة' : '—'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void printDeliveryNote(note.id)}
                    disabled={loadingPreviewNoteId === note.id}
                    className="flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-[#0044AA]/25 bg-white px-3 text-xs font-semibold text-[#0044AA] hover:bg-blue-50"
                  >
                    <LuEye aria-hidden="true" />{' '}
                    {loadingPreviewNoteId === note.id
                      ? 'جارٍ التحديث...'
                      : 'معاينة وطباعة'}
                  </button>
                </article>
              ))}
            </div>
            <div className="hidden lg:block">
              <table className="w-full table-fixed text-start text-sm">
                <colgroup>
                  <col className="w-[13%]" />
                  <col className="w-[13%]" />
                  <col className="w-[13%]" />
                  <col className="w-[17%]" />
                  <col className="w-[11%]" />
                  <col className="w-[15%]" />
                  <col className="w-[18%]" />
                </colgroup>
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-3 py-3">الدفعة</th>
                    <th className="px-3 py-3">الصنف</th>
                    <th className="px-3 py-3">الكمية</th>
                    <th className="px-3 py-3">السائق والسيارة</th>
                    <th className="px-3 py-3">التاريخ</th>
                    <th className="px-3 py-3">التوقيع</th>
                    <th className="px-3 py-3">المستند والإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredNotes.map((note) => (
                    <tr key={note.id}>
                      <td className="wrap-break-word px-2 py-3 font-bold">
                        {formatDocumentNumber('D', note.document_number)}
                        <span className="block font-normal">
                          الدفعة رقم {note.batch_number}
                        </span>
                        {!operator && note.invoice_id && (
                          <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-semibold text-emerald-800">
                            تمت الفوترة
                          </span>
                        )}
                      </td>
                      <td className="wrap-break-word px-2 py-3">
                        {(note.product_name ||
                          (note.production_run_id
                            ? runById.get(note.production_run_id)?.product_name
                            : null)) ??
                          '—'}
                      </td>
                      <td className="wrap-break-word px-2 py-3">
                        {formatNumber(note.quantity_kg, 3)} كغ ·{' '}
                        {note.quantity_pieces ? formatNumber(note.quantity_pieces, 0) + ' قطعة' : '—'}
                      </td>
                      <td className="wrap-break-word px-2 py-3">
                        {note.driver_name} · {note.vehicle_number}
                      </td>
                      <td className="wrap-break-word px-2 py-3">
                        {note.delivery_date}
                      </td>
                      <td className="wrap-break-word px-2 py-3">
                        {note.signature_data_url ? (
                          <span className="font-semibold text-emerald-700">
                            موقّع · {note.signature_name || note.driver_name}
                          </span>
                        ) : (
                          <span className="text-slate-500">
                            بانتظار التوقيع
                          </span>
                        )}
                      </td>
                      <td className="wrap-break-word px-2 py-3">
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => void printDeliveryNote(note.id)}
                            disabled={loadingPreviewNoteId === note.id}
                            className="flex h-8 items-center gap-1 rounded-lg border border-[#0044AA]/25 bg-white px-2 text-xs font-semibold text-[#0044AA] hover:bg-blue-50"
                          >
                            <LuEye aria-hidden="true" />{' '}
                            {loadingPreviewNoteId === note.id
                              ? 'جارٍ التحديث...'
                              : 'معاينة'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      )}

      {noteBeingPrinted &&
        createPortal(
        <div
          className="fixed inset-0 z-[9999] flex flex-col overflow-hidden bg-slate-950/50 p-2 sm:p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="معاينة إشعار التسليم"
        >
          <div className="my-auto flex max-h-full min-h-0 w-full max-w-5xl flex-col self-center overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="no-print z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white p-3 sm:flex-nowrap sm:gap-3 sm:p-4 print:hidden">
              <h2 className="w-full text-sm font-semibold leading-5 text-slate-800 sm:min-w-0 sm:flex-1 sm:truncate sm:text-base">
                {formatDocumentNumber('D', noteBeingPrinted.document_number)} ·
                سند تسليم بضائع
              </h2>
              <div className="flex shrink-0 items-center gap-2">
                <PrintButton>طباعة</PrintButton>
                <button
                  type="button"
                  onClick={() => setPrintingNoteId(null)}
                  aria-label="إغلاق المعاينة"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <LuX aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto bg-slate-100 p-3 sm:p-5">
              <div ref={previewRef}>
              <PrintLayout
                salesDocument
                title="سند تسليم بضائع"
                englishTitle="DELIVERY NOTE"
                documentNumber={formatDocumentNumber(
                  'D',
                  noteBeingPrinted.document_number
                )}
                documentNumberLabel="رقم السند"
                date={noteBeingPrinted.delivery_date}
                dateLabel="تاريخ التسليم"
                showSignatures={false}
                className="delivery-note-print-document"
                footerContent={
                <section className="delivery-signature-grid grid grid-cols-1 justify-items-end text-right text-xs">
                  <div className="w-64 max-w-full p-3">
                    <p className="font-bold">توقيع السائق المستلم</p>
                    <p className="mt-1">
                      {noteBeingPrinted.signature_name ||
                        noteBeingPrinted.driver_name}
                    </p>
                    <div className="mt-1 flex h-16 items-end justify-center border-b border-slate-400">
                      {noteBeingPrinted.signature_data_url && (
                        <img
                          src={noteBeingPrinted.signature_data_url}
                          alt="التوقيع الإلكتروني للمستلم"
                          className="mx-auto max-h-full max-w-full object-contain"
                        />
                      )}
                    </div>
                  </div>
                </section>
                }
              >
              <div className="delivery-parties mb-4 grid grid-cols-2 gap-3 border-b border-slate-300 pb-3 text-xs">
                <section>
                  <h2 className="mb-1 font-black text-[#0044AA]">العميل</h2>
                  <p className="text-base font-black text-[#0B1F3A]">
                    {noteBeingPrinted.customer_name}
                  </p>
                </section>
                <section className="border-s border-slate-300 ps-3">
                  <h2 className="mb-1 font-black text-[#0044AA]">
                    بيانات النقل
                  </h2>
                  <p className="flex justify-between gap-2">
                    <span>رقم الدفعة</span>
                    <strong>{noteBeingPrinted.batch_number}</strong>
                  </p>
                  <p className="mt-1 flex justify-between gap-2">
                    <span>اسم السائق</span>
                    <strong>{noteBeingPrinted.driver_name}</strong>
                  </p>
                  <p className="mt-1 flex justify-between gap-2">
                    <span>رقم السيارة</span>
                    <strong>{noteBeingPrinted.vehicle_number}</strong>
                  </p>
                </section>
              </div>
              <div className="delivery-table-space">
              <table style={{ zoom: tableZoom }} className="delivery-items-table w-full border-collapse text-right text-xs">
                <thead>
                  <tr>
                    <th className="p-2">#</th>
                    <th className="p-2">الصنف</th>
                    <th className="p-2">{noteBeingPrinted.packaging_details ? 'تفاصيل الأكياس' : 'الصباغ'}</th>
                    <th className="p-2">العدد (قطعة)</th>
                    <th className="p-2">الوزن (كغ)</th>
                  </tr>
                </thead>
                <tbody>
                  {noteBeingPrinted.packaging_details ? (
                    <PackagingRows details={noteBeingPrinted.packaging_details} />
                  ) : <tr>
                    <td className="border-b border-slate-200 p-2">1</td>
                    <td className="border-b border-slate-200 p-2 font-bold">
                      {(noteBeingPrinted.product_name ||
                        (noteBeingPrinted.production_run_id
                          ? runById.get(noteBeingPrinted.production_run_id)
                              ?.product_name
                          : null)) ??
                        '—'}
                    </td>
                    <td className="border-b border-slate-200 p-2">غير محدد</td>
                    <td className="border-b border-slate-200 p-2 font-bold">
                      {noteBeingPrinted.quantity_pieces ? formatNumber(noteBeingPrinted.quantity_pieces, 0) : '—'}
                    </td>
                    <td className="border-b border-slate-200 p-2 font-bold">
                      {formatNumber(noteBeingPrinted.quantity_kg, 3)}
                    </td>
                  </tr>}
                  <tr className="delivery-total font-black text-[#0B2B4B]">
                    <td colSpan={3} className="p-2 text-left">
                      الإجمالي
                    </td>
                    <td className="p-2">
                      {noteBeingPrinted.quantity_pieces ? formatNumber(noteBeingPrinted.quantity_pieces, 0) : '—'}
                    </td>
                    <td className="p-2">
                      {formatNumber(noteBeingPrinted.quantity_kg, 3)}
                    </td>
                  </tr>
                </tbody>
              </table>
              </div>
              </PrintLayout>
              </div>
              <section className="no-print mx-auto max-w-[210mm] bg-white mt-5 rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-800">
                    توقيع المستلم / السائق
                  </h3>
                  {noteBeingPrinted.signature_data_url ? (
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                      تم الاستلام والتوقيع
                    </span>
                  ) : isDemoGuest && !isDemoInteractive ? null : (
                    <button
                      type="button"
                      onClick={() => {
                        setSignatureError('');
                        setSignatureNotice('');
                        setSigningNoteId(noteBeingPrinted.id);
                      }}
                      className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand px-3 text-sm text-white"
                    >
                      <LuPenLine aria-hidden="true" /> توقيع الآن
                    </button>
                  )}
                </div>
                {signatureError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
                  >
                    {signatureError}
                  </p>
                )}
                {signatureNotice && (
                  <p
                    role="status"
                    className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
                  >
                    {signatureNotice}
                  </p>
                )}
                {signingNoteId === noteBeingPrinted.id ? (
                  <div className="mt-3">
                    <SignaturePad
                      initialName={
                        noteBeingPrinted.signature_name ||
                        noteBeingPrinted.driver_name
                      }
                      saving={savingSignature}
                      onCancel={() => {
                        setSigningNoteId(null);
                        setSignatureError('');
                      }}
                      onSave={(signatureDataUrl, signerName) =>
                        saveDeliveryNoteSignature(
                          noteBeingPrinted,
                          signatureDataUrl,
                          signerName
                        )
                      }
                    />
                  </div>
                ) : noteBeingPrinted.signature_data_url ? (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <img
                      src={noteBeingPrinted.signature_data_url}
                      alt={`توقيع ${noteBeingPrinted.signature_name ?? 'المستلم'}`}
                      className="h-20 max-w-full border-b border-slate-300 object-contain"
                    />
                    <div className="text-xs text-slate-600">
                      <p>{noteBeingPrinted.signature_name}</p>
                      <p className="mt-1">
                        {noteBeingPrinted.signature_signed_at
                          ? new Date(
                              noteBeingPrinted.signature_signed_at
                            ).toLocaleString(AR_LOCALE)
                          : '—'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    لم يُسجّل توقيع لهذا الإشعار بعد.
                  </p>
                )}
              </section>
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
};

export default DeliveryNotesTab;
