import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { validateCsrfOrigin, redactSensitive, sanitizeInputText } from "@/lib/security";
import { ensureReportsTables, isStaffOrAdmin } from "@/lib/reports";
import { enforceReportSessionExpiry } from "@/lib/report-session";
import {
  banSupportUser,
  unbanSupportUser,
  getSupportBan,
  recordStrike,
} from "@/lib/report-moderation";
import { deleteDiscordThreadMessage } from "@/lib/discord-desk";

export const dynamic = "force-dynamic";

// Staff moderation actions for a case: ban/unban the case owner, and
// approve/reject attachments held by the explicit-content filter.
// Works on closed cases too, so a user can be banned after their case
// was closed (e.g. case #REC-37395).
export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  if (!validateCsrfOrigin(request)) {
    return NextResponse.json({ error: "CSRF verification failed" }, { status: 403 });
  }
  try {
    const user = await getCurrentUser();
    if (!user || !isStaffOrAdmin(user)) {
      return NextResponse.json(
        { error: "Access Denied: Only support staff can moderate users." },
        { status: 403 }
      );
    }
    const reportId = parseInt(params.id, 10);
    if (isNaN(reportId)) {
      return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
    }
    await ensureReportsTables();
    const report = await enforceReportSessionExpiry(reportId);
    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");
    const staffName = user.global_name || user.username || "SyncInk Staff";

    if (action === "ban") {
      if (String(report.user_id) === String(user.id)) {
        return NextResponse.json({ error: "You cannot ban yourself." }, { status: 400 });
      }
      const reason = sanitizeInputText(String(body.reason || "Abusive or explicit content in support chat"), 500);
      await banSupportUser({
        userId: String(report.user_id),
        username: report.username,
        reason,
        bannedBy: String(user.id),
        bannedByName: staffName,
      });
      await query(
        `INSERT INTO report_chat_messages (
           report_id, sender_id, sender_name, sender_avatar, sender_role, message, is_staff_reply, message_type
         ) VALUES ($1, 'system', 'SyncInk System', NULL, 'ADMIN', $2, TRUE, 'SYSTEM')`,
        [reportId, `This user was permanently banned from SyncInk support by ${staffName}. Reason: ${reason}`]
      ).catch(() => {});
      return NextResponse.json({ success: true, banned: true });
    }

    if (action === "unban") {
      await unbanSupportUser(String(report.user_id));
      return NextResponse.json({ success: true, banned: false });
    }

    if (action === "approve_attachment" || action === "reject_attachment") {
      const messageId = parseInt(String(body.message_id || ""), 10);
      if (isNaN(messageId)) {
        return NextResponse.json({ error: "Invalid message ID" }, { status: 400 });
      }
      const msg = await queryOne(
        `SELECT * FROM report_chat_messages WHERE id = $1 AND report_id = $2 AND deleted_at IS NULL`,
        [messageId, reportId]
      ).catch(() => null);
      if (!msg || !msg.attachment_url) {
        return NextResponse.json({ error: "Attachment message not found." }, { status: 404 });
      }
      if (action === "approve_attachment") {
        await query(
          "UPDATE report_chat_messages SET attachment_status = 'APPROVED', attachment_hold_reason = NULL WHERE id = $1",
          [messageId]
        );
        return NextResponse.json({ success: true, attachment_status: "APPROVED" });
      }
      // Reject: mask everywhere, delete Discord copy, strike the sender
      // (unless staff sent it).
      await query(
        "UPDATE report_chat_messages SET attachment_status = 'REJECTED' WHERE id = $1",
        [messageId]
      );
      if (report.discord_thread_id && msg.discord_message_id) {
        await deleteDiscordThreadMessage(
          String(report.discord_thread_id),
          String(msg.discord_message_id)
        ).catch(() => {});
      }
      let strikeInfo = null;
      if (!msg.is_staff_reply) {
        strikeInfo = await recordStrike({
          userId: String(msg.sender_id),
          reportId,
          reportCode: report.report_code,
          discordThreadId: report.discord_thread_id,
          code: "explicit_attachment_rejected",
          detail: "Held attachment rejected by staff as explicit content.",
        }).catch(() => null);
      }
      return NextResponse.json({
        success: true,
        attachment_status: "REJECTED",
        strikes: strikeInfo?.strikes,
        enforced: strikeInfo?.enforced,
      });
    }

    return NextResponse.json({ error: "Unknown moderation action." }, { status: 400 });
  } catch (error: any) {
    console.error("Report Moderation Error:", redactSensitive(error.message || ""));
    return NextResponse.json({ error: "Moderation action failed." }, { status: 500 });
  }
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user || !isStaffOrAdmin(user)) {
      return NextResponse.json({ error: "Access Denied" }, { status: 403 });
    }
    const reportId = parseInt(params.id, 10);
    if (isNaN(reportId)) {
      return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
    }
    await ensureReportsTables();
    const report = await enforceReportSessionExpiry(reportId);
    if (!report) return NextResponse.json({ error: "Report not found" }, { status: 404 });
    const ban = await getSupportBan(String(report.user_id));
    const strikes = await queryOne<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM support_strikes WHERE user_id = $1",
      [String(report.user_id)]
    ).catch(() => null);
    return NextResponse.json({
      banned: Boolean(ban),
      ban,
      strikes: parseInt(strikes?.count || "0", 10),
    });
  } catch (error: any) {
    console.error("Report Moderation GET Error:", redactSensitive(error.message || ""));
    return NextResponse.json({ error: "Failed to fetch moderation state." }, { status: 500 });
  }
}
