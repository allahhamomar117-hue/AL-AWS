import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient();
export const demoQueryClient = new QueryClient();

export const getActiveQueryClient = (): QueryClient =>
  typeof window !== 'undefined' &&
  /^\/demo(?:\/|$)/.test(window.location.pathname)
    ? demoQueryClient
    : queryClient;
