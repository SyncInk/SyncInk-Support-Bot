import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { validateCsrfOrigin, redactSensitive, sanitizeInputText } from "@/lib/security";
import { rateLimiter, getClientIp } from "@/lib/rate-limit";
import { ensureReportsTables, isStaffOrAdmin } from "@/lib/reports";
import {
  createDiscordReportThread,
  sendDittoWebhookMessage,
} from "@/lib/discord-desk";
import {
  enforceReportSessionExpiry,
  sessionInfoFromRow,
  freshSessionDeadline,
} from "@/lib/report-session";
import { checkAutomod } from "@/lib/report-automod";
import { getSupportBan, recordStrike, BANNED_MESSAGE } from "@/lib/report-moderation";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureReportsTables();

    const reportId = parseInt(params.id, 10);
    if (isNaN(reportId)) {
      return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
    }

    // Verify report exists and user has access (expiry enforced on read)
    const report = await enforceReportSessionExpiry(reportId);

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const staff = isStaffOrAdmin(user);
    if (!staff && String(report.user_id) !== String(user.id)) {
      return NextResponse.json(
        { error: "Access Denied: You cannot view messages for this report." },
        { status: 403 }
      );
    }

    const messages = await query(
      `SELECT id, report_id, sender_id, sender_name, sender_avatar, sender_role, message, is_staff_reply,
              attachment_url, attachment_name, attachment_type, attachment_size, attachment_status, attachment_hold_reason, discord_message_id, message_type, created_at
       FROM report_chat_messages
       WHERE report_id = $1 AND deleted_at IS NULL
       ORDER BY created_at ASC, id ASC`,
      [reportId]
    );

    // Held/rejected attachments are masked for non-staff: the URL never
    // reaches a regular user's browser until staff approve it.
    const visibleMessages = (messages || []).map((m: any) => {
      const status = String(m.attachment_status || "APPROVED").toUpperCase();
      if (!staff && m.attachment_url && status !== "APPROVED") {
        return { ...m, attachment_url: null };
      }
      if (status === "REJECTED") return { ...m, attachment_url: null };
      return m;
    });

    return NextResponse.json({
      messages: visibleMessages,
      session: sessionInfoFromRow(report),
      report_status: String(report.status || "OPEN").toUpperCase(),
    });
  } catch (error: any) {
    console.error("Report Messages GET Error:", redactSensitive(error.message || ""));
    return NextResponse.json({ error: "Failed to fetch chat messages" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  if (!validateCsrfOrigin(request)) {
    return NextResponse.json({ error: "CSRF verification failed" }, { status: 403 });
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Sign in with Discord to send a message." },
        { status: 401 }
      );
    }

    const clientIp = getClientIp(request);
    const rateLimit = rateLimiter.check(`report_msg_${clientIp}`, 30, 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json({ error: "Message rate limit reached. Please wait." }, { status: 429 });
    }

    const reportId = parseInt(params.id, 10);
    if (isNaN(reportId)) {
      return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
    }

    // Expiry is enforced before anything is accepted: an expired session
    // can never take a new message, even as the very first touch after
    // the deadline.
    const report = await enforceReportSessionExpiry(reportId);

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const staff = isStaffOrAdmin(user);
    if (!staff && (await getSupportBan(String(user.id)))) {
      return NextResponse.json({ error: BANNED_MESSAGE, code: "banned" }, { status: 403 });
    }
    if (!staff && String(report.user_id) !== String(user.id)) {
      return NextResponse.json(
        { error: "Access Denied: You cannot participate in this recovery chat." },
        { status: 403 }
      );
    }

    // A closed/expired chat accepts no new messages from anyone; staff
    // must reopen the case first (which also reopens the Discord thread).
    const reportStatus = String(report.status || "").toUpperCase();
    if (reportStatus === "CLOSED" || reportStatus === "EXPIRED") {
      return NextResponse.json(
        {
          error:
            reportStatus === "EXPIRED"
              ? "This chat session has expired after 24 hours without a reply. Support staff must reopen the case before new messages can be sent."
              : "This chat is closed. Support staff must reopen the case before new messages can be sent.",
          code: reportStatus === "EXPIRED" ? "session_expired" : "chat_closed",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const rawMessage = body.message || "";
    const cleanMessage = sanitizeInputText(rawMessage, 2000);
    // Attachments must reference a server-issued pending row from the
    // upload route (which ran the explicit-content scan). A raw
    // attachment_url from the client is never trusted.
    let attachmentUrl: string | null = null;
    let attachmentName: string | null = null;
    let attachmentType: string | null = null;
    let attachmentSize: number | null = null;
    let attachmentStatus = "APPROVED";
    let attachmentHoldReason: string | null = null;
    let pendingAttachmentId: number | null = null;
    if (body.attachment_token != null) {
      const tokenId = parseInt(String(body.attachment_token), 10);
      const pending = Number.isNaN(tokenId)
        ? null
        : await queryOne(
            `SELECT * FROM report_pending_attachments
             WHERE id = $1 AND report_id = $2 AND user_id = $3 AND consumed_at IS NULL`,
            [tokenId, reportId, String(user.id)]
          ).catch(() => null);
      if (!pending) {
        return NextResponse.json(
          { error: "That attachment is no longer valid. Please upload it again." },
          { status: 400 }
        );
      }
      pendingAttachmentId = pending.id;
      attachmentUrl = pending.url;
      attachmentName = pending.name;
      attachmentType = pending.type;
      attachmentSize = pending.size;
      attachmentStatus = String(pending.status || "APPROVED").toUpperCase();
      attachmentHoldReason = pending.hold_reason || null;
    } else if (body.attachment_url) {
      return NextResponse.json(
        { error: "Attachments must be uploaded through this chat. External attachment links are not accepted." },
        { status: 400 }
      );
    }

    // Security Check: Non-staff users must have permission from admin to attach files
    if (attachmentUrl && !staff && !report.attachments_allowed) {
      return NextResponse.json(
        { error: "Attachment permissions are currently locked for this report. Please ask support staff to enable attachment uploads." },
        { status: 403 }
      );
    }

    if ((!cleanMessage || cleanMessage.trim().length === 0) && !attachmentUrl) {
      return NextResponse.json({ error: "Message or attachment is required." }, { status: 400 });
    }

    // Automod (non-staff only): spam/flood, duplicates, caps, links,
    // mass mentions and abusive language. Blocked with a clear reason.
    if (!staff && cleanMessage.trim()) {
      const recentUserMessages = await query(
        `SELECT message, created_at FROM report_chat_messages
         WHERE report_id = $1 AND sender_id = $2 AND message_type = 'CHAT' AND deleted_at IS NULL
         ORDER BY created_at DESC, id DESC LIMIT 15`,
        [reportId, String(user.id)]
      ).catch(() => []);
      const automod = checkAutomod({
        message: cleanMessage,
        recentUserMessages: recentUserMessages || [],
      });
      if (!automod.allowed) {
        let strikeInfo: { strikes: number; enforced: boolean } | null = null;
        if (automod.strike) {
          strikeInfo = await recordStrike({
            userId: String(user.id),
            reportId,
            reportCode: report.report_code,
            discordThreadId: report.discord_thread_id,
            code: automod.code || "automod",
            detail: automod.reason,
          }).catch(() => null);
        }
        return NextResponse.json(
          {
            error: strikeInfo?.enforced
              ? "This case has been closed after repeated explicit or abusive content violations."
              : automod.reason,
            code: automod.code,
            automod: true,
            strikes: strikeInfo?.strikes,
          },
          { status: 422 }
        );
      }
    }

    let role: "OWNER" | "ADMIN" | "STAFF" | "USER" = "USER";
    if (user.id === "930306512864280607" || user.isOwner) {
      role = "OWNER";
    } else if (user.isAdmin) {
      role = "ADMIN";
    } else if (user.isStaff) {
      role = "STAFF";
    }

    const isStaffReply = staff;

    const isAdminPasskey = user.id === "admin" || user.username === "SyncInk Admin";
    const senderName = isAdminPasskey ? "SyncInk Admin" : (user.global_name || user.username || "Member");
    const senderAvatar = isAdminPasskey ? "/syncink-admin.jpg" : (user.avatar || null);

    const newMessage = await queryOne(
      `INSERT INTO report_chat_messages (
        report_id, sender_id, sender_name, sender_avatar, sender_role, message, is_staff_reply,
        attachment_url, attachment_name, attachment_type, attachment_size, attachment_status, attachment_hold_reason, message_type
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'CHAT')
      RETURNING id, report_id, sender_id, sender_name, sender_avatar, sender_role, message, is_staff_reply,
                attachment_url, attachment_name, attachment_type, attachment_size, attachment_status, attachment_hold_reason, discord_message_id, message_type, created_at`,
      [
        reportId,
        String(user.id),
        senderName,
        senderAvatar,
        role,
        cleanMessage || (attachmentUrl ? "(Sent an attachment)" : ""),
        isStaffReply,
        attachmentUrl,
        attachmentName,
        attachmentType,
        attachmentSize,
        attachmentStatus,
        attachmentHoldReason,
      ]
    );

    if (pendingAttachmentId) {
      await query(
        "UPDATE report_pending_attachments SET consumed_at = CURRENT_TIMESTAMP WHERE id = $1",
        [pendingAttachmentId]
      ).catch(() => {});
    }

    // Update report timestamp, assigned staff (first staff response) and
    // the session clock: a staff reply starts the user's 24h response
    // window; a user reply clears it until staff reply again.
    const staffAwaitingUser = isStaffReply && String(user.id) !== String(report.user_id);
    const userResponded = !isStaffReply && String(user.id) === String(report.user_id);
    if (isStaffReply && !report.assigned_staff_name) {
      await query(
        `UPDATE data_loss_reports
         SET updated_at = CURRENT_TIMESTAMP,
             assigned_staff_id = $1,
             assigned_staff_name = $2,
             status = CASE WHEN status = 'OPEN' THEN 'IN_PROGRESS' ELSE status END,
             session_deadline_at = CASE WHEN $4 THEN $5::timestamp ELSE session_deadline_at END
         WHERE id = $3`,
        [
          String(user.id),
          user.global_name || user.username || "SyncInk Staff",
          reportId,
          staffAwaitingUser,
          freshSessionDeadline().toISOString(),
        ]
      );
    } else if (staffAwaitingUser) {
      await query(
        `UPDATE data_loss_reports
         SET updated_at = CURRENT_TIMESTAMP, session_deadline_at = $2
         WHERE id = $1`,
        [reportId, freshSessionDeadline().toISOString()]
      );
    } else if (userResponded) {
      await query(
        `UPDATE data_loss_reports
         SET updated_at = CURRENT_TIMESTAMP, session_deadline_at = NULL
         WHERE id = $1`,
        [reportId]
      );
    } else {
      await query(
        `UPDATE data_loss_reports SET updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [reportId]
      );
    }

    // Mirror to Discord thread via Ditto Webhook
    try {
      let threadId = report.discord_thread_id;
      if (!threadId) {
        threadId = await createDiscordReportThread(report);
      }

      if (threadId) {
        const discordMsgId = await sendDittoWebhookMessage({
          threadId,
          senderId: String(user.id),
          senderName: user.global_name || user.username || "Member",
          senderAvatar: user.avatar || null,
          message:
            attachmentStatus === "HELD"
              ? `${cleanMessage ? cleanMessage + "\n" : ""}[Attachment held for staff review by explicit-content filter — approve or reject it in the dashboard]`
              : cleanMessage,
          role,
          attachmentUrl: attachmentStatus === "HELD" ? null : attachmentUrl,
          attachmentName,
        });

        if (discordMsgId && newMessage?.id) {
          await query(
            "UPDATE report_chat_messages SET discord_message_id = $1 WHERE id = $2",
            [discordMsgId, newMessage.id]
          ).catch(() => {});
          newMessage.discord_message_id = discordMsgId;
        }
      }
    } catch (dErr: any) {
      console.warn("Discord thread message mirror error:", redactSensitive(dErr?.message || ""));
    }

    const freshReport = await enforceReportSessionExpiry(reportId).catch(() => report);
    if (!staff && attachmentStatus !== "APPROVED" && newMessage) {
      newMessage.attachment_url = null;
    }
    return NextResponse.json({
      success: true,
      message: newMessage,
      attachment_held: attachmentStatus === "HELD",
      session: sessionInfoFromRow(freshReport || report),
    });
  } catch (error: any) {
    console.error("Report Messages POST Error:", redactSensitive(error.message || ""));
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
