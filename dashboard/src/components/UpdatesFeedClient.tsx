"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Image from "next/image";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import {
  Sparkles,
  Zap,
  Shield,
  Bug,
  Search,
  Calendar,
  GitCommit,
  Layers,
  Filter,
  CheckCircle2,
  Radio,
  MessageSquare,
  Bookmark,
  Activity,
  Boxes,
  Link2,
  Check,
  ChevronDown,
  ChevronsUpDown,
  X,
  ArrowUp,
  Share2,
  Copy,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { spring, ease, transition } from "@/lib/motion-tokens";
import { LiquidGlass, LiquidButton, LiquidCluster } from "@/components/liquid/LiquidSurface";
import { getLocalEmojiUrl } from "@/lib/custom-emojis";
import type { ChangelogCommit, CuratedRelease, UpdatesFeedPayload } from "@/lib/updates-data";

// Products only — audience tags (Higher Administrators, Boosters) are not
// products and confused the filter row; those releases still appear under
// "All products" and their other product tags.
const PRODUCT_FILTERS = [
  "ALL",
  "Ticket Bot",
  "Voice Bot",
  "SyncInk Radio",
  "Audia AI",
  "Support Bot",
  "Platform",
] as const;

const CATEGORY_FILTERS = [
  { id: "ALL", label: "All" },
  { id: "features", label: "Features" },
  { id: "improvements", label: "Improvements" },
  { id: "fixes", label: "Fixes" },
] as const;

const BADGE_STYLES: Record<string, { bg: string; border: string; text: string }> = {
  "AUDIA AI V1.0": {
    bg: "bg-purple-500/15",
    border: "border-purple-400/30",
    text: "text-purple-200",
  },
  "AUDIA AI": {
    bg: "bg-purple-500/15",
    border: "border-purple-400/30",
    text: "text-purple-200",
  },
  "AI DJ": {
    bg: "bg-purple-500/15",
    border: "border-purple-400/30",
    text: "text-purple-200",
  },
  "ADMIN & BOOSTERS": {
    bg: "bg-fuchsia-500/15",
    border: "border-fuchsia-400/30",
    text: "text-fuchsia-200",
  },
  LATEST: {
    bg: "bg-brand-500/15",
    border: "border-brand-400/30",
    text: "text-brand-200",
  },
  SECURITY: {
    bg: "bg-emerald-500/15",
    border: "border-emerald-400/30",
    text: "text-emerald-200",
  },
  FEATURE: {
    bg: "bg-cyan-500/15",
    border: "border-cyan-400/30",
    text: "text-cyan-200",
  },
  MAJOR: {
    bg: "bg-indigo-500/15",
    border: "border-indigo-400/30",
    text: "text-indigo-200",
  },
  STABLE: {
    bg: "bg-white/[0.05]",
    border: "border-white/[0.12]",
    text: "text-slate-200",
  },
};

const PRODUCT_ICONS: Record<string, React.ElementType> = {
  "Support Bot": Shield,
  "Higher Administrators": Shield,
  Boosters: Sparkles,
  "SyncInk Radio": Radio,
  "Audia AI": Sparkles,
  Radio: Radio,
  "Ticket Bot": MessageSquare,
  "Voice Bot": Radio,
  Platform: Boxes,
  Dashboard: Layers,
};

const CHANNEL_NAME_MAP: Record<string, string> = {
  "1520460587522330634": "guides",
  "1520460624864350218": "faq",
  "1520460764937322566": "support-tickets",
  "1520460808499363840": "support-chat",
  "1520461481857122485": "general",
  "1546548728721178724": "feature-request",
  "1520749466330857492": "music-commands",
  "1558585414829211668": "booster-perks",
  "1558589470469525504": "vip-support",
  "1539301185423413398": "developer-apply",
  "1539319001673367604": "staff-apply",
  "1544361954574073916": "ask-ai",
  "1541796896199417906": "incident-recovery",
};

function getReleaseSlug(version: string): string {
  return `release-${String(version).toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
}

function formatRelativeDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const diffMs = Date.now() - d.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function renderInlineFragment(text: string): React.ReactNode {
  if (!text) return null;

  const tokenRegex =
    /(\[.*?\]\(https?:\/\/[^\s)]+\)|<#[0-9]+>|<(?:a)?:[a-zA-Z0-9_~-]+:[0-9]+>|`[^`]+`|\*\*.*?\*\*)/g;

  const parts = text.split(tokenRegex);

  return parts.map((part, pIdx) => {
    if (!part) return null;

    const linkMatch = part.match(/^\[(.*?)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      const label = linkMatch[1];
      const url = linkMatch[2];
      return (
        <a
          key={`link-${pIdx}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-300 hover:text-brand-100 underline underline-offset-2 font-medium transition-colors inline-flex items-center gap-0.5 mx-0.5 break-words"
        >
          {renderInlineFragment(label)}
        </a>
      );
    }

    const chMatch = part.match(/^<#([0-9]+)>$/);
    if (chMatch) {
      const id = chMatch[1];
      const channelName = CHANNEL_NAME_MAP[id] || `channel-${id.slice(-4)}`;
      const discordUrl = `https://discord.com/channels/1520457643842342912/${id}`;

      return (
        <a
          key={`ch-${id}-${pIdx}`}
          href={discordUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Open #${channelName} in Discord`}
          className="inline-flex items-center px-1.5 py-0.5 rounded bg-brand-500/15 hover:bg-brand-500/25 text-brand-200 hover:text-white font-mono text-[11px] font-medium border border-brand-400/25 transition-colors mx-0.5 align-middle select-none"
        >
          #{channelName}
        </a>
      );
    }

    const emojiMatch = part.match(/^<(a)?:([a-zA-Z0-9_~-]+):([0-9]+)>$/);
    if (emojiMatch) {
      const isAnimated = emojiMatch[1] === "a";
      const name = emojiMatch[2];
      const id = emojiMatch[3];
      const src = getLocalEmojiUrl(id, isAnimated);

      return (
        <Image
          key={`emoji-${id}-${pIdx}`}
          src={src}
          alt={name.replace(/_/g, " ")}
          title={`:${name}:`}
          width={18}
          height={18}
          unoptimized={isAnimated}
          className="inline-block w-4 h-4 sm:w-[18px] sm:h-[18px] align-middle mx-0.5 object-contain select-none"
        />
      );
    }

    const codeMatch = part.match(/^`([^`]+)`$/);
    if (codeMatch) {
      return (
        <code
          key={`code-${pIdx}`}
          className="px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-200 border border-white/[0.1] font-mono text-[12px] mx-0.5 align-middle break-words"
        >
          {codeMatch[1]}
        </code>
      );
    }

    const boldMatch = part.match(/^\*\*(.*?)\*\*$/);
    if (boldMatch) {
      return (
        <strong key={`bold-${pIdx}`} className="text-white font-semibold">
          {renderInlineFragment(boldMatch[1])}
        </strong>
      );
    }

    return part;
  });
}

function renderFormattedContent(content: string): React.ReactNode {
  if (!content) return null;

  const lines = content.split("\n");
  if (lines.length === 1) {
    return renderInlineFragment(lines[0]);
  }

  return (
    <div className="space-y-1.5">
      {lines.map((line, lIdx) => (
        <div key={`line-${lIdx}`} className={lIdx > 0 ? "pl-2.5 sm:pl-3 text-slate-300" : ""}>
          {renderInlineFragment(line)}
        </div>
      ))}
    </div>
  );
}

function ProductBadgeIcon({ product }: { product: string }) {
  if (product === "SyncInk Radio") {
    return (
      <Image
        src="/radio-logo.png"
        alt="SyncInk Radio icon"
        width={14}
        height={14}
        className="w-3.5 h-3.5 rounded object-contain shrink-0"
      />
    );
  }
  if (product === "Audia AI") {
    return (
      <Image
        src="/audia-symbol.png"
        alt="Audia AI icon"
        width={14}
        height={14}
        className="w-3.5 h-3.5 object-contain shrink-0"
      />
    );
  }
  const Icon = PRODUCT_ICONS[product] || Boxes;
  return <Icon className="w-3 h-3 text-brand-300 shrink-0" />;
}

function ReleaseCard({
  release,
  slug,
  isLatest,
  isExpanded,
  isTarget,
  copiedSlug,
  activeSection,
  onToggleExpand,
  onShare,
  onSelectSection,
  onFilterProduct,
}: {
  release: CuratedRelease;
  slug: string;
  isLatest: boolean;
  isExpanded: boolean;
  isTarget: boolean;
  copiedSlug: string | null;
  activeSection: "all" | "features" | "improvements" | "fixes";
  onToggleExpand: (slug: string) => void;
  onShare: (slug: string, release: CuratedRelease) => void;
  onSelectSection: (slug: string, section: "all" | "features" | "improvements" | "fixes") => void;
  onFilterProduct: (prod: string) => void;
}) {
  const badgeStyle = BADGE_STYLES[release.badge.toUpperCase()] || BADGE_STYLES.STABLE;
  const featCount = release.features?.length || 0;
  const impCount = release.improvements?.length || 0;
  const fixCount = release.fixes?.length || 0;
  const totalChanges = featCount + impCount + fixCount;

  const availableSections = [
    { id: "all" as const, label: "All", count: totalChanges },
    ...(featCount > 0 ? [{ id: "features" as const, label: "Features", count: featCount }] : []),
    ...(impCount > 0
      ? [{ id: "improvements" as const, label: "Improvements", count: impCount }]
      : []),
    ...(fixCount > 0 ? [{ id: "fixes" as const, label: "Fixes", count: fixCount }] : []),
  ];

  const showFeatures = featCount > 0 && (activeSection === "all" || activeSection === "features");
  const showImprovements =
    impCount > 0 && (activeSection === "all" || activeSection === "improvements");
  const showFixes = fixCount > 0 && (activeSection === "all" || activeSection === "fixes");

  return (
    <motion.article
      id={slug}
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={transition.enter}
      className="relative sm:pl-7 group scroll-mt-32 lg:scroll-mt-24"
    >
      <div
        className={`hidden sm:flex absolute left-[2px] top-6 w-3 h-3 rounded-full border-2 items-center justify-center z-10 transition-colors ${
          isLatest
            ? "bg-emerald-400 border-[#060812] ring-4 ring-emerald-500/15"
            : isExpanded || isTarget
            ? "bg-brand-500 border-[#060812] ring-4 ring-brand-500/15"
            : "bg-[#1a2033] border-[#060812] group-hover:bg-slate-400"
        }`}
      />

      <LiquidGlass
        variant={isExpanded || isTarget ? "elevated" : "surface"}
        accent={isTarget ? "purple" : "neutral"}
        className={`rounded-2xl overflow-hidden transition-all duration-200 ${
          isTarget ? "border-brand-300/50 ring-1 ring-brand-300/30" : ""
        }`}
      >
        {/* Plain container (not role=button): it contains real buttons, and
            nesting interactive elements breaks keyboard/screen-reader use.
            Mouse users can click anywhere; keyboard users use the chevron
            toggle below, which carries aria-expanded/aria-controls. */}
        <div
          onClick={() => onToggleExpand(slug)}
          className="relative z-10 p-4 sm:p-6 cursor-pointer select-none rounded-t-xl lg-crisp-text"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-base sm:text-xl font-mono font-semibold text-white tracking-tight tabular-nums">
                {release.version}
              </span>

              {release.badge?.toUpperCase() !== "LATEST" && (
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-mono font-medium border ${badgeStyle.bg} ${badgeStyle.border} ${badgeStyle.text}`}
                >
                  {release.badge}
                </span>
              )}

              {isLatest && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Latest
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-xs font-mono text-text-lo tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-text-lo" />
                {release.release_date}
              </span>
            </div>

            <div
              className="flex items-center gap-1.5 shrink-0"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onShare(slug, release)}
                className="motion-btn-smooth min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-slate-200 hover:text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 touch-manipulation"
                title="Share direct link to this update"
              >
                {copiedSlug === slug ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden sm:inline text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-slate-300 sm:hidden" />
                    <Link2 className="w-3.5 h-3.5 text-slate-300 hidden sm:inline" />
                    <span className="hidden sm:inline">Share</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleExpand(slug)}
                aria-expanded={isExpanded}
                aria-controls={`${slug}-body`}
                aria-label={isExpanded ? "Collapse release notes" : "Expand release notes"}
                className="motion-btn-smooth min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] px-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-slate-200 hover:text-white inline-flex items-center justify-center touch-manipulation"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isExpanded ? "rotate-180 text-white" : "text-slate-300"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-1.5 min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-text-hi leading-snug break-words">
              {renderFormattedContent(release.title)}
            </h2>
            <div className="text-xs sm:text-sm text-text-mid leading-relaxed break-words">
              {renderFormattedContent(release.summary)}
            </div>
          </div>

          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div
              className="flex flex-wrap items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              {release.products.map((prod) => (
                <button
                  key={prod}
                  type="button"
                  onClick={() => onFilterProduct(prod)}
                  title={`Filter updates by ${prod}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.09] text-[11px] font-medium text-slate-200 hover:text-white transition-colors touch-manipulation"
                >
                  <ProductBadgeIcon product={prod} />
                  <span>{prod}</span>
                </button>
              ))}
            </div>

            {!isExpanded && totalChanges > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-text-lo tabular-nums">
                {featCount > 0 && <span className="text-cyan-300">{featCount} features</span>}
                {impCount > 0 && <span className="text-brand-200">{impCount} {impCount === 1 ? "improvement" : "improvements"}</span>}
                {fixCount > 0 && <span className="text-emerald-300">{fixCount} {fixCount === 1 ? "fix" : "fixes"}</span>}
                <span className="text-slate-200 underline underline-offset-2 ml-1">Tap to read</span>
              </div>
            )}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              key="body"
              id={`${slug}-body`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={spring.liquid}
              className="overflow-hidden border-t border-white/[0.08] relative z-10"
            >
              <div className="p-4 sm:p-6 bg-black/20 space-y-5">
                {availableSections.length > 2 && (
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                    {availableSections.map((sec) => {
                      const isActive = activeSection === sec.id;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => onSelectSection(slug, sec.id)}
                          className={`relative shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors touch-manipulation flex items-center gap-1.5 ${
                            isActive
                              ? "text-white"
                              : "text-text-mid hover:text-white hover:bg-white/[0.04]"
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId={`card-sec-${slug}`}
                              transition={spring.snappy}
                              className="absolute inset-0 rounded-lg bg-brand-500/25 border border-brand-300/35"
                            />
                          )}
                          <span className="relative z-10">{sec.label}</span>
                          <span className="relative z-10 text-[10px] font-mono text-text-lo tabular-nums">
                            {sec.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-5">
                  {showFeatures && (
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 sm:p-5">
                      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5 mb-3">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>New features ({featCount})</span>
                      </h3>
                      <ul className="space-y-2.5">
                        {release.features.map((feat, idx) => (
                          <li
                            key={idx}
                            className="text-xs sm:text-sm text-text-mid leading-relaxed pl-3.5 relative break-words min-w-0 before:content-[''] before:w-1.5 before:h-1.5 before:bg-cyan-400 before:rounded-full before:absolute before:left-0 before:top-2"
                          >
                            {renderFormattedContent(feat)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {showImprovements && (
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 sm:p-5">
                      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-brand-200 flex items-center gap-1.5 mb-3">
                        <Zap className="w-3.5 h-3.5" />
                        <span>Improvements ({impCount})</span>
                      </h3>
                      <ul className="space-y-2">
                        {release.improvements.map((imp, idx) => (
                          <li
                            key={idx}
                            className="text-xs sm:text-sm text-text-mid leading-relaxed pl-3.5 relative break-words min-w-0 before:content-[''] before:w-1.5 before:h-1.5 before:bg-brand-300 before:rounded-full before:absolute before:left-0 before:top-2"
                          >
                            {renderFormattedContent(imp)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {showFixes && (
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 sm:p-5">
                      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5 mb-3">
                        <Bug className="w-3.5 h-3.5" />
                        <span>Fixes &amp; security ({fixCount})</span>
                      </h3>
                      <ul className="space-y-2">
                        {release.fixes.map((fix, idx) => (
                          <li
                            key={idx}
                            className="text-xs sm:text-sm text-text-mid leading-relaxed pl-3.5 relative break-words min-w-0 before:content-[''] before:w-1.5 before:h-1.5 before:bg-emerald-400 before:rounded-full before:absolute before:left-0 before:top-2"
                          >
                            {renderFormattedContent(fix)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </LiquidGlass>
    </motion.article>
  );
}

export function UpdatesFeedClient({
  initialData,
}: {
  initialData: UpdatesFeedPayload;
}) {
  const [activeTab, setActiveTab] = useState<"curated" | "commits">("curated");
  const [releases, setReleases] = useState<CuratedRelease[]>(initialData.releases);
  const [commits, setCommits] = useState<ChangelogCommit[]>(initialData.commits);
  const [commitsUnavailable, setCommitsUnavailable] = useState<boolean>(
    initialData.commitsUnavailable
  );
  const [fetchedAt, setFetchedAt] = useState<string>(initialData.fetchedAt);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedProduct, setSelectedProduct] = useState<string>("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const [expandedSlugs, setExpandedSlugs] = useState<Set<string>>(() => {
    if (initialData.releases.length > 0) {
      return new Set([getReleaseSlug(initialData.releases[0].version)]);
    }
    return new Set();
  });
  const [sectionBySlug, setSectionBySlug] = useState<
    Record<string, "all" | "features" | "improvements" | "fixes">
  >({});
  const [expandedCommits, setExpandedCommits] = useState<Set<string>>(new Set());

  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [copiedSha, setCopiedSha] = useState<string | null>(null);
  const [highlightedSlug, setHighlightedSlug] = useState<string | null>(null);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const res = await fetch("/api/updates");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: UpdatesFeedPayload = await res.json();
      setReleases(data.releases || []);
      setCommits(data.commits || []);
      setCommitsUnavailable(Boolean(data.commitsUnavailable));
      if (data.fetchedAt) setFetchedAt(data.fetchedAt);
    } catch {
      setRefreshError("Could not refresh changelog telemetry. Showing latest cached snapshot.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    function onScroll() {
      setShowBackToTop(window.scrollY > 420);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || releases.length === 0) return;

    function handleHashScroll() {
      const hash = window.location.hash.replace("#", "");
      if (!hash) return;

      const matched = releases.find(
        (r) => getReleaseSlug(r.version) === hash || r.version === hash
      );
      const targetSlug = matched ? getReleaseSlug(matched.version) : hash;

      setHighlightedSlug(targetSlug);
      setActiveTab("curated");
      setExpandedSlugs((prev) => new Set(prev).add(targetSlug));

      setTimeout(() => {
        const el = document.getElementById(targetSlug);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 280);
    }

    handleHashScroll();
    window.addEventListener("hashchange", handleHashScroll);
    return () => window.removeEventListener("hashchange", handleHashScroll);
  }, [releases]);

  const jumpToRelease = useCallback((version: string) => {
    const slug = getReleaseSlug(version);
    setActiveTab("curated");
    setHighlightedSlug(slug);
    setExpandedSlugs((prev) => new Set(prev).add(slug));
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${slug}`);
      setTimeout(() => {
        const el = document.getElementById(slug);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    }
  }, []);

  const handleToggleExpand = useCallback((slug: string) => {
    setExpandedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }, []);

  const handleSelectSection = useCallback(
    (slug: string, sec: "all" | "features" | "improvements" | "fixes") => {
      setSectionBySlug((prev) => ({ ...prev, [slug]: sec }));
    },
    []
  );

  const handleShareRelease = useCallback(async (slug: string, release: CuratedRelease) => {
    if (typeof window === "undefined") return;
    const shareUrl = `${window.location.origin}/updates#${slug}`;
    window.history.replaceState(null, "", `#${slug}`);
    setHighlightedSlug(slug);

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      window.innerWidth < 640
    ) {
      try {
        await navigator.share({
          title: `SyncInk ${release.version}`,
          text: release.summary.slice(0, 140),
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }

    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedSlug(slug);
    setTimeout(() => {
      setCopiedSlug((prev) => (prev === slug ? null : prev));
    }, 2200);
  }, []);

  const handleCopySha = useCallback((sha: string) => {
    navigator.clipboard?.writeText(sha).catch(() => {});
    setCopiedSha(sha);
    setTimeout(() => {
      setCopiedSha((prev) => (prev === sha ? null : prev));
    }, 1800);
  }, []);

  const filteredReleases = useMemo(() => {
    return releases.filter((release) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        release.version.toLowerCase().includes(q) ||
        release.title.toLowerCase().includes(q) ||
        release.summary.toLowerCase().includes(q) ||
        release.features.some((f) => f.toLowerCase().includes(q)) ||
        release.improvements.some((i) => i.toLowerCase().includes(q)) ||
        release.fixes.some((fx) => fx.toLowerCase().includes(q));

      const matchesProduct =
        selectedProduct === "ALL" ||
        release.products.some((p) => p.toLowerCase().includes(selectedProduct.toLowerCase()));

      const matchesCategory =
        selectedCategory === "ALL" ||
        (selectedCategory === "features" && release.features.length > 0) ||
        (selectedCategory === "improvements" && release.improvements.length > 0) ||
        (selectedCategory === "fixes" && release.fixes.length > 0);

      return matchesSearch && matchesProduct && matchesCategory;
    });
  }, [releases, searchQuery, selectedProduct, selectedCategory]);

  useEffect(() => {
    if (selectedCategory === "ALL") {
      setSectionBySlug({});
    } else {
      const mapped = selectedCategory as "features" | "improvements" | "fixes";
      setSectionBySlug((prev) => {
        const next = { ...prev };
        releases.forEach((r) => {
          next[getReleaseSlug(r.version)] = mapped;
        });
        return next;
      });
    }
  }, [selectedCategory, releases]);

  const filteredCommits = useMemo(() => {
    const productKeywordMap: Record<string, string[]> = {
      "support bot": ["support", "security"],
      "ticket bot": ["ticket"],
      "voice bot": ["voice"],
      "syncink radio": ["radio"],
      "audia ai": ["audia"],
    };

    return commits.filter((c) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        c.message.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.botName.toLowerCase().includes(q) ||
        c.author.toLowerCase().includes(q);

      const selLow = selectedProduct.toLowerCase();
      const botLow = c.botName.toLowerCase();
      const keywords = productKeywordMap[selLow];
      const matchesProduct =
        selectedProduct === "ALL" ||
        botLow.includes(selLow) ||
        (keywords ? keywords.some((kw) => botLow.includes(kw)) : false);

      return matchesSearch && matchesProduct;
    });
  }, [commits, searchQuery, selectedProduct]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedProduct !== "ALL" ||
    (activeTab === "curated" && selectedCategory !== "ALL");

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedProduct("ALL");
    setSelectedCategory("ALL");
  };

  const allFilteredExpanded =
    filteredReleases.length > 0 &&
    filteredReleases.every((r) => expandedSlugs.has(getReleaseSlug(r.version)));

  const toggleAllReleases = () => {
    if (allFilteredExpanded) setExpandedSlugs(new Set());
    else setExpandedSlugs(new Set(filteredReleases.map((r) => getReleaseSlug(r.version))));
  };

  const lastSyncFormatted = useMemo(() => {
    const d = new Date(fetchedAt);
    return isNaN(d.getTime())
      ? fetchedAt
      : d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }, [fetchedAt]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-text-hi flex flex-col font-sans overflow-x-clip pb-20">
        <PublicNavbar />

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12 min-w-0">
          <div className="relative z-10 border-b border-white/[0.08] pb-6 sm:pb-8 mb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-brand-200 px-3 py-1 rounded-full liquid-glass liquid-glass-pill">
                <Activity className="w-3.5 h-3.5 text-brand-300" />
                <span>Changelog &amp; releases</span>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono text-text-lo">
                <span>Last synced {lastSyncFormatted}</span>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  aria-label="Refresh release feed"
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-text-mid hover:text-white transition-colors touch-manipulation"
                >
                  <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
                  <span>{refreshing ? "Syncing..." : "Refresh"}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-4xl font-semibold text-white tracking-tight">
                  Updates &amp; release notes
                </h1>
                <p className="text-xs sm:text-sm text-text-mid max-w-2xl mt-2 leading-relaxed">
                  Server-rendered release notes, platform upgrades, and live repository telemetry across SyncInk bots and dashboards.
                </p>
              </div>

              <LiquidCluster
                persistKey="updates-main-tabs"
                activeId={activeTab}
                onSelect={(id) => setActiveTab(id as "curated" | "commits")}
                className="p-1 rounded-full liquid-glass liquid-glass-capsule shrink-0 max-w-full"
                pillTint="rgba(171, 131, 244, 0.24)"
                items={[
                  {
                    id: "curated",
                    label: (
                      <span className="inline-flex items-center gap-2">
                        <Bookmark className="w-3.5 h-3.5 shrink-0" />
                        <span>Releases</span>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-full bg-black/30 text-white/90 tabular-nums">
                          {releases.length}
                        </span>
                      </span>
                    ),
                  },
                  {
                    id: "commits",
                    label: (
                      <span className="inline-flex items-center gap-2">
                        <GitCommit className="w-3.5 h-3.5 shrink-0" />
                        <span>Live Feed</span>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-full bg-black/30 text-white/90 tabular-nums">
                          {commits.length}
                        </span>
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          </div>

          {refreshError && (
            <LiquidGlass
              variant="surface"
              accent="amber"
              className="mb-5 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-amber-400/30"
            >
              <div className="relative z-10 flex items-center gap-2.5 text-xs sm:text-sm text-amber-100">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{refreshError}</span>
              </div>
              <LiquidButton
                type="button"
                tone="amber"
                onClick={handleRefresh}
                className="h-9 px-4 rounded-full text-xs shrink-0"
              >
                Retry sync
              </LiquidButton>
            </LiquidGlass>
          )}

          <LiquidGlass variant="surface" className="p-3.5 sm:p-4 rounded-2xl mb-5 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between relative z-10">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="w-4 h-4 text-text-lo absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search updates, versions, fixes..."
                  aria-label="Search updates and release notes"
                  className="liquid-glass-input w-full h-11 rounded-full pl-9 pr-14 text-sm text-text-hi placeholder-text-lo focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-text-lo hover:text-white touch-manipulation"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-text-lo bg-white/[0.06] border border-white/[0.1] rounded-full absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    /
                  </kbd>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 min-w-0">
                {activeTab === "curated" && (
                  <LiquidCluster
                    persistKey="updates-category-tabs"
                    activeId={selectedCategory}
                    onSelect={(id) => setSelectedCategory(id)}
                    className="p-1 rounded-full liquid-glass liquid-glass-subtle max-w-full min-w-0"
                    pillTint="rgba(171, 131, 244, 0.24)"
                    scrollable
                    items={CATEGORY_FILTERS.map((cat) => ({
                      id: cat.id,
                      label: cat.label,
                    }))}
                  />
                )}

                {activeTab === "curated" && filteredReleases.length > 0 && (
                  <LiquidButton
                    type="button"
                    tone="glass"
                    onClick={toggleAllReleases}
                    className="h-9 px-3.5 rounded-full text-xs font-medium shrink-0"
                    title={
                      allFilteredExpanded ? "Collapse all release notes" : "Expand all release notes"
                    }
                  >
                    <ChevronsUpDown className="w-3.5 h-3.5 text-text-mid" />
                    <span className="hidden sm:inline">
                      {allFilteredExpanded ? "Collapse all" : "Expand all"}
                    </span>
                  </LiquidButton>
                )}

                {hasActiveFilters && (
                  <LiquidButton
                    type="button"
                    tone="primary"
                    onClick={resetFilters}
                    className="h-9 px-3.5 rounded-full text-xs font-medium shrink-0"
                  >
                    Reset
                  </LiquidButton>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2.5 border-t border-white/[0.08] relative z-10">
              <span className="text-[11px] font-mono text-text-lo uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Filter className="w-3 h-3" />
                <span className="hidden sm:inline">Product</span>
              </span>
              <div className="relative min-w-0 flex-1">
              <LiquidCluster
                persistKey="updates-product-tabs"
                activeId={selectedProduct}
                onSelect={(id) => setSelectedProduct(id)}
                scrollable
                className="p-0.5 rounded-full min-w-0 flex-1"
                itemClassName="!px-2.5 !py-1 !text-[11px]"
                pillTint="rgba(171, 131, 244, 0.24)"
                items={PRODUCT_FILTERS.map((prod) => ({
                  id: prod,
                  label: (
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      {prod !== "ALL" && <ProductBadgeIcon product={prod} />}
                      <span>{prod === "ALL" ? "All products" : prod}</span>
                    </span>
                  ),
                }))}
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#0b0e1a] to-transparent rounded-r-full" />
              </div>
            </div>
          </LiquidGlass>

          {activeTab === "curated" && filteredReleases.length > 1 && (
            <div className="lg:hidden sticky top-20 z-30 -mx-4 px-4 py-2 mb-4 sticky-subbar border-y border-white/[0.08] rounded-none">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-wider text-text-lo shrink-0">
                  Jump
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1 pr-2">
                  {filteredReleases.map((r, idx) => {
                    const slug = getReleaseSlug(r.version);
                    const isFocused = highlightedSlug === slug;
                    return (
                      <button
                        key={r.version}
                        type="button"
                        onClick={() => jumpToRelease(r.version)}
                        className={`shrink-0 min-h-[36px] px-2.5 py-1 rounded-full text-[11px] font-mono transition-colors touch-manipulation ${
                          isFocused
                            ? "liquid-glass-btn liquid-btn-primary text-white"
                            : idx === 0
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/30"
                            : "bg-white/[0.05] text-slate-200 border border-white/[0.1]"
                        }`}
                      >
                        {r.version}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {refreshing ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-36 rounded-2xl lg-skeleton" />
              ))}
            </div>
          ) : activeTab === "curated" ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start min-w-0">
              <div className="lg:col-span-9 min-w-0">
                {filteredReleases.length === 0 ? (
                  <LiquidGlass variant="surface" className="text-center py-14 rounded-2xl px-4">
                    <Bookmark className="w-8 h-8 text-text-lo mx-auto mb-3 opacity-80 relative z-10" />
                    <h2 className="text-sm sm:text-base font-semibold text-white relative z-10">
                      No release notes match your filter
                    </h2>
                    <p className="text-xs text-text-lo mt-1 mb-4 relative z-10">
                      Try clearing the search query or switching products.
                    </p>
                    {hasActiveFilters && (
                      <LiquidButton
                        type="button"
                        tone="primary"
                        onClick={resetFilters}
                        className="h-9 px-4 rounded-full text-xs font-medium relative z-10"
                      >
                        Reset filters
                      </LiquidButton>
                    )}
                  </LiquidGlass>
                ) : (
                  <div className="relative space-y-4 sm:space-y-5">
                    <div className="hidden sm:block absolute left-[5px] top-8 bottom-8 w-px bg-white/[0.08] pointer-events-none" />

                    {filteredReleases.map((release, idx) => {
                      const slug = getReleaseSlug(release.version);
                      const isLatest = idx === 0 && !hasActiveFilters;
                      const isTarget =
                        highlightedSlug === slug || highlightedSlug === release.version;
                      const isExpanded = expandedSlugs.has(slug);
                      const activeSection = sectionBySlug[slug] || "all";

                      return (
                        <ReleaseCard
                          key={release.version}
                          release={release}
                          slug={slug}
                          isLatest={isLatest}
                          isExpanded={isExpanded}
                          isTarget={isTarget}
                          copiedSlug={copiedSlug}
                          activeSection={activeSection}
                          onToggleExpand={handleToggleExpand}
                          onShare={handleShareRelease}
                          onSelectSection={handleSelectSection}
                          onFilterProduct={(prod) => setSelectedProduct(prod)}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
                <LiquidGlass variant="surface" className="rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-white/[0.08] relative z-10">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-text-lo">
                      Release index
                    </h3>
                    <span className="text-[11px] font-mono text-text-lo tabular-nums">
                      {filteredReleases.length}/{releases.length}
                    </span>
                  </div>

                  <nav className="space-y-1 max-h-[calc(100vh-16rem)] overflow-y-auto pr-1 pb-1 relative z-10">
                    {filteredReleases.map((r, idx) => {
                      const slug = getReleaseSlug(r.version);
                      const isOpen = expandedSlugs.has(slug);
                      const isFocused = highlightedSlug === slug;
                      return (
                        <button
                          key={r.version}
                          type="button"
                          onClick={() => jumpToRelease(r.version)}
                          className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-center justify-between gap-2 ${
                            isFocused
                              ? "bg-brand-500/25 border border-brand-300/40 text-white"
                              : isOpen
                              ? "bg-white/[0.08] text-slate-100 border border-white/[0.12]"
                              : "text-text-mid hover:text-white hover:bg-white/[0.05] border border-transparent"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-mono font-medium truncate">
                              {r.version}
                            </div>
                            <div className="text-[10px] font-mono text-text-lo tabular-nums">
                              {r.release_date}
                            </div>
                          </div>
                          {idx === 0 && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
                          )}
                        </button>
                      );
                    })}
                  </nav>
                </LiquidGlass>
              </aside>
            </div>
          ) : (
            <div className="space-y-3 min-w-0">
              {commitsUnavailable && commits.length === 0 ? (
                <LiquidGlass
                  variant="surface"
                  accent="amber"
                  className="text-center py-14 rounded-2xl px-4 border-amber-400/30"
                >
                  <AlertTriangle className="w-8 h-8 text-amber-300 mx-auto mb-3 relative z-10" />
                  <h2 className="text-sm sm:text-base font-semibold text-white relative z-10">
                    Live repository feed temporarily unavailable
                  </h2>
                  <p className="text-xs text-text-mid mt-1 mb-4 relative z-10 max-w-md mx-auto">
                    Upstream commit telemetry did not respond in time. Curated release notes remain complete, or retry below.
                  </p>
                  <LiquidButton
                    type="button"
                    tone="amber"
                    onClick={handleRefresh}
                    className="h-9 px-5 rounded-full text-xs relative z-10"
                  >
                    Retry telemetry
                  </LiquidButton>
                </LiquidGlass>
              ) : filteredCommits.length === 0 ? (
                <LiquidGlass variant="surface" className="text-center py-14 rounded-2xl px-4">
                  <GitCommit className="w-8 h-8 text-text-lo mx-auto mb-3 opacity-70 relative z-10" />
                  <h2 className="text-sm sm:text-base font-semibold text-white relative z-10">
                    No repository commits match your filter
                  </h2>
                  <p className="text-xs text-text-lo mt-1 mb-4 relative z-10">
                    Adjust your search or switch product filters.
                  </p>
                  {hasActiveFilters && (
                    <LiquidButton
                      type="button"
                      tone="primary"
                      onClick={resetFilters}
                      className="h-9 px-4 rounded-full text-xs font-medium relative z-10"
                    >
                      Reset filters
                    </LiquidButton>
                  )}
                </LiquidGlass>
              ) : (
                filteredCommits.map((commit) => {
                  const hasDesc = Boolean(commit.description && commit.description.trim());
                  const isCommitOpen = expandedCommits.has(commit.id);
                  const shortSha = commit.sha.substring(0, 7);

                  return (
                    <LiquidGlass
                      key={commit.id}
                      variant="surface"
                      physics
                      magnetic={0.06}
                      className="rounded-2xl p-4 sm:p-5"
                    >
                      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-slate-200">
                              {commit.botName}
                            </span>
                            {commit.tags.map((t) => (
                              <span
                                key={t}
                                className="text-[11px] font-mono px-2 py-0.5 rounded bg-brand-500/15 text-brand-200 border border-brand-400/25"
                              >
                                {t}
                              </span>
                            ))}
                          </div>

                          <h3 className="text-sm font-semibold text-white leading-snug break-words">
                            {commit.message}
                          </h3>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-lo pt-0.5">
                            <span>{commit.author}</span>
                            <span className="text-slate-600">•</span>
                            <span className="font-mono tabular-nums">
                              {formatRelativeDate(commit.date)}
                            </span>
                            <span className="text-slate-600">•</span>
                            <button
                              type="button"
                              onClick={() => handleCopySha(commit.sha)}
                              title="Copy commit SHA"
                              className="inline-flex items-center gap-1 font-mono text-[11px] px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-slate-200 transition-colors touch-manipulation"
                            >
                              {copiedSha === commit.sha ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" />
                                  <span className="text-emerald-300">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-text-lo" />
                                  <span>{shortSha}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06]">
                          {hasDesc && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCommits((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(commit.id)) next.delete(commit.id);
                                  else next.add(commit.id);
                                  return next;
                                })
                              }
                              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-slate-200 hover:text-white inline-flex items-center gap-1 transition-colors touch-manipulation"
                            >
                              <span>{isCommitOpen ? "Hide notes" : "Details"}</span>
                              <ChevronDown
                                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                  isCommitOpen ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          )}

                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-mono text-emerald-300 inline-flex items-center gap-1.5 select-none">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Verified</span>
                          </span>
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {hasDesc && isCommitOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2, ease: ease.inOut }}
                            className="overflow-hidden relative z-10"
                          >
                            <p className="mt-3 pt-3 border-t border-white/[0.06] text-xs text-text-mid leading-relaxed break-words">
                              {commit.description}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </LiquidGlass>
                  );
                })
              )}
            </div>
          )}
        </main>

        <AnimatePresence>
          {showBackToTop && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.9 }}
              transition={spring.liquid}
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Scroll back to top"
              className="motion-btn-smooth fixed bottom-24 right-4 z-40 w-11 h-11 rounded-full liquid-glass liquid-glass-capsule lg-chromatic text-white flex items-center justify-center touch-manipulation"
            >
              <ArrowUp className="w-4 h-4 relative z-10" />
            </motion.button>
          )}
        </AnimatePresence>

        <PublicFooter />
      </div>
    </MotionConfig>
  );
}
