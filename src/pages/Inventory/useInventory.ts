import { getActiveQueryClient } from '../../shared/queryClient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../utils/supabaseClient';
import { useTenant } from '../../shared/contexts/tenantState';

// --- Interfaces ---
// max_stock اختياري: العمود غير موجود حالياً بقاعدة البيانات،
// فنستخدم حدوداً افتراضية من stockUtils لحين إضافته.
export interface MaterialItem {
  id: string | number;
  name: string;
  amount: number;
  unit: string;
  max_stock?: number | null;
}
export interface DyeItem {
  id: string | number;
  name: string;
  amount: number;
  unit: string;
  color: string;
  max_stock?: number | null;
}
export interface ProductItem {
  id: string | number;
  name: string;
  stock: number;
  image: string;
  max_stock?: number | null;
}

// تم تعديل نوع الصورة لتكون File ليطابق التعديل الجديد في الـ Modal
export interface CreateProductDto {
  name: string;
  stock: number;
  image: File;
}

export interface CreateStockItemDto {
  tableName: 'materials' | 'dyes';
  name: string;
  amount: number;
  color?: string;
}

export interface MaterialPurchaseMetadata {
  supplierName: string | null;
  purchaseInvoiceNumber: string | null;
  transactionDate: string;
  purchaseCost: number;
}

export const recordMaterialPurchaseReceipt = async (
  companyId: string,
  tableName: 'materials' | 'dyes',
  id: string | number,
  quantity: number,
  notes: string,
  metadata: MaterialPurchaseMetadata
): Promise<void> => {
  const { error } = await supabase.rpc('record_inventory_material_purchase', {
    p_company_id: companyId,
    p_table_name: tableName,
    p_item_id: String(id),
    p_quantity: quantity,
    p_notes: notes,
    p_supplier_name: metadata.supplierName,
    p_purchase_invoice_number: metadata.purchaseInvoiceNumber,
    p_transaction_date: metadata.transactionDate,
    p_purchase_cost: metadata.purchaseCost,
  });

  if (error) throw new Error(error.message);
};

const isMissingStockAuditSchema = (error: { code?: string }): boolean =>
  error.code === 'PGRST202' ||
  error.code === 'PGRST205' ||
  error.code === '42P01';

export const invalidateProductStock = async (companyId: string, id?: string | number) => {
  const client = getActiveQueryClient();
  await Promise.all([
    client.invalidateQueries({ queryKey: ['products', companyId] }),
    client.invalidateQueries({
      queryKey: id == null
        ? ['productActivity', companyId]
        : ['productActivity', companyId, String(id)],
    }),
  ]);
};

export const saveProductStock = async (
  companyId: string,
  id: string | number,
  stock: number | { delta: number; invoiceItemId?: string },
  notes: string
): Promise<void> => {
  const { error: rpcError } = await supabase.rpc(
    'record_product_stock_adjustment',
    {
      p_company_id: companyId,
      p_product_id: String(id),
      p_new_stock: typeof stock === 'number' ? stock : null,
      p_delta: typeof stock === 'number' ? null : stock.delta,
      p_invoice_item_id: typeof stock === 'number' ? null : stock.invoiceItemId ?? null,
      p_notes: notes,
    }
  );

  if (rpcError) {
    const reason = isMissingStockAuditSchema(rpcError)
      ? 'خدمة تسجيل الحركات غير متاحة. يرجى تطبيق تحديث قاعدة البيانات.'
      : rpcError.message;
    throw new Error(`تعذر تسجيل حركة المنتج وتحديث رصيده. ${reason}`);
  }
  await invalidateProductStock(companyId, id);
};

const saveMaterialStock = async (
  companyId: string,
  tableName: 'materials' | 'dyes',
  id: string | number,
  newAmount: number,
  notes = 'تعديل رصيد المستودع'
): Promise<void> => {
  const { error: rpcError } = await supabase.rpc(
    'record_inventory_stock_adjustment',
    {
      p_company_id: companyId,
      p_table_name: tableName,
      p_item_id: String(id),
      p_new_amount: newAmount,
      p_notes: notes,
    }
  );

  if (!rpcError) return;
  if (!isMissingStockAuditSchema(rpcError)) throw new Error(rpcError.message);

  const { data, error: updateError } = await supabase
    .from(tableName)
    .update({ amount: newAmount })
    .eq('id', id)
    .eq('company_id', companyId)
    .select('id')
    .maybeSingle();
  if (updateError) throw new Error(updateError.message);
  if (!data) throw new Error('عنصر المستودع غير موجود في الشركة.');
};

export const saveMaterialStockAdjustment = saveMaterialStock;

const recordInitialMaterialStock = async (
  companyId: string,
  tableName: 'materials' | 'dyes',
  id: string | number,
  amount: number,
  notes: string
): Promise<void> => {
  const { error } = await supabase.rpc('record_inventory_stock_receipt', {
    p_company_id: companyId,
    p_table_name: tableName,
    p_item_id: String(id),
    p_quantity: amount,
    p_notes: notes,
  });
  if (error && !isMissingStockAuditSchema(error)) {
    console.error('Unable to record initial warehouse stock:', error.message);
  }
};

// --- Queries ---
export const useGetMaterials = () => {
  const { companyId } = useTenant();
  return useQuery<MaterialItem[]>({
    queryKey: ['materials', companyId],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .eq('company_id', companyId)
        .abortSignal(signal);
      if (error) throw new Error(error.message);
      return data || [];
    },
  });
};

export const useGetDyes = () => {
  const { companyId } = useTenant();
  return useQuery<DyeItem[]>({
    queryKey: ['dyes', companyId],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('dyes')
        .select('*')
        .eq('company_id', companyId)
        .abortSignal(signal);
      if (error) throw new Error(error.message);
      return data || [];
    },
  });
};

export const useGetProducts = () => {
  const { companyId } = useTenant();
  return useQuery<ProductItem[]>({
    queryKey: ['products', companyId],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('company_id', companyId)
        .abortSignal(signal);
      if (error) throw new Error(error.message);
      return data || [];
    },
  });
};

// --- Mutations ---
export const useAddProduct = () => {
  const queryClient = useQueryClient();
  const { companyId } = useTenant();

  return useMutation({
    mutationFn: async (newProduct: CreateProductDto) => {
      let imageUrl = '';

      // 1. رفع الصورة إلى Supabase Storage إذا كانت ملفاً
      if (newProduct.image) {
        const file = newProduct.image;
        const fileExt = file.name.split('.').pop();
        // إنشاء اسم فريد للملف لتجنب تكرار الأسماء
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const filePath = `${fileName}`;

        // رفع الملف إلى Bucket اسمه 'product-images' (يجب إنشاؤه في Supabase)
        const { error: uploadError } = await supabase.storage
          .from('product-images')
          .upload(filePath, file);

        if (uploadError)
          throw new Error(`فشل رفع الصورة: ${uploadError.message}`);

        // الحصول على الرابط العام (Public URL) للصورة المرفوعة
        const { data: publicUrlData } = supabase.storage
          .from('product-images')
          .getPublicUrl(filePath);

        imageUrl = publicUrlData.publicUrl;
      }

      // 2. إدراج المنتج في قاعدة البيانات مع رابط الصورة
      const { data, error } = await supabase
        .from('products')
        .insert({
          company_id: companyId,
          name: newProduct.name,
          stock: newProduct.stock,
          image: imageUrl, // الرابط الذي حصلنا عليه من الـ Storage
        })
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
  });
};

export const useAddStockItem = () => {
  const queryClient = useQueryClient();
  const { companyId } = useTenant();

  return useMutation({
    mutationFn: async ({
      tableName,
      name,
      amount,
      color,
    }: CreateStockItemDto) => {
      const itemData = {
        company_id: companyId,
        name,
        amount,
        unit: 'kg',
        ...(tableName === 'dyes' ? { color: color || '#2563eb' } : {}),
      };
      const { data, error } = await supabase
        .from(tableName)
        .insert(itemData)
        .select()
        .single();

      if (error) throw new Error(error.message);
      await recordInitialMaterialStock(
        companyId,
        tableName,
        data.id,
        amount,
        'إضافة مخزون ابتدائي'
      );
      return data;
    },
    onSuccess: (_data, variables) =>
      queryClient.invalidateQueries({ queryKey: [variables.tableName] }),
  });
};

export function usePatchInventory(queryKeyToInvalidate: string) {
  const queryClient = useQueryClient();
  const { companyId } = useTenant();

  return useMutation({
    mutationFn: async ({
      tableName,
      id,
      newAmount,
      delta,
      notes,
    }: {
      tableName: string;
      id: string | number;
      newAmount: number;
      delta?: number;
      notes?: string;
    }) => {
      if (tableName === 'products') {
        await saveProductStock(
          companyId,
          id,
          delta == null ? newAmount : { delta },
          notes ?? 'تعديل رصيد المنتج من المستودع'
        );
        return null;
      }

      if (tableName === 'materials' || tableName === 'dyes') {
        await saveMaterialStock(
          companyId,
          tableName,
          id,
          newAmount,
          notes ?? 'تعديل رصيد المستودع'
        );
        return null;
      }

      // ديناميكية الحقل: إذا كان الجدول للمنتجات نحدث الـ stock، وإلا نحدث الـ amount
      const updateData =
        tableName === 'products' ? { stock: newAmount } : { amount: newAmount };

      const { data, error } = await supabase
        .from(tableName)
        .update(updateData)
        .eq('id', id)
        .eq('company_id', companyId)
        .select();

      if (error) throw new Error(error.message);
      return data;
    },

    onMutate: async ({ id, newAmount }) => {
      await queryClient.cancelQueries({
        queryKey: [queryKeyToInvalidate, companyId],
      });
      const previousData = queryClient.getQueryData([
        queryKeyToInvalidate,
        companyId,
      ]);

      // تحديث تفاؤلي ذكي يدعم الـ stock والـ amount بالـ Cache
      queryClient.setQueryData(
        [queryKeyToInvalidate, companyId],
        (old: ProductItem[] | DyeItem[] | MaterialItem[] = []) =>
          old.map((item) => {
            if (item.id === id) {
              return queryKeyToInvalidate === 'products'
                ? { ...item, stock: newAmount }
                : { ...item, amount: newAmount };
            }
            return item;
          })
      );

      return { previousData };
    },

    onError: (err, _variables, context) => {
      queryClient.setQueryData(
        [queryKeyToInvalidate, companyId],
        context?.previousData
      );
      console.error('PATCH ERROR', err);
    },

    onSettled: (_, error) => {
      if (!error && queryKeyToInvalidate === 'products') return;
      return queryClient.invalidateQueries({
        queryKey: [queryKeyToInvalidate, companyId],
      });
    },
  });
}
