import { useMutation } from "@tanstack/react-query";
import axios from "axios";

// 🌟 قمنا بإزالة الأنواع غير المستخدمة من تعريف الـ type
type UsePostParams = {
  url: string;
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean>;
};

// 🌟 نترك الأنواع هنا لأنها مستخدمة في الدالة و React Query
export function usePost<TData, TVariables>({
  url,
  headers,
  params,
}: UsePostParams) {
  return useMutation<TData, Error, TVariables>({
    mutationFn: async (data) => {
      const response = await axios.post<TData>(url, data, {
        headers,
        params,
      });
      return response.data;
    },
  });
}
// const createProduct = usePost<Product, CreateProductDto>({
//   url: "/products",
//   headers: { Authorization: `Bearer ${token}` },
// });

// createProduct.mutate({ name: "Test", price: 10 });
