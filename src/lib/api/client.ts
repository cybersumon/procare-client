import { getAccessToken, clearAccessToken } from "@/lib/auth/token";

/** Environment-based API base URL। খালি হলে same-origin (Next rewrite) ধরে নেয়। */
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** HTTP status অনুযায়ী ব্যবহারকারী-বান্ধব বার্তা। */
export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.message) return error.message;
    switch (error.status) {
      case 401:
        return "Please sign in to continue.";
      case 403:
        return "You do not have permission to perform this action.";
      case 404:
        return "The requested resource was not found.";
      case 409:
        return "This action conflicts with the current state. Please refresh and try again.";
      case 422:
        return "Please check the submitted information.";
      case 429:
        return "Too many requests. Please wait a moment and try again.";
      case 500:
        return "Something went wrong on our side. Please try again.";
      default:
        return "Request failed. Please try again.";
    }
  }
  if (error instanceof Error && error.name === "AbortError") return "Request was cancelled.";
  return "Network error. Please check your connection and try again.";
}

export type QueryValue = string | number | boolean | null | undefined | Array<string | number>;

/** Query parameter serialize — undefined/null/empty বাদ দেয়, array repeat করে। */
export function buildQueryString(params?: Record<string, QueryValue>): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item));
    } else {
      search.append(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** true হলে Authorization header যোগ হবে (default true)। */
  auth?: boolean;
  query?: Record<string, QueryValue>;
}

async function parseBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  const text = await response.text();
  return text || null;
}

function extractMessage(body: unknown): string {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "";
}

async function executeRequest<T>(path: string, options: ApiRequestOptions, retryOn401: boolean): Promise<T> {
  const { body, auth = true, query, headers, ...init } = options;
  const url = `${API_BASE_URL}${path}${buildQueryString(query)}`;

  const requestHeaders = new Headers(headers);
  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = await getAccessToken();
    if (token) requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...init,
    headers: requestHeaders,
    credentials: "include",
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });

  // Expired/invalid JWT — একবার নতুন token নিয়ে retry করি।
  if (response.status === 401 && auth && retryOn401) {
    clearAccessToken();
    return executeRequest<T>(path, options, false);
  }

  const parsed = await parseBody(response);
  if (!response.ok) {
    throw new ApiError(response.status, extractMessage(parsed), parsed);
  }
  return parsed as T;
}

/** Centralized typed API request। */
export function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return executeRequest<T>(path, options, true);
}

/**
 * Raw image upload — backend image routes (avatar/doctor photo) raw binary body গ্রহণ করে।
 * Content-Type ফাইলের MIME type-ই থাকে; JSON header সেট করা হয় না।
 */
export async function apiUploadImage<T>(path: string, file: File): Promise<T> {
  const send = async (retryOn401: boolean): Promise<T> => {
    const headers = new Headers({ "Content-Type": file.type });
    const token = await getAccessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers,
      credentials: "include",
      body: file,
    });

    if (response.status === 401 && retryOn401) {
      clearAccessToken();
      return send(false);
    }

    const parsed = await parseBody(response);
    if (!response.ok) {
      throw new ApiError(response.status, extractMessage(parsed), parsed);
    }
    return parsed as T;
  };

  return send(true);
}

export const api = {
  get: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "POST", body }),
  patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PATCH", body }),
  put: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PUT", body }),
  delete: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "DELETE" }),
};
