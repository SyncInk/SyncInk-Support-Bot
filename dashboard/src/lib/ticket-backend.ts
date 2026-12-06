/**
 * Public base URL for the SyncInk Ticket Bot backend API (served via Cloudflare Tunnel).
 */
export const TICKET_BACKEND_PUBLIC_URL = (
  process.env.NEXT_PUBLIC_TICKET_BOT_API_URL || "https://ticket.syncink.site"
).replace(/\/+$/, "");

/**
 * Server-side base URL used by /api/tickets proxy routes.
 */
export const TICKET_BACKEND_SERVER_URL = (
  process.env.TICKET_BOT_API_URL || TICKET_BACKEND_PUBLIC_URL
).replace(/\/+$/, "");
