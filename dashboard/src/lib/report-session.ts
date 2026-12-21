import { query, queryOne } from "@/lib/db";
import { redactSensitive } from "@/lib/security";
import { ensureReportsTables } from "@/lib/reports";
import {
  closeDiscordReportThread,
  sendSystemWebhookUpdate,
} from "@/lib/discord-desk";
import {
  SESSION_RESPONSE_WINDOW_MS,
  computeSessionDeadline,
  isExpirableStatus,
} from "@/lib/report-session-shared";

export interface ReportSessionInfo {
  status: string;
  awaiting_user: boolean;
  deadline_at: string | null;
  expired_at: string | null;
  discord_close_pending: boolean;
}

const DISCORD_CLOSE_RETRY_MS = 5 * 60 * 1000;

async function loadSessionRow(reportId: number) {
  return queryOne(
    `SELECT r.*,
       (SELECT MAX(m.created_at) FROM report_chat_messages m
         WHERE m.report_id = r.id AND m.message_type = 'CHAT' AND m.deleted_at IS NULL
           AND m.is_staff_reply = TRUE
           AND m.sender_id <> r.user_id) AS last_staff_message_at,
       (SELECT MAX(m.created_at) FROM report_chat_messages m
         WHERE m.report_id = r.id AND m.message_type = 'CHAT' AND m.deleted_at IS NULL
           AND m.sender_id = r.user_id) AS last_user_message_at
     FROM data_loss_reports r WHERE r.id = $1`,
    [reportId]
  );
}

export function sessionInfoFromRow(row: any): ReportSessionInfo {
  const status = String(row?.status || "OPEN").toUpperCase();
  let deadline: Date | null = row?.session_deadline_at
    ? new Date(row.session_deadline_at)
    : null;
  if (!deadline || !Number.isFinite(deadline.getTime())) {
    deadline = computeSessionDeadline({
      lastStaffMessageAt: row?.last_staff_message_at,
      lastUserMessageAt: row?.last_user_message_at,
    });
  }
  const awaiting =
    isExpirableStatus(status) && deadline !== null;
  return {
    status,
    awaiting_user: awaiting,
    deadline_at: awaiting && deadline ? deadline.toISOString() : null,
    expired_at: row?.session_expired_at
      ? new Date(row.session_expired_at).toISOString()
      : null,
    discord_close_pending: Boolean(row?.discord_close_pending),
  };
}

async function attemptDiscordClose(row: any, notify = true): Promise<boolean> {
  if (!row.discord_thread_id) return true;
  if (notify) await sendSystemWebhookUpdate({
    threadId: String(row.discord_thread_id),
    title: "Session Expired",
    description: `Case **#${row.report_code}** expired automatically because no reply was received within 24 hours. This thread is now archived and locked. Support staff can reopen the case from the dashboard if needed.`,
    color: 0xf59e0b,
  }).catch(() => {});

  const result = await closeDiscordReportThread(
    String(row.discord_thread_id),
    `SyncInk case #${row.report_code} expired after 24h without user response`
  );
  await query(
    `UPDATE data_loss_reports
     SET discord_close_pending = $1, discord_close_attempted_at = CURRENT_TIMESTAMP
     WHERE id = $2`,
    [!result.ok, row.id]
  ).catch(() => {});
  if (!result.ok) {
    console.warn(
      "Expired session Discord thread close failed:",
      redactSensitive(result.error || "")
    );
  }
  return result.ok;
}

/**
 * Lazy, airtight expiry enforcement. Called on every report read/write.
 * There is no cron/scheduler in this codebase, so expiry is applied the
 * first time anyone touches the case after the deadline — and crucially
 * before any message/upload is accepted, so an expired session can never
 * accept new content. The status transition is atomic (single UPDATE with
 * status guard) so concurrent requests expire a case exactly once.
 *
 * Returns the fresh report row (with session fields) or null if not found.
 */
export async function enforceReportSessionExpiry(
  reportId: number
): Promise<any | null> {
  await ensureReportsTables();
  const row = await loadSessionRow(reportId);
  if (!row) return null;

  const status = String(row.status || "OPEN").toUpperCase();

  // Retry a previously failed Discord close for an expired case (throttled).
  if (status === "EXPIRED" && row.discord_close_pending) {
    const lastAttempt = row.discord_close_attempted_at
      ? new Date(row.discord_close_attempted_at).getTime()
      : 0;
    if (Date.now() - lastAttempt >= DISCORD_CLOSE_RETRY_MS) {
      await attemptDiscordClose(row, false);
      return loadSessionRow(reportId);
    }
    return row;
  }

  if (!isExpirableStatus(status)) return row;

  const info = sessionInfoFromRow(row);
  if (!info.deadline_at) return row;
  if (Date.now() < new Date(info.deadline_at).getTime()) return row;

  // Deadline reached: claim the transition atomically. Marking EXPIRED in
  // the database first guarantees the chat locks immediately even if the
  // Discord API is unreachable; the thread close is then attempted and
  // retried lazily if it fails (discord_close_pending).
  const claimed = await queryOne(
    `UPDATE data_loss_reports
     SET status = 'EXPIRED',
         session_expired_at = CURRENT_TIMESTAMP,
         session_deadline_at = NULL,
         discord_close_pending = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2 AND UPPER(status) IN ('OPEN', 'IN_PROGRESS')
     RETURNING *`,
    [Boolean(row.discord_thread_id), reportId]
  );
  if (!claimed) {
    // Another request already transitioned it; return fresh state.
    return loadSessionRow(reportId);
  }

  await query(
    `INSERT INTO report_chat_messages (
      report_id, sender_id, sender_name, sender_avatar, sender_role, message, is_staff_reply, message_type
    ) VALUES ($1, 'system', 'SyncInk System', NULL, 'ADMIN', $2, TRUE, 'SYSTEM')`,
    [
      reportId,
      "This chat session expired automatically because no reply was received within 24 hours. Support staff can reopen the case if you still need help.",
    ]
  ).catch(() => {});

  await attemptDiscordClose(claimed);
  return loadSessionRow(reportId);
}

/**
 * Expire every due case (bounded). Called from the reports list endpoint so
 * staff/user lists reflect expiry even for cases nobody has opened.
 */
export async function enforceDueReportExpiries(limit = 50): Promise<void> {
  await ensureReportsTables();
  const candidates = await query(
    `SELECT r.id
     FROM data_loss_reports r
     WHERE UPPER(r.status) IN ('OPEN', 'IN_PROGRESS')
       AND (
         (r.session_deadline_at IS NOT NULL AND r.session_deadline_at <= CURRENT_TIMESTAMP)
         OR (
           r.session_deadline_at IS NULL
           AND EXISTS (
             SELECT 1 FROM report_chat_messages m
             WHERE m.report_id = r.id AND m.message_type = 'CHAT' AND m.deleted_at IS NULL
               AND m.is_staff_reply = TRUE AND m.sender_id <> r.user_id
               AND m.created_at <= CURRENT_TIMESTAMP - INTERVAL '24 hours'
               AND NOT EXISTS (
                 SELECT 1 FROM report_chat_messages u
                 WHERE u.report_id = r.id AND u.message_type = 'CHAT' AND u.deleted_at IS NULL
                   AND u.sender_id = r.user_id AND u.created_at >= m.created_at
               )
           )
         )
       )
     ORDER BY r.id ASC
     LIMIT $1`,
    [limit]
  ).catch(() => []);

  for (const candidate of candidates || []) {
    await enforceReportSessionExpiry(Number(candidate.id)).catch((err: any) =>
      console.warn(
        "Report expiry enforcement warning:",
        redactSensitive(err?.message || "")
      )
    );
  }
}

export function freshSessionDeadline(): Date {
  return new Date(Date.now() + SESSION_RESPONSE_WINDOW_MS);
}
