// Automod for Support Desk chat messages from non-staff users.
// Staff/owner messages are exempt. Every block returns a clear reason the
// UI shows to the sender — messages are never silently dropped.

export interface AutomodResult {
  allowed: boolean;
  reason?: string;
  code?: string;
  /** Explicit/abuse violations count toward the strike limit. */
  strike?: boolean;
}

const BLOCKED_WORDS = [
  "fuck",
  "fucking",
  "motherfucker",
  "shit",
  "bitch",
  "bastard",
  "asshole",
  "dickhead",
  "pussy",
  "whore",
  "slut",
  "nigger",
  "nigga",
  "faggot",
  "bhenchod",
  "madarchod",
  "chutiya",
  "gaandu",
  "randi",
];

function normalizeForFilter(text: string): string {
  return text
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/[!1|]/g, "i")
    .replace(/0/g, "o")
    .replace(/\$/g, "s")
    .replace(/3/g, "e")
    .replace(/(.)\1{2,}/g, "$1$1");
}

function containsBlockedWord(text: string): boolean {
  const normalized = normalizeForFilter(text);
  const words = normalized.split(/[^a-z]+/).filter(Boolean);
  const wordSet = new Set(words);
  // Also catch spaced-out abuse like "f u c k".
  const squashed = words.join("");
  return BLOCKED_WORDS.some(
    (w) => wordSet.has(w) || (w.length >= 5 && squashed.includes(w))
  );
}

// Adult sites + their CDN hosts. Matched against the host of every URL
// in the message (subdomains included), so imgres/redirect wrappers
// pointing at these hosts are caught too.
const ADULT_DOMAINS = [
  "pornhub.com", "pornhub.net", "ypncdn.com", "phncdn.com",
  "xvideos.com", "xnxx.com", "xhamster.com", "redtube.com",
  "youporn.com", "onlyfans.com", "fansly.com", "chaturbate.com",
  "stripchat.com", "livejasmin.com", "brazzers.com", "bangbros.com",
  "spankbang.com", "eporner.com", "tnaflix.com", "motherless.com",
  "rule34.xxx", "e621.net", "nhentai.net", "hanime.tv",
  "porn.com", "sex.com", "adultfriendfinder.com", "fetlife.com",
];

const EXPLICIT_URL_KEYWORD =
  /(porn|xxx|nsfw|hentai|onlyfans|nudes?|sexvideo|adultvideo)/i;

function containsExplicitLink(text: string): boolean {
  const lower = text.toLowerCase();
  // Host match anywhere in text (covers bare domains and URL params
  // like Google imgres links embedding an adult CDN URL).
  for (const domain of ADULT_DOMAINS) {
    if (lower.includes(domain)) return true;
  }
  const urls = text.match(URL_REGEX) || [];
  return urls.some((u) => EXPLICIT_URL_KEYWORD.test(u));
}

const URL_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
const INVITE_REGEX =
  /(discord\.gg\/|discord(?:app)?\.com\/invite\/|discord\.com\/invite\/)/i;
const SHORTENER_REGEX =
  /(bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|shorturl\.at)\//i;

export function checkAutomod(input: {
  message: string;
  recentUserMessages: { message: string; created_at: string }[];
  now?: number;
}): AutomodResult {
  const text = (input.message || "").trim();
  if (!text) return { allowed: true };
  const now = input.now ?? Date.now();

  // Mass mentions
  if (/@(everyone|here)\b/i.test(text)) {
    return {
      allowed: false,
      code: "mass_mention",
      reason:
        "Mass mentions (@everyone / @here) are not allowed in support chat. Please remove the mention and try again.",
    };
  }

  // Explicit links — blocked and counted as a strike.
  if (containsExplicitLink(text)) {
    return {
      allowed: false,
      code: "explicit_link",
      strike: true,
      reason:
        "Explicit content links are not allowed in support chat. This violation has been recorded as a strike.",
    };
  }

  // Profanity / abuse
  if (containsBlockedWord(text)) {
    return {
      allowed: false,
      code: "profanity",
      strike: true,
      reason:
        "Your message was blocked by automod for abusive language. Please keep the conversation respectful and try again.",
    };
  }

  // Links: invites and shorteners blocked; more than 2 links blocked.
  // Ordinary links (evidence, screenshots, docs) are allowed.
  if (INVITE_REGEX.test(text)) {
    return {
      allowed: false,
      code: "invite_link",
      reason:
        "Discord invite links are not allowed in support chat. If staff need your server, share the Server ID instead.",
    };
  }
  if (SHORTENER_REGEX.test(text)) {
    return {
      allowed: false,
      code: "shortened_link",
      reason:
        "Shortened links are not allowed in support chat. Please paste the full link instead.",
    };
  }
  const links = text.match(URL_REGEX) || [];
  if (links.length > 2) {
    return {
      allowed: false,
      code: "too_many_links",
      reason:
        "Too many links in one message (maximum 2). Please split them across messages or share only the most relevant link.",
    };
  }

  // Excessive caps (shouting)
  const letters = text.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 20) {
    const caps = letters.replace(/[^A-Z]/g, "").length;
    if (caps / letters.length > 0.8) {
      return {
        allowed: false,
        code: "excessive_caps",
        reason:
          "Your message looks like shouting (too many capital letters). Please rewrite it in normal case.",
      };
    }
  }

  // Repeated identical messages
  const normalizedText = text.toLowerCase().replace(/\s+/g, " ");
  const recent = input.recentUserMessages || [];
  const duplicate = recent.some((m) => {
    const age = now - new Date(m.created_at).getTime();
    return (
      age >= 0 &&
      age <= 10 * 60 * 1000 &&
      (m.message || "").trim().toLowerCase().replace(/\s+/g, " ") ===
        normalizedText
    );
  });
  if (duplicate) {
    return {
      allowed: false,
      code: "duplicate",
      reason:
        "You already sent that exact message recently. Please wait for a reply instead of repeating it.",
    };
  }

  // Flood: burst of user messages in a short window
  const last10s = recent.filter(
    (m) => now - new Date(m.created_at).getTime() <= 10 * 1000
  ).length;
  if (last10s >= 5) {
    return {
      allowed: false,
      code: "flood",
      reason:
        "You are sending messages too quickly. Please wait a few seconds and combine your thoughts into one message.",
    };
  }
  const lastMinute = recent.filter(
    (m) => now - new Date(m.created_at).getTime() <= 60 * 1000
  ).length;
  if (lastMinute >= 10) {
    return {
      allowed: false,
      code: "flood",
      reason:
        "Message limit reached for this minute. Please wait a moment before sending more.",
    };
  }

  return { allowed: true };
}
