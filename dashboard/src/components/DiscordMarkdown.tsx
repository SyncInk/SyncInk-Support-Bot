"use client";

import React, { useEffect, useState } from "react";

/**
 * Safe Discord-flavoured markdown renderer for support chat.
 *
 * Security model: user text is only ever rendered as React text nodes.
 * There is no dangerouslySetInnerHTML anywhere in this file, links are
 * restricted to http(s), and raw HTML in a message (script tags, onerror
 * attributes, javascript: URLs) renders as inert visible text.
 *
 * Legacy data: messages stored before the storage fix were HTML-escaped
 * at write time (e.g. "I&#x27;m", "&lt;@123&gt;"). Entities are decoded
 * exactly once at render so those messages display correctly, while new
 * messages are stored verbatim.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeHtmlEntitiesOnce(input: string): string {
  if (!input || !input.includes("&")) return input || "";
  return input.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]+);/g,
    (whole, body: string) => {
      if (body.startsWith("#x") || body.startsWith("#X")) {
        const code = parseInt(body.slice(2), 16);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : whole;
      }
      if (body.startsWith("#")) {
        const code = parseInt(body.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : whole;
      }
      return NAMED_ENTITIES[body.toLowerCase()] ?? whole;
    }
  );
}

/** Strip a leading emoji/symbol run from legacy system notices. */
export function cleanSystemNotice(input: string): string {
  const decoded = decodeHtmlEntitiesOnce(input || "").trim();
  // Drop a leading emoji/symbol run (legacy notices started with one).
  let i = 0;
  while (i < decoded.length && !/[A-Za-z0-9]/.test(decoded[i])) i++;
  return decoded.slice(i).trim();
}

export interface DiscordMarkdownProps {
  text: string;
  /** Optional id -> display name map for <@id> mentions. */
  mentionNames?: Record<string, string>;
  className?: string;
}

type Ctx = { mentionNames?: Record<string, string>; key: number };
const nextKey = (ctx: Ctx) => `dm-${ctx.key++}`;

/* ---------------- Discord timestamps <t:unix:style> ---------------- */

function formatDiscordTimestamp(unixSeconds: number, style: string): string {
  const date = new Date(unixSeconds * 1000);
  if (Number.isNaN(date.getTime())) return "";
  const time: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
  const timeSec: Intl.DateTimeFormatOptions = { ...time, second: "2-digit" };
  const shortDate: Intl.DateTimeFormatOptions = {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  };
  const longDate: Intl.DateTimeFormatOptions = {
    month: "long",
    day: "numeric",
    year: "numeric",
  };
  switch (style) {
    case "t":
      return date.toLocaleTimeString(undefined, time);
    case "T":
      return date.toLocaleTimeString(undefined, timeSec);
    case "d":
      return date.toLocaleDateString(undefined, shortDate);
    case "D":
      return date.toLocaleDateString(undefined, longDate);
    case "F":
      return `${date.toLocaleDateString(undefined, {
        weekday: "long",
        ...longDate,
      })} ${date.toLocaleTimeString(undefined, time)}`;
    case "R":
      return formatRelative(date.getTime());
    case "f":
    default:
      return `${date.toLocaleDateString(undefined, longDate)} ${date.toLocaleTimeString(
        undefined,
        time
      )}`;
  }
}

function formatRelative(targetMs: number): string {
  const diffSec = Math.round((targetMs - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (abs < 60) return rtf.format(diffSec, "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), "day");
  if (abs < 86400 * 365) return rtf.format(Math.round(diffSec / (86400 * 30)), "month");
  return rtf.format(Math.round(diffSec / (86400 * 365)), "year");
}

function DiscordTimestamp({ unix, style }: { unix: number; style: string }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (style !== "R") return;
    const id = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, [style]);
  const date = new Date(unix * 1000);
  return (
    <time
      dateTime={date.toISOString()}
      title={date.toLocaleString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })}
      className="rounded bg-white/[0.08] px-1 py-px text-[0.92em] font-medium text-slate-100"
    >
      {formatDiscordTimestamp(unix, style)}
    </time>
  );
}

function Spoiler({ children }: { children: React.ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setRevealed(true)}
      title={revealed ? undefined : "Click to reveal spoiler"}
      className={
        revealed
          ? "rounded bg-white/[0.08] px-1 text-left align-baseline"
          : "cursor-pointer rounded bg-slate-600/70 px-1 text-left align-baseline text-transparent select-none [&_*]:invisible"
      }
    >
      {children}
    </button>
  );
}

/* ---------------- Inline parsing ---------------- */

const SAFE_URL = /^https?:\/\/[^\s<>"']+$/i;

function trimUrlPunctuation(url: string): [string, string] {
  let suffix = "";
  while (/[.,;:!?]$/.test(url)) {
    suffix = url.slice(-1) + suffix;
    url = url.slice(0, -1);
  }
  // Drop a closing paren that has no matching opener inside the URL.
  while (url.endsWith(")") && (url.match(/\(/g) || []).length < (url.match(/\)/g) || []).length) {
    suffix = ")" + suffix;
    url = url.slice(0, -1);
  }
  return [url, suffix];
}

const INLINE_PATTERNS: Array<{
  re: RegExp;
  render: (m: RegExpExecArray, ctx: Ctx) => React.ReactNode;
}> = [
  {
    // Escaped markdown character: \* \_ \` etc.
    re: /\\([\\`*_{}[\]()#+\-.!|>~])/,
    render: (m) => m[1],
  },
  {
    // Inline code (single or double backtick)
    re: /``([^`]+)``|`([^`\n]+)`/,
    render: (m, ctx) => (
      <code
        key={nextKey(ctx)}
        className="rounded bg-black/40 px-1 py-px font-mono text-[0.88em] text-slate-100"
      >
        {m[1] ?? m[2]}
      </code>
    ),
  },
  {
    // Spoiler
    re: /\|\|([\s\S]+?)\|\|/,
    render: (m, ctx) => <Spoiler key={nextKey(ctx)}>{parseInline(m[1], ctx)}</Spoiler>,
  },
  {
    // Discord timestamp
    re: /<t:(\d{1,12})(?::([tTdDfFR]))?>/,
    render: (m, ctx) => (
      <DiscordTimestamp key={nextKey(ctx)} unix={parseInt(m[1], 10)} style={m[2] || "f"} />
    ),
  },
  {
    // Custom emoji <:name:id> / <a:name:id>
    re: /<(a)?:([A-Za-z0-9_]{2,32}):(\d{5,25})>/,
    render: (m, ctx) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={nextKey(ctx)}
        src={`https://cdn.discordapp.com/emojis/${m[3]}.${m[1] ? "gif" : "png"}?size=48`}
        alt={`:${m[2]}:`}
        title={`:${m[2]}:`}
        loading="lazy"
        className="inline-block h-[1.35em] w-[1.35em] align-[-0.3em] object-contain"
      />
    ),
  },
  {
    // Mentions <@id> <@!id> <@&id> <#id>
    re: /<(@!|@&|@|#)(\d{5,25})>/,
    render: (m, ctx) => {
      const kind = m[1];
      const id = m[2];
      const known = ctx.mentionNames?.[id];
      const label =
        kind === "#"
          ? `#${known || "channel"}`
          : kind === "@&"
          ? `@${known || "role"}`
          : `@${known || "member"}`;
      return (
        <span
          key={nextKey(ctx)}
          title={id}
          className="rounded bg-violet-500/25 px-1 py-px font-medium text-violet-100"
        >
          {label}
        </span>
      );
    },
  },
  {
    // Masked link [text](url) — http(s) only, anything else stays text.
    re: /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/,
    render: (m, ctx) =>
      SAFE_URL.test(m[2]) ? (
        <a
          key={nextKey(ctx)}
          href={m[2]}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="font-medium text-sky-300 underline decoration-sky-300/40 underline-offset-2 hover:decoration-sky-300"
        >
          {parseInline(m[1], ctx)}
        </a>
      ) : (
        m[0]
      ),
  },
  {
    // Bare URL
    re: /https?:\/\/[^\s<>"']+/,
    render: (m, ctx) => {
      const [url, suffix] = trimUrlPunctuation(m[0]);
      return (
        <React.Fragment key={nextKey(ctx)}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="break-all font-medium text-sky-300 underline decoration-sky-300/40 underline-offset-2 hover:decoration-sky-300"
          >
            {url}
          </a>
          {suffix}
        </React.Fragment>
      );
    },
  },
  {
    // Bold + italic
    re: /\*\*\*([\s\S]+?)\*\*\*/,
    render: (m, ctx) => (
      <strong key={nextKey(ctx)} className="font-bold">
        <em>{parseInline(m[1], ctx)}</em>
      </strong>
    ),
  },
  {
    // Bold
    re: /\*\*([\s\S]+?)\*\*/,
    render: (m, ctx) => (
      <strong key={nextKey(ctx)} className="font-bold text-inherit">
        {parseInline(m[1], ctx)}
      </strong>
    ),
  },
  {
    // Underline
    re: /__([\s\S]+?)__/,
    render: (m, ctx) => (
      <span key={nextKey(ctx)} className="underline underline-offset-2">
        {parseInline(m[1], ctx)}
      </span>
    ),
  },
  {
    // Strikethrough
    re: /~~([\s\S]+?)~~/,
    render: (m, ctx) => (
      <s key={nextKey(ctx)} className="opacity-80">
        {parseInline(m[1], ctx)}
      </s>
    ),
  },
  {
    // Italic with *
    re: /\*([^*\n]+?)\*/,
    render: (m, ctx) => <em key={nextKey(ctx)}>{parseInline(m[1], ctx)}</em>,
  },
  {
    // Italic with _ (word-boundary guarded so snake_case stays intact)
    re: /(^|[^A-Za-z0-9_])_([^_\n]+?)_(?![A-Za-z0-9])/,
    render: (m, ctx) => (
      <React.Fragment key={nextKey(ctx)}>
        {m[1]}
        <em>{parseInline(m[2], ctx)}</em>
      </React.Fragment>
    ),
  },
];

function parseInline(text: string, ctx: Ctx): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let rest = text;
  let guard = 0;
  while (rest.length > 0 && guard++ < 500) {
    let best: { index: number; match: RegExpExecArray; pattern: (typeof INLINE_PATTERNS)[number] } | null =
      null;
    for (const pattern of INLINE_PATTERNS) {
      const match = pattern.re.exec(rest);
      if (match && (best === null || match.index < best.index)) {
        best = { index: match.index, match, pattern };
        if (match.index === 0) break;
      }
    }
    if (!best) {
      out.push(rest);
      break;
    }
    if (best.index > 0) out.push(rest.slice(0, best.index));
    out.push(best.pattern.render(best.match, ctx));
    rest = rest.slice(best.index + best.match[0].length);
  }
  if (rest.length > 0 && guard >= 500) out.push(rest);
  return out;
}

/* ---------------- Block parsing ---------------- */

function renderBlocks(text: string, ctx: Ctx): React.ReactNode[] {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // closing fence (or EOF)
      blocks.push(
        <pre
          key={nextKey(ctx)}
          className="my-1.5 overflow-x-auto rounded-lg border border-white/10 bg-black/50 p-3 font-mono text-[0.85em] leading-relaxed text-slate-100"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    // Blockquote: >>> rest-of-message, or consecutive > lines
    if (/^>>>\s?/.test(line)) {
      const quoted = [line.replace(/^>>>\s?/, ""), ...lines.slice(i + 1)].join("\n");
      blocks.push(
        <blockquote
          key={nextKey(ctx)}
          className="my-1 border-l-[3px] border-white/25 pl-3 text-slate-200"
        >
          {renderBlocks(quoted, ctx)}
        </blockquote>
      );
      break;
    }
    if (/^>\s?/.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoted.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={nextKey(ctx)}
          className="my-1 border-l-[3px] border-white/25 pl-3 text-slate-200"
        >
          {renderBlocks(quoted.join("\n"), ctx)}
        </blockquote>
      );
      continue;
    }

    // Headings
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const cls =
        level === 1
          ? "text-[1.35em] font-bold leading-snug"
          : level === 2
          ? "text-[1.2em] font-bold leading-snug"
          : "text-[1.05em] font-semibold leading-snug";
      blocks.push(
        <div key={nextKey(ctx)} className={`${cls} my-1 text-white`}>
          {parseInline(heading[2], ctx)}
        </div>
      );
      i++;
      continue;
    }

    // Subtext -# (Discord small text)
    const subtext = line.match(/^-#\s+(.+)$/);
    if (subtext) {
      blocks.push(
        <div key={nextKey(ctx)} className="text-[0.82em] text-slate-400">
          {parseInline(subtext[1], ctx)}
        </div>
      );
      i++;
      continue;
    }

    // Lists (unordered -, *, • and ordered 1.)
    if (/^\s*(?:[-*•]|\d{1,3}[.)])\s+/.test(line)) {
      const ordered = /^\s*\d{1,3}[.)]\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*(?:[-*•]|\d{1,3}[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*(?:[-*•]|\d{1,3}[.)])\s+/, ""));
        i++;
      }
      const ListTag = ordered ? "ol" : "ul";
      blocks.push(
        <ListTag
          key={nextKey(ctx)}
          className={`my-1 space-y-0.5 pl-5 ${ordered ? "list-decimal" : "list-disc"}`}
        >
          {items.map((item) => (
            <li key={nextKey(ctx)}>{parseInline(item, ctx)}</li>
          ))}
        </ListTag>
      );
      continue;
    }

    // Plain paragraph: gather until a blank line or a block starter.
    const para: string[] = [];
    while (i < lines.length) {
      const l = lines[i];
      if (
        l.trim() === "" ||
        /^```/.test(l) ||
        /^>/.test(l) ||
        /^#{1,3}\s+/.test(l) ||
        /^-#\s+/.test(l) ||
        /^\s*(?:[-*•]|\d{1,3}[.)])\s+/.test(l)
      ) {
        break;
      }
      para.push(l);
      i++;
    }
    if (para.length > 0) {
      blocks.push(
        <div key={nextKey(ctx)} className="whitespace-pre-wrap break-words">
          {para.map((l, idx) => (
            <React.Fragment key={nextKey(ctx)}>
              {idx > 0 && "\n"}
              {parseInline(l, ctx)}
            </React.Fragment>
          ))}
        </div>
      );
    } else {
      i++; // blank line
    }
  }

  return blocks;
}

export default function DiscordMarkdown({ text, mentionNames, className }: DiscordMarkdownProps) {
  const decoded = decodeHtmlEntitiesOnce(text || "");
  const ctx: Ctx = { mentionNames, key: 0 };
  return <div className={className}>{renderBlocks(decoded, ctx)}</div>;
}
