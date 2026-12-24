import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTenant } from '../contexts/tenantState';
import { supabase } from '../../utils/supabaseClient'; // تأكد من مسار الـ Supabase

// جلب الإعدادات
export const useGetSettings = () => {
  const { companyId } = useTenant();
  return useQuery({
    queryKey: ['settings', companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('*')
        .eq('id', 1)
        .eq('company_id', companyId)
        .single();

      if (error && error.code !== 'PGRST116') throw new Error(error.message);
      return data || null;
    },
  });
};

// تحديث الإعدادات (مع رفع الصور)
export const useUpdateSettings = () => {
  const { companyId } = useTenant();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      logoFile,
      defaultImageFile,
    }: {
      logoFile: File | null;
      defaultImageFile: File | null;
    }) => {
      let logoUrl = undefined;
      let defaultImageUrl = undefined;

      // دالة مساعدة لرفع الملفات إلى مجلد app-assets
      const uploadFile = async (file: File) => {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;

        const { error } = await supabase.storage
          .from('app-assets')
          .upload(fileName, file);
        if (error) throw new Error(`فشل الرفع: ${error.message}`);

        const { data } = supabase.storage
          .from('app-assets')
          .getPublicUrl(fileName);
        return data.publicUrl;
      };

      // رفع اللوغو إذا تم تحديده
      if (logoFile) logoUrl = await uploadFile(logoFile);

      // رفع الصورة الافتراضية إذا تم تحديدها
      if (defaultImageFile)
        defaultImageUrl = await uploadFile(defaultImageFile);

      // تجهيز البيانات التي سيتم تحديثها
      const updateData: Record<string, string> = {};
      if (logoUrl) updateData.logo_url = logoUrl;
      if (defaultImageUrl) updateData.default_product_image = defaultImageUrl;

      // إذا لم يتم رفع أي صور، لا تفعل شيئاً
      if (Object.keys(updateData).length === 0) return null;

      const { data, error } = await supabase
        .from('app_settings')
        .update(updateData)
        .eq('id', 1)
        .eq('company_id', companyId)
        .select();

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings', companyId] });
    },
  });
};
