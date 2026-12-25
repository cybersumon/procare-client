/** Support ticket reply validation — backend supportTicketReplySchema-এর সমতুল্য। */
export const SUPPORT_REPLY_MAX_LENGTH = 2000;

export function validateSupportReply(message: string): string | null {
  const trimmed = message.trim();
  if (!trimmed) return "Reply message cannot be empty.";
  if (trimmed.length > SUPPORT_REPLY_MAX_LENGTH) {
    return `Reply must be ${SUPPORT_REPLY_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

/** Closed ticket-এ reply নিষিদ্ধ (backend-ও 409 দেয়)। */
export function canReplyToTicket(status: string): boolean {
  return status !== "closed";
}

/** Conversation-এ reply গুলো সময় অনুসারে সাজানো (পুরোনো আগে)। */
export function sortRepliesByTime<T extends { createdAt: string }>(replies: T[]): T[] {
  return [...replies].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}
