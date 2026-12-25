import { describe, expect, it } from "vitest";

import {
  canReplyToTicket,
  sortRepliesByTime,
  SUPPORT_REPLY_MAX_LENGTH,
  validateSupportReply,
} from "@/lib/support";

describe("validateSupportReply", () => {
  it("rejects empty and whitespace-only replies", () => {
    expect(validateSupportReply("")).toBe("Reply message cannot be empty.");
    expect(validateSupportReply("   \n\t ")).toBe("Reply message cannot be empty.");
  });

  it("accepts a normal reply and trims before measuring", () => {
    expect(validateSupportReply("  Thanks for the update.  ")).toBeNull();
  });

  it("rejects replies longer than the backend limit", () => {
    expect(validateSupportReply("x".repeat(SUPPORT_REPLY_MAX_LENGTH))).toBeNull();
    expect(validateSupportReply("x".repeat(SUPPORT_REPLY_MAX_LENGTH + 1))).toBe(
      `Reply must be ${SUPPORT_REPLY_MAX_LENGTH} characters or fewer.`,
    );
  });
});

describe("canReplyToTicket", () => {
  it("blocks only closed tickets", () => {
    expect(canReplyToTicket("closed")).toBe(false);
    expect(canReplyToTicket("open")).toBe(true);
    expect(canReplyToTicket("in_progress")).toBe(true);
    expect(canReplyToTicket("resolved")).toBe(true);
  });
});

describe("sortRepliesByTime", () => {
  it("orders replies oldest first without mutating the input", () => {
    const replies = [
      { id: "b", createdAt: "2026-12-25T10:00:00.000Z" },
      { id: "a", createdAt: "2026-12-24T10:00:00.000Z" },
      { id: "c", createdAt: "2026-12-26T10:00:00.000Z" },
    ];
    const sorted = sortRepliesByTime(replies);
    expect(sorted.map((reply) => reply.id)).toEqual(["a", "b", "c"]);
    expect(replies.map((reply) => reply.id)).toEqual(["b", "a", "c"]);
  });
});
