import { displayLocale, formatNumber } from '../../utils/format';
import { machineDisplayName } from '../../utils/machineName';
import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import {
  LuArrowLeft,
  LuArrowDownToLine,
  LuArrowUpFromLine,
  LuPencil,
  LuTrash2,
} from 'react-icons/lu';
import { useTenant } from '../../shared/contexts/tenantState';
import { useLang } from '../../shared/hooks/useLang';
import PageSkeleton, {
  LoadError,
  SkeletonShimmer,
} from '../../shared/components/PageSkeleton';
import DeleteProductModal from './DeleteProductModal';
import EditProductModal from './EditProductModal';
import InventoryMovementModal, {
  type InventoryMovementItem,
} from './InventoryMovementModal';
import { useGetProducts, usePatchInventory } from './useInventory';
import { PRODUCT_IMAGE_FALLBACK, resolveImageSrc } from './stockUtils';
import { supabase } from '../../utils/supabaseClient';

interface ProductionHistoryRow {
  id: string;
  produced_quantity: number;
  run_date: string;
  machine_name: string;
  notes: string | null;
}

interface InvoiceItemHistoryRow {
  id: string;
  invoice_id: string;
  item_quantity: number;
}

interface InvoiceHistoryRow {
  id: string;
  invoice_number: string | number | null;
  date: string | null;
}

interface AdjustmentHistoryRow {
  invoice_item_id: string | null;
  id: string;
  quantity: number;
  notes: string | null;
  created_at: string;
}

interface ProductActivity {
  id: string;
  type: 'إنتاج' | 'مبيعات' | 'تعديل';
  quantity: number;
  date: string;
  details: string;
}

const ProductDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { companyId } = useTenant();
  const { t, lang, routePrefix } = useLang();
  const {
    data: products = [],
    isError: productsError,
    isLoading: loadingProducts,
  } = useGetProducts();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [movementDirection, setMovementDirection] = useState<
    'add' | 'withdraw' | null
  >(null);
  const updateProductMutation = usePatchInventory('products');
  const product = products.find((item) => String(item.id) === id);
  const inventoryPath = routePrefix + '/inventory';

  const {
    data: activities = [],
    isLoading: loadingActivities,
    error: activityError,
  } = useQuery<ProductActivity[]>({
    queryKey: ['productActivity', companyId, id],
    enabled: Boolean(product),
    queryFn: async () => {
      if (!product) return [];
      const [productionResult, itemsResult, adjustmentResult] =
        await Promise.all([
          supabase
            .from('production_runs')
            .select('id, produced_quantity, run_date, machine_name, notes')
            .eq('company_id', companyId)
            .eq('process_type', 'own_stock')
            .eq('product_name', product.name)
            .order('run_date', { ascending: false }),
          supabase
            .from('invoice_items')
            .select('id, invoice_id, item_quantity')
            .eq('company_id', companyId)
            .eq('product_id', product.id),
          supabase
            .from('product_stock_adjustments')
            .select('id, invoice_item_id, quantity, notes, created_at')
            .eq('company_id', companyId)
            .eq('product_id', String(product.id))
            .order('created_at', { ascending: false }),
        ]);

      const loadError =
        productionResult.error ?? itemsResult.error ?? adjustmentResult.error;
      if (loadError) throw new Error(loadError.message);

      const productionRows = (productionResult.data ??
        []) as unknown as ProductionHistoryRow[];
      const invoiceItems = (itemsResult.data ??
        []) as unknown as InvoiceItemHistoryRow[];
      const adjustmentRows = (adjustmentResult.data ??
        []) as unknown as AdjustmentHistoryRow[];
      const invoiceIds = [
        ...new Set(invoiceItems.map((item) => item.invoice_id)),
      ];
      let invoices: InvoiceHistoryRow[] = [];

      if (invoiceIds.length > 0) {
        const { data, error } = await supabase
          .from('invoices')
          .select('id, invoice_number, date')
          .eq('company_id', companyId)
          .in('id', invoiceIds);
        if (error) throw new Error(error.message);
        invoices = (data ?? []) as unknown as InvoiceHistoryRow[];
      }

      const invoiceById = new Map(
        invoices.map((invoice) => [invoice.id, invoice])
      );
      const productionActivities: ProductActivity[] = productionRows.map(
        (run) => ({
          id: `production-${run.id}`,
          type: 'إنتاج',
          quantity: Number(run.produced_quantity),
          date: run.run_date,
          details: [machineDisplayName(run.machine_name), run.notes].filter(Boolean).join(' · '),
        })
      );
      const salesActivities: ProductActivity[] = invoiceItems.map((item) => {
        const invoice = invoiceById.get(item.invoice_id);
        return {
          id: `sale-${item.id}`,
          type: 'مبيعات',
          quantity: -Math.abs(Number(item.item_quantity)),
          date: invoice?.date ?? '',
          details: invoice?.invoice_number
            ? `فاتورة رقم ${invoice.invoice_number}`
            : 'فاتورة مبيعات',
        };
      });
      // The invoice line already represents the sale in this timeline.
      const saleIds = new Set(invoiceItems.map((item) => String(item.id)));
      const stockAdjustments: ProductActivity[] = adjustmentRows
        .filter((row) => !row.invoice_item_id || !saleIds.has(row.invoice_item_id))
        .map((adjustment) => ({
          id: `adjustment-${adjustment.id}`,
          type: 'تعديل',
          quantity: Number(adjustment.quantity),
          date: adjustment.created_at,
          details: adjustment.notes || 'تعديل رصيد المخزون',
        }));

      return [
        ...productionActivities,
        ...salesActivities,
        ...stockAdjustments,
      ].sort((left, right) => right.date.localeCompare(left.date));
    },
  });

  const movementItem: InventoryMovementItem[] = product
    ? [
        {
          id: product.id,
          name: product.name,
          amount: Number(product.stock),
          unit: t('inventory.pieces'),
        },
      ]
    : [];

  const saveStockMovement = async (
    itemId: string | number,
    quantity: number
  ): Promise<string | null> => {
    if (!product || String(itemId) !== String(product.id) || !movementDirection)
      return 'تعذر تحديد المنتج أو نوع الحركة.';
    const delta = movementDirection === 'add' ? quantity : -quantity;

    try {
      await updateProductMutation.mutateAsync({
        tableName: 'products',
        id: product.id,
        newAmount: Number(product.stock) + delta,
        delta,
        notes: movementDirection === 'add' ? 'توريد كمية' : 'سحب كمية',
      });
      setMovementDirection(null);
      return null;
    } catch (caught: unknown) {
      return caught instanceof Error
        ? caught.message
        : 'تعذر تحديث رصيد المنتج.';
    }
  };

  if (productsError) return <LoadError />;
  if (loadingProducts) return <PageSkeleton variant="cards" />;

  if (!product) {
    return (
      <main className="min-h-screen bg-transparent p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-4">
          <button
            type="button"
            onClick={() => navigate(inventoryPath)}
            className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700"
          >
            <LuArrowLeft aria-hidden="true" /> العودة للمستودع
          </button>
          <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-700">
            تعذر العثور على المنتج المطلوب.
          </p>
        </div>
      </main>
    );
  }

  const productImage = resolveImageSrc(product.image);

  return (
    <main className="min-h-screen bg-transparent p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <button
          type="button"
          onClick={() => navigate(inventoryPath)}
          className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
        >
          <LuArrowLeft aria-hidden="true" /> العودة للمستودع
        </button>

        <section className="grid overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
          <div className="h-36 bg-slate-100 md:h-48">
            <img
              src={productImage}
              alt={product.name}
              onError={(event) => {
                event.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
              }}
              className="h-36 w-full object-contain p-3 md:h-48"
            />
          </div>
          <div className="flex flex-col justify-center p-4 sm:p-5">
            <p className="text-sm font-bold text-slate-500">
              {t('inventory.products')}
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              {product.name}
            </h1>
            <div className="mt-3 border-y border-slate-200 py-3">
              <p className="text-sm font-bold text-slate-500">
                {t('inventory.stock_label')}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {formatNumber(Number(product.stock))}
                <span className="ms-2 text-base font-bold text-slate-500">
                  {t('inventory.pieces')}
                </span>
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMovementDirection('add')}
                className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#003388]"
              >
                <LuArrowDownToLine aria-hidden="true" /> توريد كمية
              </button>
              <button
                type="button"
                onClick={() => setMovementDirection('withdraw')}
                className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 text-sm font-semibold text-rose-700 hover:bg-rose-100"
              >
                <LuArrowUpFromLine aria-hidden="true" /> سحب كمية
              </button>
              <button
                type="button"
                onClick={() => setIsEditOpen(true)}
                className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              >
                <LuPencil aria-hidden="true" /> تعديل بيانات المنتج
              </button>
              <button
                type="button"
                onClick={() => setIsDeleteOpen(true)}
                className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 text-sm font-semibold text-rose-700 hover:bg-rose-100"
              >
                <LuTrash2 aria-hidden="true" /> حذف المنتج
              </button>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
            <h2 className="font-semibold text-slate-900">سجل حركات المنتج</h2>
            <span className="text-xs text-slate-500">
              {activities.length} حركة
            </span>
          </div>
          {loadingActivities ? (
            <div role="status" aria-busy="true" className="space-y-3 p-5">
              {Array.from({ length: 4 }, (_, index) => (
                <SkeletonShimmer key={index} className="h-8 w-full" />
              ))}
            </div>
          ) : activityError ? (
            <p role="alert" className="p-5 text-sm text-rose-700">
              تعذر تحميل سجل الحركات: {activityError.message}
            </p>
          ) : activities.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">
              لا توجد حركات مسجلة لهذا المنتج.
            </p>
          ) : (
            <div className="overflow-x-auto scroll-smooth">
              <table className="w-full min-w-140 text-start text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">التاريخ</th>
                    <th className="px-4 py-3 font-bold">نوع الحركة</th>
                    <th className="px-4 py-3 font-bold">الكمية</th>
                    <th className="px-4 py-3 font-bold">التفاصيل</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((activity) => (
                    <tr key={activity.id} className="border-t border-slate-100">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {activity.date
                          ? new Date(activity.date).toLocaleDateString(
                              displayLocale(lang === 'ar')
                            )
                          : '—'}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-800">
                        {activity.type}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 font-bold tabular-nums ${activity.type === 'مبيعات' || activity.quantity < 0 ? 'text-rose-600' : 'text-emerald-700'}`}
                      >
                        {activity.quantity > 0 ? '+' : ''}
                        {formatNumber(activity.quantity)}{' '}
                        {t('inventory.pieces')}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {activity.details || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <EditProductModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ['products'] });
          void queryClient.invalidateQueries({
            queryKey: ['productActivity', companyId, id],
          });
        }}
        productId={product.id}
        currentData={{
          name: product.name,
          stock: String(product.stock),
          image: product.image,
        }}
      />
      <DeleteProductModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ['products'] });
          navigate(inventoryPath);
        }}
        productId={product.id}
        productName={product.name}
      />
      {movementDirection && (
        <InventoryMovementModal
          isOpen
          onClose={() => setMovementDirection(null)}
          onSave={saveStockMovement}
          isSaving={updateProductMutation.isPending}
          items={movementItem}
          direction={movementDirection}
          sectionLabel={t('inventory.products')}
        />
      )}
    </main>
  );
};

export default ProductDetailsPage;
