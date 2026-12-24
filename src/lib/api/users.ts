import { api } from "@/lib/api/client";
import type { ApiSuccess } from "@/lib/api/types";

/** GET /api/users/me/profile — backend serializeUserProfile shape। */
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  bio: string | null;
  phone: string | null;
  avatarUrl: string | null;
}

export const usersApi = {
  profile: () => api.get<ApiSuccess<UserProfile>>("/api/users/me/profile"),
};
