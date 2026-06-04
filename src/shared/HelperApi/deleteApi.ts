import { useMutation } from "@tanstack/react-query";
import axios from "axios";

// 🌟 قمنا بإزالة <TData> غير المستخدمة من هنا
type UseDeleteParams = {
  url: string;
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean>;
};

// 🌟 قمنا بإزالة <TData> من تعريف الدالة
export function useDelete<TData>({
  url,
  headers,
  params,
}: UseDeleteParams) {
  return useMutation<TData>({
    mutationFn: async () => {
      const response = await axios.delete<TData>(url, {
        headers,
        params,
      });
      return response.data;
    },
  });
}


// const deleteProduct = useDelete<void>({
//   url: `/products/${id}`,
// });

// deleteProduct.mutate();
