import { useQuery, type QueryKey } from "@tanstack/react-query";
import axios from "axios";

// 🌟 قمنا بإزالة <T> من هنا لأنها غير مستخدمة في تعريف هذا النوع
type GetAuthHeadersParams = {
  queryKey: QueryKey;
  url: string;
  headers?: Record<string, string>;
  enabled?: boolean;
  params?: Record<string, string | number | boolean>;
};

// 🌟 نترك <T> هنا فقط لأنها مستخدمة في `useQuery<T>` و `axios.get<T>`
export function useGet<T>({
  queryKey,
  url,
  headers,
  enabled,
  params,
}: GetAuthHeadersParams) {

  const mergedHeaders = {
    ...headers,
    "X-IS-WEBSITE": "true",
  };

  return useQuery<T>({
    queryKey,
    enabled: enabled,
    queryFn: async () => {
      const response = await axios.get<T>(url, {
        headers: mergedHeaders,
        params,
      });

      return response.data;
    },
    refetchOnWindowFocus(query) {
      return query.state.data === undefined;
    },
  });
}