import { describe, expect, it, vi, beforeEach } from "vitest";

import { ApiError, buildQueryString, getApiErrorMessage } from "@/lib/api/client";

describe("buildQueryString", () => {
  it("serializes defined values and skips empty ones", () => {
    expect(buildQueryString({ page: 2, search: "clinic", empty: "", missing: undefined })).toBe(
      "?page=2&search=clinic",
    );
  });

  it("repeats array values", () => {
    expect(buildQueryString({ tag: ["a", "b"] })).toBe("?tag=a&tag=b");
  });

  it("returns empty string when no params", () => {
    expect(buildQueryString()).toBe("");
  });
});

describe("getApiErrorMessage", () => {
  it("returns backend message when present", () => {
    expect(getApiErrorMessage(new ApiError(409, "Slot already booked"))).toBe("Slot already booked");
  });

  it("maps status codes to friendly messages", () => {
    expect(getApiErrorMessage(new ApiError(401, ""))).toContain("sign in");
    expect(getApiErrorMessage(new ApiError(403, ""))).toContain("permission");
    expect(getApiErrorMessage(new ApiError(404, ""))).toContain("not found");
    expect(getApiErrorMessage(new ApiError(409, ""))).toContain("conflicts");
    expect(getApiErrorMessage(new ApiError(429, ""))).toContain("Too many");
    expect(getApiErrorMessage(new ApiError(500, ""))).toContain("Something went wrong");
  });

  it("handles unknown errors", () => {
    expect(getApiErrorMessage(new Error("boom"))).toContain("Network error");
  });
});

describe("apiRequest", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("throws ApiError with status and message on failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ success: false, message: "Forbidden" }), {
          status: 403,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    const { apiRequest } = await import("@/lib/api/client");
    await expect(apiRequest("/api/test", { auth: false })).rejects.toMatchObject({
      status: 403,
      message: "Forbidden",
    });
  });

  it("returns parsed JSON on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ success: true, data: { id: "1" } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    const { apiRequest } = await import("@/lib/api/client");
    const result = await apiRequest<{ success: boolean; data: { id: string } }>("/api/test", {
      auth: false,
    });
    expect(result.data.id).toBe("1");
  });
});
