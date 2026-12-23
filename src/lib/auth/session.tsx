"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { authClient } from "@/lib/auth/client";
import { clearAccessToken } from "@/lib/auth/token";
import type { UserRole } from "@/lib/api/types";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountStatus: string;
  emailVerified?: boolean;
  image?: string | null;
}

interface AuthContextValue {
  user: SessionUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const SESSION_QUERY_KEY = ["auth-session"] as const;

const ALLOWED_ROLES: readonly UserRole[] = ["user", "doctor", "operator", "admin"];

export interface RawSessionUser {
  id: string;
  name: string;
  email: string;
  role?: unknown;
  accountStatus?: unknown;
  emailVerified?: unknown;
  image?: string | null;
}

/**
 * Backend auth contract (src/middleware/auth.middleware.ts ও src/lib/auth.ts):
 * - accountStatus অনুপস্থিত হলে "active" ধরা হয়; অন্য যেকোনো মান (suspended/invalid) প্রত্যাখ্যাত।
 * - emailVerified অবশ্যই true হতে হবে (unverified account session পায় না)।
 * - role অবশ্যই user/doctor/operator/admin-এর একটি হতে হবে।
 * কোনো শর্ত ব্যর্থ হলে null — fail-closed, যাতে UI কখনো অননুমোদিত access না দেখায়।
 */
export function normalizeSessionUser(raw: RawSessionUser | null | undefined): SessionUser | null {
  if (!raw) return null;

  const accountStatus =
    raw.accountStatus === undefined || raw.accountStatus === null
      ? "active"
      : typeof raw.accountStatus === "string"
        ? raw.accountStatus
        : "";
  if (accountStatus !== "active") return null;

  if (raw.emailVerified !== true) return null;

  if (typeof raw.role !== "string" || !ALLOWED_ROLES.includes(raw.role as UserRole)) return null;

  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: raw.role as UserRole,
    accountStatus,
    emailVerified: true,
    image: raw.image ?? null,
  };
}

async function fetchSessionUser(): Promise<SessionUser | null> {
  try {
    const result = await authClient.getSession();
    return normalizeSessionUser(result?.data?.user);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  // TanStack Query session lifecycle সামলায় — stale async response ও effect setState এড়ায়।
  const sessionQuery = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSessionUser,
    staleTime: 60_000,
    retry: false,
  });

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      await authClient.signOut();
    } finally {
      clearAccessToken();
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
      router.push("/login");
      router.refresh();
    }
  }, [queryClient, router]);

  const user = sessionQuery.data ?? null;
  const isLoading = sessionQuery.isPending;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      refresh,
      logout,
    }),
    [user, isLoading, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
