import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../utils/supabaseClient';
import { useTenant } from '../../shared/contexts/TenantContext';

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
}

// --- Queries ---
export const useGetMaterials = () => {
  return useQuery<MaterialItem[]>({
    queryKey: ['materials'],
    queryFn: async () => {
      const { data, error } = await supabase.from('materials').select('*');
      if (error) throw new Error(error.message);
      return data || [];
    },
  });
};

export const useGetDyes = () => {
  return useQuery<DyeItem[]>({
    queryKey: ['dyes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('dyes').select('*');
      if (error) throw new Error(error.message);
      return data || [];
    },
  });
};

export const useGetProducts = () => {
  return useQuery<ProductItem[]>({
    queryKey: ['products'],
    queryFn: async () => {
      const { data, error } = await supabase.from('products').select('*');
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
    mutationFn: async ({ tableName, name, amount }: CreateStockItemDto) => {
      const itemData = {
        company_id: companyId,
        name,
        amount,
        unit: 'kg',
        ...(tableName === 'dyes' ? { color: null } : {}),
      };
      const { data, error } = await supabase
        .from(tableName)
        .insert(itemData)
        .select()
        .single();

      if (error) throw new Error(error.message);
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
    }: {
      tableName: string;
      id: string | number;
      newAmount: number;
    }) => {
      if (tableName === 'products') {
        const { error } = await supabase.rpc(
          'record_product_stock_adjustment',
          {
            p_company_id: companyId,
            p_product_id: String(id),
            p_new_stock: newAmount,
            p_notes: 'تعديل رصيد المنتج من المستودع',
          }
        );
        if (error) throw new Error(error.message);
        return null;
      }

      // ديناميكية الحقل: إذا كان الجدول للمنتجات نحدث الـ stock، وإلا نحدث الـ amount
      const updateData =
        tableName === 'products' ? { stock: newAmount } : { amount: newAmount };

      const { data, error } = await supabase
        .from(tableName)
        .update(updateData)
        .eq('id', id)
        .select();

      if (error) throw new Error(error.message);
      return data;
    },

    onMutate: async ({ id, newAmount }) => {
      await queryClient.cancelQueries({ queryKey: [queryKeyToInvalidate] });
      const previousData = queryClient.getQueryData([queryKeyToInvalidate]);

      // تحديث تفاؤلي ذكي يدعم الـ stock والـ amount بالـ Cache
      queryClient.setQueryData(
        [queryKeyToInvalidate],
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
      queryClient.setQueryData([queryKeyToInvalidate], context?.previousData);
      console.error('PATCH ERROR', err);
    },

    onSettled: () => {
      queryClient.refetchQueries({ queryKey: [queryKeyToInvalidate] });
    },
  });
}
