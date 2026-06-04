import { useMutation } from "@tanstack/react-query";
import axios from "axios";

type UsePostParams<TData, TVariables> = {
  url: string;
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean>;
};

export function usePost<TData, TVariables>({
  url,
  headers,
  params,
}: UsePostParams<TData, TVariables>) {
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
