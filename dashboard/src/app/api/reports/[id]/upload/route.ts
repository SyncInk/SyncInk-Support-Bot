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
      data: Buffer.from(await file.arrayBuffer()),
    });

    if (!uploaded.ok || !uploaded.url) {
      return NextResponse.json(
        { error: uploaded.error || "Discord could not store this attachment. Please try again." },
        { status: uploaded.status || 502 }
      );
    }

    return NextResponse.json({
      success: true,
      url: uploaded.url,
      name: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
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
