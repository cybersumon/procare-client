"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";

import { API_BASE_URL } from "@/lib/api/client";

/**
 * Better Auth client — backend-এর /api/auth basePath ও additional user fields অনুযায়ী।
 * Session httpOnly cookie-তে থাকে; JWT আলাদাভাবে /api/auth/token থেকে আনা হয়।
 */
export const authClient = createAuthClient({
  baseURL: API_BASE_URL || undefined,
  basePath: "/api/auth",
  plugins: [
    jwtClient(),
    inferAdditionalFields({
      user: {
        role: { type: "string", required: false, defaultValue: "user", input: false },
        accountStatus: { type: "string", required: false, defaultValue: "active", input: false },
        tokenVersion: { type: "number", required: false, defaultValue: 0, input: false },
      },
    }),
  ],
});

export type AuthSession = typeof authClient.$Infer.Session;
