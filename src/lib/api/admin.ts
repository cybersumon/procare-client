import { api } from "@/lib/api/client";
import type { ApiPaginated, ApiSuccess, UserRole } from "@/lib/api/types";

/** GET /api/admin/users item — backend publicFields projection (কোনো secret নেই)। */
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountStatus?: "active" | "suspended";
  emailVerified?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminUserQuery {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole;
  status?: "active" | "suspended";
}

/** GET /api/admin/analytics — server aggregate (fabricated নয়)। */
export interface AdminAnalytics {
  revenue: number;
  currency: string;
  paidAppointmentCount: number;
  totalUsers: number;
  activeAppointments: number;
  topSpecialties: Array<{ specialty: string; appointmentCount: number }>;
}

/** GET /api/admin/departments item। */
export interface AdminDepartment {
  id: string;
  specialty: string;
  conditionKeywords: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDepartmentQuery {
  page?: number;
  limit?: number;
  active?: "true" | "false";
}

/** GET /api/admin/appointments item — clinical field নেই (backend allowlist)। */
export interface AdminAppointment {
  id: string;
  bookingReference: string;
  patientId: string;
  doctorId: string;
  doctorUserId: string;
  slotId: string;
  facilityId?: string | null;
  localDate: string;
  start: string;
  end: string;
  startAt: string;
  endAt: string;
  doctorName: string;
  clinic: string;
  fee: number;
  mode: "online" | "in_person";
  status: "pending" | "confirmed" | "in_progress" | "completed" | "cancelled";
  attendance?: string | null;
  holdExpiresAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
}

/** GET /api/admin/transactions item — gateway verification metadata। */
export interface AdminTransaction {
  id: string;
  appointmentId?: string;
  patientId?: string;
  doctorId?: string;
  facilityId?: string;
  bookingReference?: string;
  tranId?: string;
  amount?: number;
  currency?: string;
  paymentStatus?: string;
  gatewayStatus?: string;
  reconciliationRequired?: boolean;
  reconciliationNote?: string | null;
  validatedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export const adminUsersApi = {
  list: (query: AdminUserQuery = {}) =>
    api.get<ApiPaginated<AdminUser>>("/api/admin/users", { query: { ...query } }),
  get: (id: string) => api.get<ApiSuccess<AdminUser>>(`/api/admin/users/${id}`),
  setStatus: (id: string, status: "active" | "suspended") =>
    api.patch<{ success: true; status: string }>(`/api/admin/users/${id}/status`, { status }),
};

export const adminAnalyticsApi = {
  get: () => api.get<ApiSuccess<AdminAnalytics>>("/api/admin/analytics"),
};

export const adminDepartmentsApi = {
  list: (query: AdminDepartmentQuery = {}) =>
    api.get<ApiPaginated<AdminDepartment>>("/api/admin/departments", { query: { ...query } }),
  create: (body: { specialty: string; conditionKeywords?: string[]; active?: boolean }) =>
    api.post<ApiSuccess<AdminDepartment>>("/api/admin/departments", body),
  update: (
    id: string,
    body: { specialty?: string; conditionKeywords?: string[]; active?: boolean },
  ) => api.patch<ApiSuccess<AdminDepartment>>(`/api/admin/departments/${id}`, body),
};

export const adminAppointmentsApi = {
  list: (query: { page?: number; limit?: number; status?: string } = {}) =>
    api.get<ApiPaginated<AdminAppointment>>("/api/admin/appointments", { query: { ...query } }),
  get: (id: string) =>
    api.get<ApiSuccess<AdminAppointment>>(`/api/admin/appointments/${encodeURIComponent(id)}`),
};

/** Support ticket reply — persisted conversation message। */
export interface SupportTicketReply {
  id: string;
  authorRole: "patient" | "admin";
  authorName: string;
  message: string;
  createdAt: string;
}

/** GET /api/admin/tickets item — backend serializeAdminSupportTicket shape। */
export interface AdminSupportTicket {
  id: string;
  ticketReference: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  patientId?: string | null;
  replies?: SupportTicketReply[];
  createdAt: string;
  updatedAt: string;
}

export const adminTransactionsApi = {
  list: (query: { page?: number; limit?: number; status?: string } = {}) =>
    api.get<ApiPaginated<AdminTransaction>>("/api/admin/transactions", { query: { ...query } }),
  get: (id: string) =>
    api.get<ApiSuccess<AdminTransaction>>(`/api/admin/transactions/${encodeURIComponent(id)}`),
};

export const adminSupportTicketsApi = {
  list: (query: { page?: number; limit?: number; status?: string } = {}) =>
    api.get<ApiPaginated<AdminSupportTicket>>("/api/admin/tickets", { query: { ...query } }),
  get: (id: string) =>
    api.get<ApiSuccess<AdminSupportTicket>>(`/api/admin/tickets/${encodeURIComponent(id)}`),
  updateStatus: (id: string, status: AdminSupportTicket["status"]) =>
    api.patch<ApiSuccess<AdminSupportTicket>>(`/api/admin/tickets/${encodeURIComponent(id)}`, {
      status,
    }),
  reply: (id: string, message: string) =>
    api.post<ApiSuccess<AdminSupportTicket>>(
      `/api/admin/tickets/${encodeURIComponent(id)}/replies`,
      { message },
    ),
};

/** POST /api/admin/operators — admin-only operator account creation। */
export interface CreateOperatorInput {
  name: string;
  email: string;
  password: string;
}

export interface CreatedOperator {
  id: string;
  name: string;
  email: string;
  role: "operator";
}

export const adminOperatorsApi = {
  create: (body: CreateOperatorInput) =>
    api.post<ApiSuccess<CreatedOperator>>("/api/admin/operators", body),
};

/** GET /api/admin/homepage — backend serializeHomepageConfig shape। */
export interface AdminHomepageConfig {
  heroDoctorIds: string[];
  featuredSpecialistIds: string[];
  featuredFacilityIds: string[];
  updatedBy: string | null;
  updatedAt: string;
}

export interface AdminHomepageConfigPatch {
  heroDoctorIds?: string[];
  featuredSpecialistIds?: string[];
  featuredFacilityIds?: string[];
}

export const adminHomepageApi = {
  get: () => api.get<ApiSuccess<AdminHomepageConfig>>("/api/admin/homepage"),
  update: (body: AdminHomepageConfigPatch) =>
    api.patch<ApiSuccess<AdminHomepageConfig>>("/api/admin/homepage", body),
};

/** GET /api/health — backend health response (শুধু service ও status)। */
export interface HealthResponse {
  success: boolean;
  service: string;
  status: string;
}

export const healthApi = {
  get: () => api.get<HealthResponse>("/api/health", { auth: false }),
};
