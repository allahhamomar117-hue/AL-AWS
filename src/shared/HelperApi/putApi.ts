import { useMutation } from "@tanstack/react-query";
import axios from "axios";

type UsePutParams<TData, TVariables> = {
  url: string;
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean>;
};

export function usePut<TData, TVariables>({
  url,
  headers,
  params,
}: UsePutParams<TData, TVariables>) {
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
