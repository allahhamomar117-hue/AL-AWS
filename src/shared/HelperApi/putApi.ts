import { useMutation } from "@tanstack/react-query";
import axios from "axios";

// 🌟 إزالة الأنواع غير المستخدمة من هنا
type UsePutParams = {
  url: string;
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean>;
};

// 🌟 نترك الأنواع هنا لأنها مستخدمة داخل الدالة
export function usePut<TData, TVariables>({
  url,
  headers,
  params,
}: UsePutParams) {
  return useMutation<TData, Error, TVariables>({
    mutationFn: async (data) => {
      const response = await axios.put<TData>(url, data, {
        headers,
        params,
      });
      return response.data;
    },
  });
}

// const updateProduct = usePut<Product, UpdateProductDto>({
//   url: `/products/${id}`,
// });



// const updateProduct = usePut<Product, UpdateProductDto>({
//   url: `/products/${id}`,
// });
