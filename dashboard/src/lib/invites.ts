import botInvites from "./bot-invites.json";

/**
 * Official Bot OAuth2 Invite Links — backed by `bot-invites.json`
 * (single source of truth shared between Next.js and Python cogs/chatgpt.py).
 *
 * SyncInk Ticket (`361046068240`) — private threads, categories, panel embeds, transcripts.
 *   (Replaces retired client_id=1344248888060809228, verified 404 on Discord RPC API.)
 *
 * SyncInk Voice (`286346256`) — canonical permissions required by D:\SyncInk Voice setup.ts / tempRoom.ts:
 *   View Channel | Send Messages | Embed Links | Read Message History | Connect | Move Members | Manage Channels | Manage Roles.
 *   (Replaces outdated 285220880 bitmask which omitted Connect/ViewChannel/SendMessages/EmbedLinks/ReadMessageHistory.)
 *
 * SyncInk Radio (`277028555776`) — verified against D:\SyncInkRadio cogs:
 *   View Channel | Send Messages | Embed Links | Connect | Speak | Use Application Commands | Send Messages in Threads.
 */
export const TICKET_LEAST_PRIVILEGE_PERMS = botInvites.ticket.permissions;
export const VOICE_LEAST_PRIVILEGE_PERMS = botInvites.voice.permissions;
export const RADIO_LEAST_PRIVILEGE_PERMS = botInvites.radio.permissions;

/** Official SyncInk support/community Discord server invite (single source of truth). */
export const SUPPORT_SERVER_INVITE_URL = "https://discord.gg/PmxfJwmQuB";

export const SYNCINK_INVITE_URLS = {
  ticket: botInvites.ticket.url,
  voice: botInvites.voice.url,
  radio: botInvites.radio.url,
} as const;
