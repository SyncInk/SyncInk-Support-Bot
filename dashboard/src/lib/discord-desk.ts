import { query, queryOne } from "@/lib/db";
import { redactSensitive } from "@/lib/security";

export const SUPPORT_GUILD_ID = "1520457643842342912";
export const REPORT_CHANNEL_ID = "1541796896199417906";
export const SUPPORT_MANAGER_ROLE_ID = "1520854378192572546";
let cachedDeskWebhookUrl: string | null = null;

function getBotToken(): string {
  return (
    process.env.DISCORD_BOT_TOKEN ||
    process.env.DISCORD_TOKEN ||
    ""
  ).trim();
}

/**
 * Dynamically resolves or creates a dedicated support desk webhook on channel 1541796896199417906.
 * Completely confidential: never hardcoded in git. If a webhook was deleted, it automatically
 * recreates a fresh webhook using the Discord Bot Token with zero manual intervention required.
 */
export async function getDeskWebhookUrl(): Promise<string | null> {
  if (cachedDeskWebhookUrl) {
    return cachedDeskWebhookUrl;
  }

  // 1. Check if user configured an optional custom webhook URL in their private environment
  if (process.env.DISCORD_DESK_WEBHOOK_URL) {
    cachedDeskWebhookUrl = process.env.DISCORD_DESK_WEBHOOK_URL.trim();
    return cachedDeskWebhookUrl;
  }

  const token = getBotToken();
  if (!token) {
    console.warn("getDeskWebhookUrl: No Discord bot token found in environment.");
    return null;
  }

  try {
    // 2. Fetch existing webhooks on the target support channel
    const res = await fetch(
      `https://discord.com/api/v10/channels/${REPORT_CHANNEL_ID}/webhooks`,
      {
        headers: {
          Authorization: `Bot ${token}`,
          "User-Agent": "DiscordBot (https://syncink.site, 1.0.0)",
        },
        cache: "no-store",
      }
    );

    if (res.ok) {
      const webhooks = await res.json();
      if (Array.isArray(webhooks) && webhooks.length > 0) {
        const found = webhooks.find((w: any) => w.token) || webhooks[0];
        if (found?.token && found?.id) {
          cachedDeskWebhookUrl = `https://discord.com/api/webhooks/${found.id}/${found.token}`;
          return cachedDeskWebhookUrl;
        }
      }
    }

    // 3. If no webhooks exist on the channel, automatically create a brand new confidential webhook
    const createRes = await fetch(
      `https://discord.com/api/v10/channels/${REPORT_CHANNEL_ID}/webhooks`,
      {
        method: "POST",
        headers: {
          Authorization: `Bot ${token}`,
          "User-Agent": "DiscordBot (https://syncink.site, 1.0.0)",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "SyncInk Support Desk",
        }),
      }
    );

    if (createRes.ok) {
      const newWh = await createRes.json();
      if (newWh?.id && newWh?.token) {
        cachedDeskWebhookUrl = `https://discord.com/api/webhooks/${newWh.id}/${newWh.token}`;
        return cachedDeskWebhookUrl;
      }
    }
  } catch (err: any) {
    console.warn("Could not dynamically resolve/create Discord webhook:", redactSensitive(err?.message || ""));
  }

  return null;
}

/**
 * Resolves a full user avatar URL given an ID and avatar hash
 */
export function getDiscordAvatarUrl(userId: string, avatarHash?: string | null): string {
  if (
    userId === "admin" ||
    userId === "system" ||
    (avatarHash && (avatarHash.includes("syncink-admin") || avatarHash.includes("admin")))
  ) {
    return "https://syncink.site/syncink-admin.jpg";
  }
  if (!avatarHash) {
    const idx = Math.abs(parseInt(userId || "0", 10) % 5);
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  }
  if (avatarHash.startsWith("http")) return avatarHash;
  if (avatarHash.startsWith("/")) return `https://syncink.site${avatarHash}`;
  const isGif = avatarHash.startsWith("a_");
  const ext = isGif ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${ext}?size=256`;
}

/**
 * Creates a dedicated Discord thread on channel 1541796896199417906
 * and posts the detailed incident overview embed with custom emojis.
 */
export async function createDiscordReportThread(report: any): Promise<string | null> {
  const token = getBotToken();
  if (!token) {
    console.warn("DISCORD_TOKEN missing; skipping Discord thread creation.");
    return null;
  }

  try {
    const safeTitle = (report.title || "Incident Report").replace(/[\r\n]+/g, " ").slice(0, 35);
    const safeUser = (report.username || "Member").slice(0, 20);
    const threadName = `${report.report_code} • ${safeUser} • ${safeTitle}`;

    // 1. Create Public Thread on the channel
    const createRes = await fetch(
      `https://discord.com/api/v10/channels/${REPORT_CHANNEL_ID}/threads`,
      {
        method: "POST",
        headers: {
          Authorization: `Bot ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: threadName,
          auto_archive_duration: 1440, // 24 hours
          type: 11, // GUILD_PUBLIC_THREAD
          reason: `SyncInk Data Loss & Recovery Report #${report.report_code}`,
        }),
      }
    );

    if (!createRes.ok) {
      const errJson = await createRes.json().catch(() => ({}));
      console.error(
        `Failed to create Discord thread for #${report.report_code}:`,
        createRes.status,
        errJson
      );
      return null;
    }

    const threadData = await createRes.json();
    const threadId = String(threadData.id);

    // Save thread ID to database immediately
    await query(
      "UPDATE data_loss_reports SET discord_thread_id = $1 WHERE id = $2",
      [threadId, report.id]
    ).catch(() => {});

    // 2. Post the rich Overview Embed to the newly created thread
    const avatarUrl = getDiscordAvatarUrl(report.user_id, report.avatar);
    const priorityColor =
      report.priority === "CRITICAL"
        ? 0xef4444 // Red
        : report.priority === "HIGH"
        ? 0xf59e0b // Amber
        : 0x3b82f6; // Blue

    const overviewEmbed = {
      title: `<a:syncwarning:1520914584012328961> Data Loss & Recovery Report — #${report.report_code}`,
      description: `**Subject:** ${report.title || "No Subject Provided"}`,
      color: priorityColor,
      fields: [
        {
          name: "<:staff:1562591917295009802> Submitter",
          value: `<@${report.user_id}> (\`${report.username}\` • \`${report.user_id}\`)`,
          inline: true,
        },
        {
          name: "<a:region:1562591209543966831> Target Server",
          value: `**${report.guild_name || "Discord Guild"}**\n\`${report.guild_id}\``,
          inline: true,
        },
        {
          name: "<:developer:1562591562754424872> Affected Bot",
          value: `\`${report.bot_target || "SyncInk Ticket Bot"}\``,
          inline: true,
        },
        {
          name: "<:argument:1562587869762158762> Category",
          value: `\`${String(report.category || "DATA_LOSS").replace(/_/g, " ")}\``,
          inline: true,
        },
        {
          name: "Priority",
          value: `\`${report.priority || "HIGH"}\``,
          inline: true,
        },
        {
          name: "Incident Date / Time",
          value: report.incident_date ? `\`${report.incident_date}\`` : "Not specified",
          inline: true,
        },
        {
          name: "<:admin:1562590696337047744> Affected Channels",
          value: report.affected_channels ? `\`${report.affected_channels}\`` : "None noted",
          inline: false,
        },
        {
          name: "Transcripts & Evidence Links",
          value: report.evidence_links ? report.evidence_links : "None provided",
          inline: false,
        },
        {
          name: "<:experience:1562588852324143125> Incident Description",
          value: `\`\`\`\n${(report.description || "No description provided.").slice(0, 1000)}\n\`\`\``,
          inline: false,
        },
      ],
      footer: {
        text: "SyncInk Support Desk",
        icon_url: "https://syncink.site/syncink-main-logo.png",
      },
      timestamp: new Date().toISOString(),
    };

    // Post to thread using Bot token with Support Manager ping
    await fetch(`https://discord.com/api/v10/channels/${threadId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${token}`,
        "User-Agent": "DiscordBot (https://syncink.site, 1.0.0)",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content: `**New Support Case Filed** — <@&${SUPPORT_MANAGER_ROLE_ID}>`,
        embeds: [overviewEmbed],
      }),
    });

    return threadId;
  } catch (err: any) {
    console.error("Error in createDiscordReportThread:", redactSensitive(err?.message || ""));
    return null;
  }
}

/**
 * Sends a message via Ditto Webhook into a Discord Thread,
 * replicating the exact profile (name & avatar) of the sender.
 */
export async function sendDittoWebhookMessage({
  threadId,
  senderId,
  senderName,
  senderAvatar,
  message,
  role = "USER",
  attachmentUrl,
  attachmentName,
}: {
  threadId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string | null;
  message: string;
  role?: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
}): Promise<string | null> {
  try {
    const webhookUrl = await getDeskWebhookUrl();
    if (!webhookUrl) {
      console.warn("sendDittoWebhookMessage: No webhook URL available for dispatch.");
      return null;
    }
    const isAdminUser =
      senderId === "admin" ||
      role === "ADMIN" ||
      Boolean(senderName && senderName.toLowerCase().includes("admin")) ||
      Boolean(senderAvatar && senderAvatar.includes("syncink-admin"));

    // Clean profile display name without emojis
    const displayName = isAdminUser ? "SyncInk Admin" : (senderName || "Member");
    const avatarUrl = isAdminUser
      ? "https://syncink.site/syncink-admin.jpg"
      : getDiscordAvatarUrl(senderId, senderAvatar);

    // Format content with attachment if present
    let content = message || "";
    if (attachmentUrl) {
      const isImg = /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(attachmentUrl);
      if (isImg && !content.includes(attachmentUrl)) {
        content = content ? `${content}\n${attachmentUrl}` : attachmentUrl;
      } else if (!content.includes(attachmentUrl)) {
        content = content
          ? `${content}\n\n**Attachment:** [${attachmentName || "Download File"}](${attachmentUrl})`
          : `**Attachment:** [${attachmentName || "Download File"}](${attachmentUrl})`;
      }
    }

    if (!content.trim()) {
      content = "*(Sent an attachment)*";
    }

    const payload: any = {
      content: content.slice(0, 2000),
      username: displayName.slice(0, 80),
      avatar_url: avatarUrl,
    };

    const res = await fetch(`${webhookUrl}?thread_id=${threadId}&wait=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const msg = await res.json();
      return String(msg.id || "");
    } else {
      const err = await res.text().catch(() => "");
      console.warn("Webhook dispatch failed:", res.status, err);
      return null;
    }
  } catch (err: any) {
    console.error("Error in sendDittoWebhookMessage:", redactSensitive(err?.message || ""));
    return null;
  }
}

/**
 * Posts a clean system notification into the Discord thread
 */
export async function sendSystemWebhookUpdate({
  threadId,
  title,
  description,
  color = 0x3b82f6,
}: {
  threadId: string;
  title: string;
  description: string;
  color?: number;
}): Promise<void> {
  try {
    const webhookUrl = await getDeskWebhookUrl();
    if (!webhookUrl) return;
    await fetch(`${webhookUrl}?thread_id=${threadId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "SyncInk System Notice",
        avatar_url: "https://syncink.site/syncink-main-logo.png",
        embeds: [
          {
            title,
            description,
            color,
            footer: { text: "SyncInk Support Desk" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch {}
}

/**
 * Safety reconciliation: Finds any active reports (OPEN or IN_PROGRESS)
 * that have not had a Discord thread created yet, creates the thread,
 * and replays their existing messages via the ditto webhook.
 */
export async function reconcileExistingOpenReports(): Promise<{ reconciled: number }> {
  try {
    const unthreaded = await query(
      "SELECT * FROM data_loss_reports WHERE discord_thread_id IS NULL AND UPPER(status) IN ('OPEN', 'IN_PROGRESS') ORDER BY id ASC"
    );

    let count = 0;
    for (const report of unthreaded || []) {
      const threadId = await createDiscordReportThread(report);
      if (threadId) {
        count++;

        // Fetch past messages and replay them via ditto webhook
        const messages = await query(
          "SELECT * FROM report_chat_messages WHERE report_id = $1 AND deleted_at IS NULL ORDER BY created_at ASC",
          [report.id]
        );

        for (const msg of messages || []) {
          // Avoid re-mirroring if already has a discord message ID
          if (msg.discord_message_id) continue;

          const discordMsgId = await sendDittoWebhookMessage({
            threadId,
            senderId: msg.sender_id,
            senderName: msg.sender_name,
            senderAvatar: msg.sender_avatar,
            message: msg.message,
            role: msg.sender_role,
            attachmentUrl: msg.attachment_url,
            attachmentName: msg.attachment_name,
          });

          if (discordMsgId) {
            await query(
              "UPDATE report_chat_messages SET discord_message_id = $1 WHERE id = $2",
              [discordMsgId, msg.id]
            ).catch(() => {});
          }
        }
      }
    }

    return { reconciled: count };
  } catch (err: any) {
    console.error("Error reconciling unthreaded reports:", redactSensitive(err?.message || ""));
    return { reconciled: 0 };
  }
}

export interface DiscordThreadStateResult {
  ok: boolean;
  /** True when Discord says the thread no longer exists (already deleted). */
  gone?: boolean;
  error?: string;
}

/**
 * Closes a report's Discord thread: archives it and locks it so no one can
 * post in it or unarchive it without Manage Threads permission.
 * PATCH /channels/{thread_id} with { archived: true, locked: true }.
 * Uses the same bot token the dashboard already uses to create threads.
 */
export async function closeDiscordReportThread(
  threadId: string,
  reason: string
): Promise<DiscordThreadStateResult> {
  return setDiscordThreadArchived(threadId, true, reason);
}

/**
 * Reopens a report's Discord thread: unarchives and unlocks it.
 * PATCH /channels/{thread_id} with { archived: false, locked: false }.
 */
export async function reopenDiscordReportThread(
  threadId: string,
  reason: string
): Promise<DiscordThreadStateResult> {
  return setDiscordThreadArchived(threadId, false, reason);
}

async function setDiscordThreadArchived(
  threadId: string,
  archived: boolean,
  reason: string
): Promise<DiscordThreadStateResult> {
  const token = getBotToken();
  if (!token) {
    return {
      ok: false,
      error:
        "Discord bot token is not configured on the dashboard, so the Discord thread could not be updated.",
    };
  }

  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${threadId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bot ${token}`,
        "User-Agent": "DiscordBot (https://syncink.site, 1.0.0)",
        "Content-Type": "application/json",
        "X-Audit-Log-Reason": reason.slice(0, 512),
      },
      body: JSON.stringify({ archived, locked: archived }),
      cache: "no-store",
    });

    if (res.ok) {
      return { ok: true };
    }

    // Thread was deleted on Discord: nothing left to close/reopen there.
    if (res.status === 404) {
      return { ok: true, gone: true };
    }

    const errJson: any = await res.json().catch(() => ({}));
    const detail = errJson?.message ? `: ${String(errJson.message)}` : "";
    console.error(
      `Failed to ${archived ? "close" : "reopen"} Discord thread ${threadId}:`,
      res.status,
      redactSensitive(JSON.stringify(errJson || {}))
    );
    return {
      ok: false,
      error: `Discord rejected the thread ${archived ? "close" : "reopen"} (HTTP ${res.status}${detail}). The bot may be missing Manage Threads permission in the support server.`,
    };
  } catch (err: any) {
    console.error(
      `Error ${archived ? "closing" : "reopening"} Discord thread ${threadId}:`,
      redactSensitive(err?.message || "")
    );
    return {
      ok: false,
      error: `Could not reach Discord to ${archived ? "close" : "reopen"} the thread. Please try again.`,
    };
  }
}

export interface DiscordUploadResult {
  ok: boolean;
  url?: string;
  discordMessageId?: string;
  error?: string;
  status?: number;
}

/**
 * Stores a chat attachment by uploading it into the case's Discord
 * thread through the support-desk webhook (multipart), returning the
 * Discord CDN URL.
 *
 * This replaces writing to public/uploads on the web server's disk,
 * which failed in production: the deployed filesystem is not a
 * durable/writable store, and files written under public/ at runtime
 * are not served by Next.js in a production build anyway. The thread
 * is already the case's record, so the file lives with the case.
 */
export async function uploadAttachmentToDiscordThread({
  threadId,
  senderId,
  senderName,
  senderAvatar,
  role = "USER",
  fileName,
  contentType,
  data,
}: {
  threadId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string | null;
  role?: string;
  fileName: string;
  contentType: string;
  data: Buffer;
}): Promise<DiscordUploadResult> {
  const webhookUrl = await getDeskWebhookUrl();
  if (!webhookUrl) {
    return {
      ok: false,
      status: 502,
      error:
        "Attachment storage is unavailable right now (Discord connection not configured). Please tell support staff in this chat and try again shortly.",
    };
  }

  const isAdminUser =
    senderId === "admin" ||
    role === "ADMIN" ||
    Boolean(senderName && senderName.toLowerCase().includes("admin")) ||
    Boolean(senderAvatar && senderAvatar.includes("syncink-admin"));
  const displayName = isAdminUser ? "SyncInk Admin" : senderName || "Member";
  const avatarUrl = isAdminUser
    ? "https://syncink.site/syncink-admin.jpg"
    : getDiscordAvatarUrl(senderId, senderAvatar);

  try {
    const form = new FormData();
    form.append(
      "payload_json",
      JSON.stringify({
        username: displayName.slice(0, 80),
        avatar_url: avatarUrl,
        allowed_mentions: { parse: [] },
      })
    );
    form.append(
      "files[0]",
      new Blob([new Uint8Array(data)], { type: contentType || "application/octet-stream" }),
      fileName
    );

    const res = await fetch(`${webhookUrl}?thread_id=${threadId}&wait=true`, {
      method: "POST",
      body: form,
      cache: "no-store",
    });

    if (!res.ok) {
      const errJson: any = await res.json().catch(() => ({}));
      const detail = errJson?.message ? ` (${String(errJson.message)})` : "";
      console.error(
        "Discord attachment upload failed:",
        res.status,
        redactSensitive(JSON.stringify(errJson || {}))
      );
      return {
        ok: false,
        status: 502,
        error:
          res.status === 413
            ? "Discord rejected this file as too large for the support server. Please send a smaller file (under 10 MB)."
            : `Discord could not store this attachment (HTTP ${res.status}${detail}). Please try again, or tell support staff in this chat.`,
      };
    }

    const msg: any = await res.json().catch(() => ({}));
    const url = msg?.attachments?.[0]?.url;
    if (!url) {
      console.error("Discord attachment upload returned no attachment URL.");
      return {
        ok: false,
        status: 502,
        error:
          "Discord accepted the upload but returned no file link. Please try again, or tell support staff in this chat.",
      };
    }
    return { ok: true, url: String(url), discordMessageId: msg?.id ? String(msg.id) : undefined };
  } catch (err: any) {
    console.error("Error uploading attachment to Discord:", redactSensitive(err?.message || ""));
    return {
      ok: false,
      status: 502,
      error: "Could not reach Discord to store this attachment. Please check your connection and try again.",
    };
  }
}

/**
 * Deletes a mirrored message from a report's Discord thread.
 * Web-sent messages were posted by the support-desk webhook, so the
 * webhook delete endpoint is tried first; Discord-origin messages are
 * deleted with the bot token (needs Manage Messages in the thread).
 * A 404 means it is already gone, which counts as success.
 */
export async function deleteDiscordThreadMessage(
  threadId: string,
  discordMessageId: string
): Promise<DiscordThreadStateResult> {
  const webhookUrl = await getDeskWebhookUrl();
  if (webhookUrl) {
    try {
      const res = await fetch(
        `${webhookUrl}/messages/${discordMessageId}?thread_id=${threadId}`,
        { method: "DELETE", cache: "no-store" }
      );
      if (res.ok || res.status === 404) return { ok: true, gone: res.status === 404 };
    } catch {
      // Fall through to the bot-token attempt.
    }
  }

  const token = getBotToken();
  if (!token) {
    return {
      ok: false,
      error:
        "The web copy was deleted, but Discord could not be reached to delete the mirrored message (no bot token configured).",
    };
  }
  try {
    const res = await fetch(
      `https://discord.com/api/v10/channels/${threadId}/messages/${discordMessageId}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bot ${token}`,
          "User-Agent": "DiscordBot (https://syncink.site, 1.0.0)",
        },
        cache: "no-store",
      }
    );
    if (res.ok || res.status === 404) return { ok: true, gone: res.status === 404 };
    const errJson: any = await res.json().catch(() => ({}));
    const detail = errJson?.message ? `: ${String(errJson.message)}` : "";
    console.error(
      "Failed to delete Discord thread message:",
      res.status,
      redactSensitive(JSON.stringify(errJson || {}))
    );
    return {
      ok: false,
      error: `The web copy was deleted, but Discord rejected deleting the mirrored message (HTTP ${res.status}${detail}). The bot may be missing Manage Messages permission in the support server.`,
    };
  } catch (err: any) {
    console.error("Error deleting Discord thread message:", redactSensitive(err?.message || ""));
    return {
      ok: false,
      error:
        "The web copy was deleted, but Discord could not be reached to delete the mirrored message. Please delete it in the Discord thread manually.",
    };
  }
}
