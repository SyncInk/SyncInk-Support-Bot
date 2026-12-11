/**
 * Official Bot OAuth2 Invite Links
 *
 * SyncInk Radio (`277028555776`) — verified against D:\SyncInkRadio cogs:
 * - View Channel             (1n << 10n = 1024)
 * - Send Messages            (1n << 11n = 2048)
 * - Embed Links              (1n << 14n = 16384)
 * - Connect                  (1n << 20n = 1048576)
 * - Speak                    (1n << 21n = 2097152)
 * - Use Application Commands (1n << 31n = 2147483648)
 * - Send Messages in Threads (1n << 38n = 274877906944) — required by @commands.command prefix handlers (`ctx.send`) inside Discord threads
 *   Total = 277028555776 (Read Message History & Use External Emojis omitted: zero .reply()/history() calls and App Emojis synced natively via Discord REST API)
 */
export const RADIO_LEAST_PRIVILEGE_PERMS = "277028555776";

export const SYNCINK_INVITE_URLS = {
  ticket:
    "https://discord.com/oauth2/authorize?client_id=1513075101992747158&permissions=361046068240&integration_type=0&scope=bot+applications.commands",
  voice:
    "https://discord.com/oauth2/authorize?client_id=1516578887109181520&permissions=285220880&integration_type=0&scope=bot+applications.commands",
  radio: `https://discord.com/oauth2/authorize?client_id=1500567606648897819&permissions=${RADIO_LEAST_PRIVILEGE_PERMS}&scope=bot%20applications.commands`,
} as const;
