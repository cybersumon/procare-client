"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastContainer } from "react-toastify";

import { AuthProvider } from "@/lib/auth/session";

/** Root client providers — একটিমাত্র QueryClient ও একটিমাত্র ToastContainer। */
export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {children}
        <ToastContainer position="top-right" autoClose={4000} newestOnTop closeOnClick pauseOnHover />
      </AuthProvider>
    </QueryClientProvider>
  );
}
