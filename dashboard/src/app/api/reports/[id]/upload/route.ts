import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { validateCsrfOrigin, redactSensitive } from "@/lib/security";
import { rateLimiter, getClientIp } from "@/lib/rate-limit";
import { ensureReportsTables, isStaffOrAdmin } from "@/lib/reports";
import { enforceReportSessionExpiry } from "@/lib/report-session";
import path from "path";
import {
  createDiscordReportThread,
  uploadAttachmentToDiscordThread,
} from "@/lib/discord-desk";
import { queryOne } from "@/lib/db";
import { scanAttachment } from "@/lib/attachment-scan";
import { getSupportBan, recordStrike, BANNED_MESSAGE } from "@/lib/report-moderation";

export const dynamic = "force-dynamic";

// Allowed extensions whitelist
const ALLOWED_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".pdf",
  ".txt",
  ".log",
  ".json",
  ".csv",
  ".zip",
]);

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Megabytes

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
        { error: "Authentication required to upload attachments." },
        { status: 401 }
      );
    }

    const clientIp = getClientIp(request);
    const rateLimit = rateLimiter.check(`report_upload_${clientIp}`, 10, 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Upload rate limit reached. Please wait a moment." },
        { status: 429 }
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

    const staff = isStaffOrAdmin(user);
    if (!staff && (await getSupportBan(String(user.id)))) {
      return NextResponse.json({ error: BANNED_MESSAGE, code: "banned" }, { status: 403 });
    }
    if (!staff && String(report.user_id) !== String(user.id)) {
      return NextResponse.json(
        { error: "Access Denied: You cannot upload files to this report." },
        { status: 403 }
      );
    }

    const uploadStatus = String(report.status || "").toUpperCase();
    if (uploadStatus === "CLOSED" || uploadStatus === "EXPIRED") {
      return NextResponse.json(
        {
          error:
            uploadStatus === "EXPIRED"
              ? "This chat session has expired. Support staff must reopen the case before files can be uploaded."
              : "This chat is closed. Support staff must reopen the case before files can be uploaded.",
          code: uploadStatus === "EXPIRED" ? "session_expired" : "chat_closed",
        },
        { status: 403 }
      );
    }

    // Strict security lock: Members cannot upload unless staff granted permission
    if (!staff && !report.attachments_allowed) {
      return NextResponse.json(
        {
          error:
            "Attachment permissions are currently locked. Support staff must grant upload permission in this chat before files can be sent.",
        },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file was uploaded." }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File exceeds maximum size limit (10MB)." },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          error: `File type "${ext || "unknown"}" is not permitted. Allowed types: PNG, JPG, GIF, WEBP, PDF, TXT, LOG, JSON, CSV, ZIP.`,
        },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "That file is empty. Please choose a file with content and try again." },
        { status: 400 }
      );
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());

    // Explicit-content scan (non-staff only) BEFORE anything is stored
    // or posted. BLOCKED never leaves this route and records a strike;
    // HELD is stored in the staff Discord thread for review but masked
    // in web chat until staff approve it.
    let scanStatus: "APPROVED" | "HELD" = "APPROVED";
    let holdReason: string | null = null;
    if (!staff) {
      const scan = scanAttachment({ fileName: file.name || "", ext, data: fileBuffer });
      if (scan.verdict === "BLOCKED") {
        const { strikes, enforced } = await recordStrike({
          userId: String(user.id),
          reportId,
          reportCode: report.report_code,
          discordThreadId: report.discord_thread_id,
          code: "explicit_attachment",
          detail: scan.reason,
        });
        return NextResponse.json(
          {
            error: enforced
              ? "Explicit attachments are not allowed. This case has been closed after repeated violations."
              : `Explicit attachments are not allowed in support chat. Strike ${strikes} recorded.`,
            code: "explicit_attachment",
          },
          { status: 403 }
        );
      }
      if (scan.verdict === "HELD") {
        scanStatus = "HELD";
        holdReason = scan.reason || "Held for staff review.";
      }
    }

    const safeBaseName =
      path
        .basename(file.name, ext)
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 30) || "attachment";
    const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const finalFileName = `${safeBaseName}_${uniqueSuffix}${ext}`;

    // Storage: the case's Discord thread, via the support-desk webhook.
    // Writing to public/uploads on the web server's disk failed in
    // production (non-durable/read-only filesystem, and runtime files
    // under public/ are not served by a production Next.js build), so
    // every upload 500'd with a generic error even for a 62 KB PNG.
    let threadId = report.discord_thread_id ? String(report.discord_thread_id) : null;
    if (!threadId) {
      threadId = await createDiscordReportThread(report);
    }
    if (!threadId) {
      return NextResponse.json(
        {
          error:
            "Attachment storage is unavailable right now (the case's Discord thread could not be opened). Please tell support staff in this chat and try again shortly.",
        },
        { status: 502 }
      );
    }

    const isAdminPasskey = user.id === "admin" || user.username === "SyncInk Admin";
    const uploaded = await uploadAttachmentToDiscordThread({
      threadId,
      senderId: String(user.id),
      senderName: isAdminPasskey
        ? "SyncInk Admin"
        : user.global_name || user.username || "Member",
      senderAvatar: isAdminPasskey ? "/syncink-admin.jpg" : user.avatar || null,
      role: staff ? (user.isOwner ? "OWNER" : user.isAdmin ? "ADMIN" : "STAFF") : "USER",
      fileName: finalFileName,
      contentType: file.type || "application/octet-stream",
      data: fileBuffer,
    });

    if (!uploaded.ok || !uploaded.url) {
      return NextResponse.json(
        { error: uploaded.error || "Discord could not store this attachment. Please try again." },
        { status: uploaded.status || 502 }
      );
    }

    // Server-issued pending attachment: the message POST references
    // this row by token, so the scan verdict cannot be forged client-side.
    const pending = await queryOne(
      `INSERT INTO report_pending_attachments
         (report_id, user_id, url, name, type, size, status, hold_reason, discord_message_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [
        reportId,
        String(user.id),
        uploaded.url,
        file.name,
        file.type || "application/octet-stream",
        file.size,
        scanStatus,
        holdReason,
        uploaded.discordMessageId || null,
      ]
    );

    return NextResponse.json({
      success: true,
      url: uploaded.url,
      name: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
      attachment_token: pending?.id ?? null,
      attachment_status: scanStatus,
      held: scanStatus === "HELD",
      notice:
        scanStatus === "HELD"
          ? "Your attachment was held for staff review by the explicit-content filter and will appear once staff approve it."
          : undefined,
    });
  } catch (error: any) {
    console.error("Report Upload Error:", redactSensitive(error.message || ""));
    return NextResponse.json(
      {
        error:
          "Something went wrong while uploading your attachment. Please try again; if it keeps failing, tell support staff in this chat.",
      },
      { status: 500 }
    );
  }
}
