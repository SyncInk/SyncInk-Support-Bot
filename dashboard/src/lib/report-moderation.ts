// Strikes + bans for the Support Desk.
//
// Explicit-content and abuse violations by non-staff users are recorded
// as strikes. STRIKE_LIMIT strikes auto-lock uploads and auto-close the
// case. Staff can also ban a Discord user outright: banned users cannot
// open new cases or send messages/uploads in existing ones.

import { query, queryOne } from "@/lib/db";
import { ensureReportsTables } from "@/lib/reports";
import { closeDiscordReportThread, sendSystemWebhookUpdate } from "@/lib/discord-desk";

export const STRIKE_LIMIT = 3;

export interface SupportBan {
  user_id: string;
  username: string | null;
  reason: string | null;
  banned_by: string;
  banned_by_name: string | null;
  created_at: string;
}

export async function getSupportBan(userId: string): Promise<SupportBan | null> {
  await ensureReportsTables();
  const ban = await queryOne<SupportBan>(
    "SELECT * FROM support_bans WHERE user_id = $1",
    [String(userId)]
  ).catch(() => null);
  return ban || null;
}

export const BANNED_MESSAGE =
  "You are permanently banned from SyncInk support due to abusive or explicit content. You cannot open cases or send messages here.";

async function systemNotice(reportId: number, text: string) {
  await query(
    `INSERT INTO report_chat_messages (
       report_id, sender_id, sender_name, sender_avatar, sender_role, message, is_staff_reply, message_type
     ) VALUES ($1, 'system', 'SyncInk System', NULL, 'ADMIN', $2, TRUE, 'SYSTEM')`,
    [reportId, text]
  ).catch(() => {});
}

/**
 * Record a strike. Returns the user's total strike count and whether
 * enforcement (upload lock + case close) was applied to this case.
 */
export async function recordStrike(input: {
  userId: string;
  reportId: number;
  reportCode?: string | null;
  discordThreadId?: string | null;
  code: string;
  detail?: string;
}): Promise<{ strikes: number; enforced: boolean }> {
  await ensureReportsTables();
  await query(
    `INSERT INTO support_strikes (user_id, report_id, code, detail) VALUES ($1, $2, $3, $4)`,
    [String(input.userId), input.reportId, input.code, input.detail || null]
  ).catch(() => {});

  const row = await queryOne<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM support_strikes WHERE user_id = $1",
    [String(input.userId)]
  ).catch(() => null);
  const strikes = parseInt(row?.count || "1", 10);

  if (strikes >= STRIKE_LIMIT) {
    // Enforce: lock uploads, close case, archive+lock Discord thread.
    await query(
      `UPDATE data_loss_reports
       SET attachments_allowed = FALSE, status = 'CLOSED',
           session_deadline_at = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND UPPER(status) NOT IN ('CLOSED', 'EXPIRED')`,
      [input.reportId]
    ).catch(() => {});
    await systemNotice(
      input.reportId,
      `This case was closed automatically after ${STRIKE_LIMIT} automod strikes for explicit or abusive content. Further violations will result in a permanent ban from SyncInk support.`
    );
    if (input.discordThreadId) {
      await sendSystemWebhookUpdate({
        threadId: String(input.discordThreadId),
        title: "Case Closed by Automod",
        description: `Case **#${input.reportCode || input.reportId}** closed automatically after ${STRIKE_LIMIT} explicit/abuse strikes. This thread is archived and locked.`,
        color: 0xef4444,
      }).catch(() => {});
      await closeDiscordReportThread(
        String(input.discordThreadId),
        `SyncInk case #${input.reportCode || input.reportId} auto-closed after ${STRIKE_LIMIT} strikes`
      ).catch(() => {});
    }
    return { strikes, enforced: true };
  }

  await systemNotice(
    input.reportId,
    `Automod strike ${strikes} of ${STRIKE_LIMIT} recorded for explicit or abusive content. At ${STRIKE_LIMIT} strikes this case closes automatically and uploads are locked.`
  );
  return { strikes, enforced: false };
}

export async function banSupportUser(input: {
  userId: string;
  username?: string | null;
  reason?: string | null;
  bannedBy: string;
  bannedByName?: string | null;
}): Promise<void> {
  await ensureReportsTables();
  await query(
    `INSERT INTO support_bans (user_id, username, reason, banned_by, banned_by_name)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) DO UPDATE
       SET username = EXCLUDED.username, reason = EXCLUDED.reason,
           banned_by = EXCLUDED.banned_by, banned_by_name = EXCLUDED.banned_by_name,
           created_at = CURRENT_TIMESTAMP`,
    [
      String(input.userId),
      input.username || null,
      input.reason || null,
      String(input.bannedBy),
      input.bannedByName || null,
    ]
  );
  // Lock uploads on all their open cases immediately.
  await query(
    `UPDATE data_loss_reports SET attachments_allowed = FALSE, updated_at = CURRENT_TIMESTAMP
     WHERE user_id = $1 AND UPPER(status) IN ('OPEN', 'IN_PROGRESS')`,
    [String(input.userId)]
  ).catch(() => {});
}

export async function unbanSupportUser(userId: string): Promise<void> {
  await ensureReportsTables();
  await query("DELETE FROM support_bans WHERE user_id = $1", [String(userId)]);
}
