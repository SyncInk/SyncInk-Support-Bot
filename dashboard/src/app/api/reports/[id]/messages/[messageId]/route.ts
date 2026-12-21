import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { validateCsrfOrigin, redactSensitive } from "@/lib/security";
import { ensureReportsTables, isStaffOrAdmin } from "@/lib/reports";
import { deleteDiscordThreadMessage } from "@/lib/discord-desk";

export const dynamic = "force-dynamic";

/**
 * DELETE /api/reports/[id]/messages/[messageId]
 *
 * Soft-deletes one chat message. Staff/owner may delete any message in
 * the case; the case owner may delete their own messages. The row is
 * kept with deleted_at/deleted_by set (audit trail, and the bot's
 * Discord sync dedupe on discord_message_id cannot resurrect it), but
 * it is excluded from every chat/session/count query.
 *
 * The mirrored Discord thread message is deleted too when its ID is
 * stored (web-sent messages store the webhook message ID; Discord-side
 * messages store their own ID when synced by the bot). If Discord
 * deletion fails, the web copy stays deleted and the response carries
 * a specific warning instead of pretending both are gone.
 */
export async function DELETE(
  request: Request,
  { params }: { params: { id: string; messageId: string } }
) {
  if (!validateCsrfOrigin(request)) {
    return NextResponse.json({ error: "CSRF verification failed" }, { status: 403 });
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Sign in with Discord to delete a message." },
        { status: 401 }
      );
    }

    const reportId = parseInt(params.id, 10);
    const messageId = parseInt(params.messageId, 10);
    if (isNaN(reportId) || isNaN(messageId)) {
      return NextResponse.json({ error: "Invalid report or message ID" }, { status: 400 });
    }

    await ensureReportsTables();

    const report = await queryOne(
      "SELECT id, user_id, discord_thread_id FROM data_loss_reports WHERE id = $1",
      [reportId]
    );
    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const message = await queryOne(
      `SELECT id, sender_id, message_type, discord_message_id, deleted_at
       FROM report_chat_messages
       WHERE id = $1 AND report_id = $2`,
      [messageId, reportId]
    );
    if (!message) {
      return NextResponse.json({ error: "Message not found in this case." }, { status: 404 });
    }
    if (message.deleted_at) {
      return NextResponse.json({ success: true, already_deleted: true });
    }

    const staff = isStaffOrAdmin(user);
    const isOwnMessage = String(message.sender_id) === String(user.id);
    const isCaseOwner = String(report.user_id) === String(user.id);
    if (!staff && !(isOwnMessage && isCaseOwner)) {
      return NextResponse.json(
        {
          error: staff
            ? "You cannot delete this message."
            : "You can only delete your own messages in your case. Ask support staff if another message needs removing.",
        },
        { status: 403 }
      );
    }
    // System notices are staff-managed records; users cannot remove them.
    if (!staff && String(message.message_type || "CHAT").toUpperCase() === "SYSTEM") {
      return NextResponse.json(
        { error: "System notices can only be removed by support staff." },
        { status: 403 }
      );
    }

    // Soft-delete first so the message disappears from the web chat
    // immediately, even if Discord is slow or unreachable.
    await query(
      `UPDATE report_chat_messages
       SET deleted_at = CURRENT_TIMESTAMP, deleted_by = $1
       WHERE id = $2 AND deleted_at IS NULL`,
      [String(user.id), messageId]
    );
    await query(
      "UPDATE data_loss_reports SET updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [reportId]
    ).catch(() => {});

    let discordDeleted: boolean | null = null;
    let warning: string | null = null;
    if (report.discord_thread_id && message.discord_message_id) {
      const result = await deleteDiscordThreadMessage(
        String(report.discord_thread_id),
        String(message.discord_message_id)
      );
      discordDeleted = result.ok;
      if (!result.ok) warning = result.error || null;
    } else if (report.discord_thread_id && !message.discord_message_id) {
      // No stored Discord ID (e.g. mirror failed when it was sent):
      // there is nothing addressable to delete on Discord.
      discordDeleted = false;
      warning =
        "Deleted from the web chat. No Discord message ID was stored for this message, so if a copy exists in the Discord thread it must be removed there manually.";
    }

    return NextResponse.json({
      success: true,
      deleted_message_id: messageId,
      discord_deleted: discordDeleted,
      warning,
    });
  } catch (error: any) {
    console.error("Report Message DELETE Error:", redactSensitive(error.message || ""));
    return NextResponse.json(
      { error: "Something went wrong while deleting that message. Please try again." },
      { status: 500 }
    );
  }
}
