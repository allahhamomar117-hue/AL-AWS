import { useMutation } from "@tanstack/react-query";
import axios from "axios";

type UseDeleteParams<TData> = {
  url: string;
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean>;
};

export function useDelete<TData>({
  url,
  headers,
  params,
}: UseDeleteParams<TData>) {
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
