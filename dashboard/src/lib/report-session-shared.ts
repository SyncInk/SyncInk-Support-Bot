// Shared (client + server) rules for Support Desk chat sessions.
//
// Expiry rule: a chat session is "awaiting the user" once support staff
// have replied and the case owner has not responded since. The owner then
// has 24 hours to respond; if they do not, the session expires
// automatically (case marked EXPIRED, chat locked, Discord thread
// archived + locked). A user reply clears the clock until staff reply
// again. Staff reopening a closed/expired case starts a fresh 24h window.

export const SESSION_RESPONSE_WINDOW_MS = 24 * 60 * 60 * 1000;

export type ReportStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "CLOSED"
  | "EXPIRED";

export function isChatLockedStatus(status: string | null | undefined): boolean {
  const s = String(status || "").toUpperCase();
  return s === "CLOSED" || s === "EXPIRED";
}

export function isExpirableStatus(status: string | null | undefined): boolean {
  const s = String(status || "").toUpperCase();
  return s === "OPEN" || s === "IN_PROGRESS";
}

/**
 * Deadline derived from message timestamps (legacy cases without a stored
 * deadline). Returns null when the session is not awaiting the user.
 */
export function computeSessionDeadline(input: {
  lastStaffMessageAt?: string | Date | null;
  lastUserMessageAt?: string | Date | null;
}): Date | null {
  const staff = input.lastStaffMessageAt
    ? new Date(input.lastStaffMessageAt).getTime()
    : NaN;
  if (!Number.isFinite(staff)) return null;
  const user = input.lastUserMessageAt
    ? new Date(input.lastUserMessageAt).getTime()
    : NaN;
  if (Number.isFinite(user) && user >= staff) return null;
  return new Date(staff + SESSION_RESPONSE_WINDOW_MS);
}

export function formatCountdown(deadline: string | Date, now = Date.now()): string {
  const ms = new Date(deadline).getTime() - now;
  if (ms <= 0) return "expired";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatRelativeTime(value: string | Date, now = Date.now()): string {
  const then = new Date(value).getTime();
  if (!Number.isFinite(then)) return "";
  const diffMs = now - then;
  const abs = Math.abs(diffMs);
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (abs < minute) return "just now";
  if (abs < hour) {
    const m = Math.floor(abs / minute);
    return diffMs >= 0 ? `${m}m ago` : `in ${m}m`;
  }
  if (abs < day) {
    const h = Math.floor(abs / hour);
    return diffMs >= 0 ? `${h}h ago` : `in ${h}h`;
  }
  if (abs < 7 * day) {
    const d = Math.floor(abs / day);
    return diffMs >= 0 ? `${d}d ago` : `in ${d}d`;
  }
  return new Date(then).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatAbsoluteTime(value: string | Date): string {
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export interface CollapsedMessage<T> {
  message: T;
  repeatCount: number;
}

/**
 * Collapse consecutive identical system notices (e.g. repeated
 * "granted permission to upload" pills) into one entry with a count.
 * Input must already be in chronological order.
 */
export function collapseSystemNotices<
  T extends { message_type?: string | null; message: string }
>(messages: T[]): CollapsedMessage<T>[] {
  const out: CollapsedMessage<T>[] = [];
  for (const msg of messages) {
    const prev = out[out.length - 1];
    if (
      prev &&
      msg.message_type === "SYSTEM" &&
      prev.message.message_type === "SYSTEM" &&
      prev.message.message === msg.message
    ) {
      prev.repeatCount += 1;
      // Keep the most recent timestamp for the collapsed notice.
      prev.message = msg;
    } else {
      out.push({ message: msg, repeatCount: 1 });
    }
  }
  return out;
}

export function sortChatMessages<T extends { id: number; created_at: string }>(
  messages: T[]
): T[] {
  return [...messages].sort((a, b) => {
    const byTime =
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    return byTime !== 0 ? byTime : a.id - b.id;
  });
}
