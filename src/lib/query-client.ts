import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: true,
      staleTime: 30 * 1000,
      gcTime: 30 * 60 * 1000, // Increased to 30 minutes
      refetchOnMount: true,
      refetchOnReconnect: true,
    },

    mutations: {
      retry: false,
      // Do not silently queue writes while the device is offline. They must
      // fail clearly and be resubmitted by the user after reconnection.
      networkMode: "always",
    },
  },
});
