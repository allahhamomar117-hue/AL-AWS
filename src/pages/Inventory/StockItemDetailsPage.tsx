import { displayLocale, formatNumber } from '../../utils/format';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  LuArrowDownToLine,
  LuArrowLeft,
  LuArrowUpFromLine,
  LuPencil,
  LuTrash2,
} from 'react-icons/lu';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import PageSkeleton, {
  LoadError,
  SkeletonShimmer,
} from '../../shared/components/PageSkeleton';
import { useTenant } from '../../shared/contexts/tenantState';
import { useLang } from '../../shared/hooks/useLang';
import { supabase } from '../../utils/supabaseClient';
import InventoryMovementModal from './InventoryMovementModal';
import {
  useGetDyes,
  useGetMaterials,
  usePatchInventory,
  type DyeItem,
} from './useInventory';

interface AdjustmentRow {
  id: string;
  quantity: number;
  notes: string | null;
  movement_type: string;
  supplier_name: string | null;
  purchase_invoice_number: string | null;
  transaction_date: string | null;
  purchase_cost: number | null;
  created_at: string;
}

const StockItemDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { companyId } = useTenant();
  const { t, isArabic, routePrefix, tr } = useLang();
  const tableName = location.pathname.toLowerCase().includes('/inventory/dyes/')
    ? 'dyes'
    : 'materials';
  const isDye = tableName === 'dyes';
  const {
    data: materials = [],
    isError: materialsError,
    isLoading: materialsLoading,
  } = useGetMaterials();
  const {
    data: dyes = [],
    isError: dyesError,
    isLoading: dyesLoading,
  } = useGetDyes();
  const item = (isDye ? dyes : materials).find(
    (candidate) => String(candidate.id) === id
  );
  const [movementDirection, setMovementDirection] = useState<
    'add' | 'withdraw' | null
  >(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editColor, setEditColor] = useState('#2563eb');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const updateStockMutation = usePatchInventory(tableName);
  const inventoryPath = routePrefix + '/inventory';

  const {
    data: adjustments = [],
    isLoading: adjustmentsLoading,
    error: adjustmentsError,
  } = useQuery<AdjustmentRow[]>({
    queryKey: ['inventoryStockAdjustments', companyId, tableName, id],
    enabled: Boolean(id && item),
    queryFn: async () => {
      const { data, error: queryError } = await supabase
        .from('inventory_stock_adjustments')
        .select(
          'id, quantity, notes, movement_type, supplier_name, purchase_invoice_number, transaction_date, purchase_cost, created_at'
        )
        .eq('company_id', companyId)
        .eq('table_name', tableName)
        .eq('item_id', id ?? '')
        .order('created_at', { ascending: false });
      if (queryError) throw new Error(queryError.message);
      return (data ?? []) as unknown as AdjustmentRow[];
    },
  });

  const beginEdit = () => {
    if (!item) return;
    setEditName(item.name);
    setEditUnit(item.unit);
    setEditColor(isDye ? (item as DyeItem).color : '#2563eb');
    setError('');
    setIsEditOpen(true);
  };

  const saveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item || !editName.trim() || !editUnit.trim()) return;
    setIsSaving(true);
    setError('');
    try {
      const updates = {
        name: editName.trim(),
        unit: editUnit.trim(),
        ...(isDye ? { color: editColor } : {}),
      };
      const { error: updateError } = await supabase
        .from(tableName)
        .update(updates)
        .eq('id', item.id)
        .eq('company_id', companyId);
      if (updateError) throw new Error(updateError.message);
      await queryClient.invalidateQueries({ queryKey: [tableName] });
      setIsEditOpen(false);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'تعذر تعديل الصنف.');
    } finally {
      setIsSaving(false);
    }
  };

  const deleteItem = async () => {
    if (!item || !window.confirm(`هل تريد حذف «${item.name}» نهائياً؟`)) return;
    setIsSaving(true);
    setError('');
    try {
      const { error: deleteError } = await supabase
        .from(tableName)
        .delete()
        .eq('id', item.id)
        .eq('company_id', companyId);
      if (deleteError) throw new Error(deleteError.message);
      await queryClient.invalidateQueries({ queryKey: [tableName] });
      navigate(inventoryPath);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'تعذر حذف الصنف.');
    } finally {
      setIsSaving(false);
    }
  };

  const saveMovement = async (
    itemId: string | number,
    quantity: number
  ): Promise<string | null> => {
    if (!item || String(item.id) !== String(itemId) || !movementDirection)
      return 'تعذر تحديد الصنف أو نوع الحركة.';
    const newAmount =
      Number(item.amount) +
      (movementDirection === 'add' ? quantity : -quantity);
    try {
      await updateStockMutation.mutateAsync({
        tableName,
        id: item.id,
        newAmount,
        notes: movementDirection === 'add' ? 'توريد كمية' : 'سحب كمية',
      });
      await queryClient.invalidateQueries({
        queryKey: ['inventoryStockAdjustments', companyId, tableName, id],
      });
      setMovementDirection(null);
      return null;
    } catch (caught: unknown) {
      return caught instanceof Error ? caught.message : 'تعذر تحديث الرصيد.';
    }
  };

  if (isDye ? dyesError : materialsError) return <LoadError />;
  if (isDye ? dyesLoading : materialsLoading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!item) {
    return (
      <main className="min-h-screen bg-transparent p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-4">
          <button
            type="button"
            onClick={() => navigate(inventoryPath)}
            className="flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700"
          >
            <LuArrowLeft className="rtl:rotate-180" aria-hidden="true" /> العودة
            للمستودع
          </button>
          <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700">
            تعذر العثور على الصنف المطلوب.
          </p>
        </div>
      </main>
    );
  }

  const movementItems = [
    {
      id: item.id,
      name: item.name,
      amount: Number(item.amount),
      unit: item.unit,
    },
  ];

  return (
    <main className="min-h-screen bg-transparent p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <button
          type="button"
          onClick={() => navigate(inventoryPath)}
          className="flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          <LuArrowLeft className="rtl:rotate-180" aria-hidden="true" /> العودة
          للمستودع
        </button>

        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {isDye && (
                <span
                  aria-label={`${tr('لون', 'Color')} ${item.name}`}
                  className="h-14 w-14 shrink-0 rounded-xl border border-slate-200"
                  style={{ backgroundColor: (item as DyeItem).color }}
                />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  {isDye ? t('inventory.dyes') : t('inventory.materials')}
                </p>
                <h1 className="text-xl font-semibold text-slate-900">
                  {item.name}
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  الوحدة: {item.unit}
                </p>
              </div>
            </div>
            <div className="text-start">
              <p className="text-sm font-semibold text-slate-500">
                {t('inventory.stock_label')}
              </p>
              <p className="text-2xl font-semibold tabular-nums text-slate-900">
                {formatNumber(Number(item.amount))} {item.unit}
              </p>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
            >
              {error}
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMovementDirection('add')}
              className="flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#003388]"
            >
              <LuArrowDownToLine aria-hidden="true" /> توريد كمية
            </button>
            <button
              type="button"
              onClick={() => setMovementDirection('withdraw')}
              className="flex h-10 items-center justify-center gap-2 rounded-xl bg-rose-100 px-3 text-sm font-semibold text-rose-700 hover:bg-rose-200"
            >
              <LuArrowUpFromLine aria-hidden="true" /> سحب كمية
            </button>
            <button
              type="button"
              onClick={beginEdit}
              className="flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LuPencil aria-hidden="true" /> تعديل البيانات
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void deleteItem()}
              className="flex h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              <LuTrash2 aria-hidden="true" /> حذف
            </button>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-bold text-slate-900">سجل حركات الصنف</h2>
          </div>
          {adjustmentsLoading ? (
            <div role="status" aria-busy="true" className="space-y-3 p-5">
              {Array.from({ length: 4 }, (_, index) => (
                <SkeletonShimmer key={index} className="h-8 w-full" />
              ))}
            </div>
          ) : adjustmentsError ? (
            <p role="alert" className="p-5 text-sm text-rose-700">
              {adjustmentsError.message}
            </p>
          ) : adjustments.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">لا توجد حركات مسجلة.</p>
          ) : (
            <div className="overflow-x-auto scroll-smooth">
              <ul className="divide-y divide-slate-100">
                {adjustments.map((adjustment) => {
                  const isPurchase = adjustment.movement_type === 'purchase';
                  return (
                    <li
                      key={adjustment.id}
                      className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold text-slate-900">
                          {isPurchase
                            ? 'توريد / شراء من المصروفات'
                            : adjustment.quantity > 0
                              ? 'توريد'
                              : 'سحب / تعديل'}
                        </p>
                        <p className="break-words text-sm text-slate-600">
                          {adjustment.notes || 'تعديل رصيد المخزون'}
                        </p>
                        {adjustment.supplier_name && (
                          <p className="text-sm text-slate-600">
                            المورد: {adjustment.supplier_name}
                          </p>
                        )}
                        {adjustment.purchase_invoice_number && (
                          <p className="text-sm text-slate-600">
                            فاتورة الشراء: {adjustment.purchase_invoice_number}
                          </p>
                        )}
                        {adjustment.purchase_cost !== null && (
                          <p className="text-sm text-slate-600">
                            التكلفة:{' '}
                            {formatNumber(Number(adjustment.purchase_cost))}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-5">
                        <span
                          dir="ltr"
                          className={`font-bold tabular-nums ${adjustment.quantity < 0 ? 'text-rose-700' : 'text-emerald-700'}`}
                        >
                          {adjustment.quantity > 0 ? '+' : ''}
                          {formatNumber(Number(adjustment.quantity))}{' '}
                          {item.unit}
                        </span>
                        <time
                          dateTime={
                            adjustment.transaction_date || adjustment.created_at
                          }
                          className="text-sm text-slate-500"
                        >
                          {new Date(
                            adjustment.transaction_date || adjustment.created_at
                          ).toLocaleDateString(displayLocale(isArabic))}
                        </time>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>

      <ResponsiveModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title={tr('تعديل بيانات الصنف', 'Edit inventory item')}
        size="sm"
      >
        <form onSubmit={(event) => void saveEdit(event)} className="space-y-4">
          <label className="block text-sm font-semibold text-slate-700">
            الاسم
            <input
              required
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            الوحدة
            <input
              required
              value={editUnit}
              onChange={(event) => setEditUnit(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </label>
          {isDye && (
            <label className="flex items-center justify-between text-sm font-semibold text-slate-700">
              اللون
              <input
                type="color"
                value={editColor}
                onChange={(event) => setEditColor(event.target.value)}
                className="h-10 w-14 rounded border border-slate-300 bg-white p-1"
              />
            </label>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSaving}
              className="h-10 flex-1 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm shadow-brand/20 transition-colors hover:bg-brand-hover disabled:opacity-50"
            >
              حفظ التعديلات
            </button>
            <button
              type="button"
              onClick={() => setIsEditOpen(false)}
              className="h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700"
            >
              إلغاء
            </button>
          </div>
        </form>
      </ResponsiveModal>

      {movementDirection && (
        <InventoryMovementModal
          isOpen
          onClose={() => setMovementDirection(null)}
          onSave={saveMovement}
          isSaving={updateStockMutation.isPending}
          items={movementItems}
          direction={movementDirection}
          sectionLabel={isDye ? t('inventory.dyes') : t('inventory.materials')}
        />
      )}
    </main>
  );
};

export default StockItemDetailsPage;
