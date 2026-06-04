import { useQuery, type QueryKey } from "@tanstack/react-query";
import axios from "axios";

type GetAuthHeadersParams<T> = {
  queryKey: QueryKey;
  url: string;
  headers?: Record<string, string>;
  enabled?: boolean;
  params?: Record<string, string | number | boolean>;
};

export function useGet<T>({
  queryKey,
  url,
  headers,
  enabled,
  params,
}: GetAuthHeadersParams<T>) {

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
