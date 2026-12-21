"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, MotionConfig, useReducedMotion, useInView } from "framer-motion";
import {
  MessageSquare,
  Radio,
  Shield,
  ChevronRight,
  ExternalLink,
  Lock,
  ArrowRight,
  Activity,
  CheckCircle2,
  Zap,
  Sliders,
  Layers,
  FileCheck,
  ChevronDown,
  HelpCircle,
  Users,
  Headphones,
  Sparkles,
  Clock,
  FileText,
} from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { LivePulseBadge, AnimatedCounter } from "@/components/MotionWrapper";
import { spring } from "@/lib/motion-tokens";
import { LiquidGlass, LiquidButton } from "@/components/liquid/LiquidSurface";
import { LiquidPhysicsStage } from "@/components/liquid/LiquidPhysicsStage";
import { SYNCINK_INVITE_URLS, SUPPORT_SERVER_INVITE_URL } from "@/lib/invites";
import { getLocalEmojiUrl } from "@/lib/custom-emojis";

/* ═══════════════════════════════════════════════════════════════════════
   FAQ DATA
   ═══════════════════════════════════════════════════════════════════════ */
const FAQ_ITEMS = [
  {
    q: "How do I invite and set up SyncInk Ticket Bot?",
    a: "Click 'Invite Bot' on the Ticket Bot card above to authorize it with your Discord server. Once invited, run the /setup command in your designated admin channel to generate your interactive ticket panel.",
  },
  {
    q: "How does the Dynamic Voice generator work?",
    a: "SyncInk Voice Bot creates an automated master generator hub. Whenever a member connects to the hub, the bot instantly spawns a dedicated temporary voice channel with full owner controls (/voice lock, /voice limit) and auto-deletes it when empty.",
  },
  {
    q: "Is SyncInk Radio and Audia AI publicly available?",
    a: "Yes! SyncInk Radio powered natively by Audia AI is officially released and publicly available. You can invite the bot to your Discord server or manage audio telemetry, station presets, and taste models directly via our web dashboard at syncink.site/dashboard/radio.",
  },
  {
    q: "Why is the Support & Security Bot non-invitable?",
    a: "The Support & Security Bot is custom-engineered specifically to protect the official SyncInk Support Server, running low-latency velocity raid dampeners, quarantine isolation, and automated database sync.",
  },
  {
    q: "How can I apply for the SyncInk Staff or Developer team?",
    a: "Sign in with your Discord account and navigate to our Apply portal (/apply). Your submission is dispatched directly into our management review system.",
  },
];

/* ═══════════════════════════════════════════════════════════════════════
   BOT FEATURE ITEM (reusable)
   ═══════════════════════════════════════════════════════════════════════ */
function FeatureItem({
  icon: Icon,
  title,
  description,
  accentClass = "text-sky-300 bg-white/[0.06]",
  physicsGroup,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  accentClass?: string;
  physicsGroup?: string;
}) {
  const [iconBg, iconColor] = accentClass.split(" ");
  return (
    <LiquidGlass
      variant="matte"
      className="premium-card p-3.5 rounded-xl space-y-1.5 select-none hover:border-white/[0.15]"
    >
      <div className="relative z-10 flex items-center gap-2.5">
        <div className={`w-7 h-7 rounded-lg ${iconBg} border border-white/[0.12] flex items-center justify-center shrink-0`}>
          <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
        </div>
        <span className="font-medium text-sm text-[var(--text-hi)]">{title}</span>
      </div>
      <p className="relative z-10 text-xs text-[var(--text-mid)] leading-relaxed pl-[38px]">{description}</p>
    </LiquidGlass>
  );
}

/* ─── Studio Audio SVG Symbols for SyncInk Radio & Audia AI ─────────── */
function AutoPlayWaveSymbol({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12h3l2-5 3 10 3-12 3 9 2-4h3" />
      <polygon points="17 8 21 12 17 16" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ParametricTasteSymbol({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="21" x2="4" y2="14" />
      <line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" />
      <line x1="20" y1="12" x2="20" y2="3" />
      <circle cx="4" cy="12" r="2" fill="currentColor" />
      <circle cx="12" cy="10" r="2" fill="currentColor" />
      <circle cx="20" cy="14" r="2" fill="currentColor" />
    </svg>
  );
}

function AcousticIsolationSymbol({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M8 12h2l1.5-3 2.5 6 1.5-3h1.5" />
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   HOMEPAGE
   ═══════════════════════════════════════════════════════════════════════ */
export default function HomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (mounted) setIsSignedIn(Boolean(data.authenticated && data.user));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const [securityData, setSecurityData] = useState<{
    raidState: string;
    jailedCount: number;
    incidentCount: number;
    modCasesCount: number;
    updatedAt: string | null;
  }>({
    raidState: "NORMAL",
    jailedCount: 0,
    incidentCount: 0,
    modCasesCount: 0,
    updatedAt: null,
  });

  const [botAvatarUrl, setBotAvatarUrl] = useState<string>("/syncink-support-logo.png");
  const [hasLoadedSecurity, setHasLoadedSecurity] = useState(false);
  const [telemetryError, setTelemetryError] = useState(false);
  const statusSectionRef = useRef<HTMLDivElement>(null);
  const isStatusInView = useInView(statusSectionRef, { once: true, margin: "-40px" });
  const shouldReduceMotion = useReducedMotion();
  const isCountersActive = hasLoadedSecurity && (isStatusInView || shouldReduceMotion);

  // Ensure the page always starts at the top on initial load (unless arriving via hash)
  useEffect(() => {
    if (typeof window !== "undefined" && !window.location.hash) {
      window.scrollTo(0, 0);
    }
  }, []);

  // Real-time live status updates (polls every 8s)
  useEffect(() => {
    let mounted = true;
    async function fetchMonitoring() {
      try {
        const res = await fetch("/api/security");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (mounted) {
          const data = await res.json();
          setSecurityData((prev) => ({
            raidState: data.raidState || prev.raidState,
            // Keep last known counts if a poll omits stats, instead of
            // resetting the counters to a misleading 0/0/0.
            jailedCount: data.stats?.jailedCount ?? prev.jailedCount,
            incidentCount: data.stats?.incidentCount ?? prev.incidentCount,
            modCasesCount: data.stats?.modCasesCount ?? prev.modCasesCount,
            updatedAt: data.updatedAt || prev.updatedAt || new Date().toISOString(),
          }));
          if (data.botAvatarUrl) {
            setBotAvatarUrl(data.botAvatarUrl);
          }
          setTelemetryError(false);
          setHasLoadedSecurity(true);
        }
      } catch {
        if (mounted) {
          // Keep hasLoadedSecurity false on failure so counters show a
          // paused placeholder instead of misleading 0/0 values.
          setTelemetryError(true);
        }
      }
    }

    fetchMonitoring();
    const interval = setInterval(fetchMonitoring, 8000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen text-slate-100 flex flex-col font-sans selection:bg-brand-blue selection:text-white relative overflow-x-clip pb-14">
      <PublicNavbar />

      <main className="flex-1">
        {/* ═════════════════════════════════════════════════════════════
           HERO — Crisp Architectural Base + Optical Glass CTAs
           ═════════════════════════════════════════════════════════════ */}
        <section className="relative pt-16 sm:pt-24 pb-12 sm:pb-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="text-center relative z-10"
          >
            <h1 className="text-[1.7rem] min-[420px]:text-3xl sm:text-5xl lg:text-[3.25rem] font-semibold text-white tracking-tight leading-[1.14] max-w-3xl mx-auto mb-4 text-balance">
              Discord infrastructure engineered for high-velocity communities
            </h1>

            <p className="text-sm sm:text-base text-text-mid max-w-xl mx-auto leading-relaxed mb-8 text-pretty">
              Private-thread ticketing, ephemeral voice generation, 24/7 high-fidelity 48kHz Opus radio streaming with Audia AI, and autonomous support server defense.
            </p>

            <div className="flex flex-col min-[420px]:flex-row items-stretch min-[420px]:items-center justify-center gap-2.5 sm:gap-3 max-w-md min-[420px]:max-w-none mx-auto">
              <LiquidButton
                href="#bots"
                tone="primary"
                physicsGroup="hero-cta"
                bezelWidth={18}
                glassThickness={68}
                priority={3}
                magnetic={0.1}
                className="h-11 px-5 sm:px-6 rounded-full font-medium text-sm whitespace-nowrap min-w-0"
              >
                <span>Explore bots</span>
                <ChevronRight className="w-4 h-4 text-brand-100" />
              </LiquidButton>

              <LiquidButton
                href="/dashboard"
                tone="glass"
                physicsGroup="hero-cta"
                bezelWidth={18}
                glassThickness={68}
                priority={3}
                magnetic={0.1}
                className="h-11 px-5 sm:px-6 rounded-full text-slate-100 font-medium text-sm whitespace-nowrap min-w-0"
              >
                <Layers className="w-4 h-4 text-sky-300" />
                <span>{isSignedIn ? "Open Console" : "Console"}</span>
              </LiquidButton>
            </div>

            <LiquidPhysicsStage />
          </motion.div>
        </section>

        {/* ═════════════════════════════════════════════════════════════
           SYSTEM & SHIELD STATUS (Quiet Matte Panel)
           ═════════════════════════════════════════════════════════════ */}
        <section id="telemetry" className="scroll-reveal px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto mb-16">
          <LiquidGlass ref={statusSectionRef as any} variant="matte" className="premium-card p-5 sm:p-6 rounded-2xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.07] relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-400/20 flex items-center justify-center text-slate-200 shrink-0">
                  <Activity className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <h2 className="font-semibold text-white text-sm">Support server telemetry</h2>
                  <p className="text-xs text-slate-400">Live operational metrics &amp; defense state from active bot instances</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {securityData.updatedAt && (
                  <span className="text-[11px] font-mono text-text-lo tabular-nums">
                    Last updated{" "}
                    {new Date(securityData.updatedAt).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </span>
                )}
                {telemetryError && (
                  <span className="text-[11px] font-mono text-amber-300">
                    Telemetry paused
                  </span>
                )}
                <LivePulseBadge label={!hasLoadedSecurity ? (telemetryError ? "Telemetry paused" : "Loading…") : securityData.raidState === "NORMAL" ? "Operational" : "Threat Detected"} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 sm:gap-y-0 sm:divide-x divide-white/[0.07] pt-4 relative z-10">
              {/* Threat Level */}
              <div className="sm:pr-4">
                <div className="text-[11px] text-slate-400 font-mono mb-1">Threat level</div>
                {!hasLoadedSecurity ? (
                  telemetryError ? (
                    <div className="text-lg sm:text-xl font-mono font-semibold text-slate-400" aria-label="Telemetry unavailable">—</div>
                  ) : (
                    <div className="h-7 w-24 rounded-lg lg-skeleton mt-1" role="status" aria-label="Loading telemetry" />
                  )
                ) : (
                  <motion.div
                    key={securityData.raidState}
                    initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={spring.liquid}
                    className={`text-lg sm:text-xl font-mono font-semibold ${
                      securityData.raidState === "NORMAL"
                        ? "text-emerald-400"
                        : "text-red-400"
                    }`}
                  >
                    {securityData.raidState === "NORMAL" ? "SECURE" : securityData.raidState}
                  </motion.div>
                )}
              </div>

              {/* Mod Cases */}
              <div className="pl-4 sm:px-5">
                <div className="text-[11px] text-slate-400 font-mono mb-1">Mod cases</div>
                {!hasLoadedSecurity ? (
                  telemetryError ? (
                    <div className="text-lg sm:text-xl font-mono font-semibold text-slate-400" aria-label="Telemetry unavailable">—</div>
                  ) : (
                    <div className="h-7 w-16 rounded-lg lg-skeleton mt-1" role="status" aria-label="Loading telemetry" />
                  )
                ) : (
                  <div className="text-lg sm:text-xl font-mono font-semibold text-white tabular-nums">
                    <AnimatedCounter
                      value={securityData.modCasesCount}
                      delay={0}
                      duration={1700}
                      enabled={isCountersActive}
                    />
                  </div>
                )}
              </div>

              {/* Quarantined */}
              <div className="sm:px-5">
                <div className="text-[11px] text-slate-400 font-mono mb-1">Quarantined</div>
                {!hasLoadedSecurity ? (
                  telemetryError ? (
                    <div className="text-lg sm:text-xl font-mono font-semibold text-slate-400" aria-label="Telemetry unavailable">—</div>
                  ) : (
                    <div className="h-7 w-16 rounded-lg lg-skeleton mt-1" role="status" aria-label="Loading telemetry" />
                  )
                ) : (
                  <div className="text-lg sm:text-xl font-mono font-semibold text-white tabular-nums">
                    <AnimatedCounter
                      value={securityData.jailedCount}
                      delay={150}
                      duration={1700}
                      enabled={isCountersActive}
                    />
                  </div>
                )}
              </div>

              {/* Incidents */}
              <div className="pl-4 sm:pl-5">
                <div className="text-[11px] text-slate-400 font-mono mb-1">Incidents</div>
                {!hasLoadedSecurity ? (
                  telemetryError ? (
                    <div className="text-lg sm:text-xl font-mono font-semibold text-slate-400" aria-label="Telemetry unavailable">—</div>
                  ) : (
                    <div className="h-7 w-16 rounded-lg lg-skeleton mt-1" role="status" aria-label="Loading telemetry" />
                  )
                ) : (
                  <div className="text-lg sm:text-xl font-mono font-semibold text-white tabular-nums">
                    <AnimatedCounter
                      value={securityData.incidentCount}
                      delay={300}
                      duration={1700}
                      enabled={isCountersActive}
                    />
                  </div>
                )}
              </div>
            </div>
          </LiquidGlass>
        </section>

        {/* ═════════════════════════════════════════════════════════════
           BOT SHOWCASE — Sculpted Liquid Glass Cards
           ═════════════════════════════════════════════════════════════ */}
        <section id="bots" className="scroll-reveal px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-10 pb-20">
          <div className="text-center mb-4">
            <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1">Ecosystem</p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              Four bots. One coordinated platform.
            </h2>
          </div>

          {/* ─── BOT 1: TICKET BOT ─────────────────────────────────── */}
          <LiquidGlass id="ticket-bot" variant="matte" className="premium-card rounded-2xl overflow-hidden scroll-mt-28">
            <div className="p-6 sm:p-8 relative z-10">
              {/* Header row */}
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6 border-b border-white/[0.08]">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-white/[0.03] border border-white/[0.09] flex items-center justify-center shrink-0 overflow-hidden">
                    <Image
                      src="/ticket-logo.png"
                      alt="SyncInk Ticket Bot Logo"
                      width={44}
                      height={44}
                      className="w-10 h-10 sm:w-11 sm:h-11 object-contain rounded-lg"
                    />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/15 text-blue-300 border border-blue-400/25">
                        Support tickets
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/[0.06] text-slate-200 border border-white/[0.1]">
                        Private threads
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold text-white">SyncInk Ticket Bot</h3>
                    <p className="text-sm text-slate-300/85 mt-1 max-w-lg leading-relaxed">
                      Private-thread ticket isolation, intelligent claim system, automated transcripts, and role-based access — one seamless workflow.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                  <LiquidButton
                    href={SYNCINK_INVITE_URLS.ticket}
                    external
                    tone="primary"
                    physicsGroup="bot1-cta"
                    className="flex-1 basis-[calc(50%-0.3125rem)] lg:basis-auto lg:flex-initial min-w-0 h-9 px-3 sm:px-4 rounded-full font-medium text-[11px] sm:text-xs whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-blue-100" />
                    <span>Invite bot</span>
                  </LiquidButton>
                  <LiquidButton
                    href="/dashboard/tickets"
                    tone="glass"
                    physicsGroup="bot1-cta"
                    className="flex-1 basis-[calc(50%-0.3125rem)] lg:basis-auto lg:flex-initial min-w-0 h-9 px-3 sm:px-4 rounded-full font-medium text-[11px] sm:text-xs whitespace-nowrap"
                  >
                    <span>Dashboard</span>
                  </LiquidButton>
                </div>
              </div>

              {/* Category tags */}
              <div className="pt-5 pb-4">
                <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-2.5">Customizable categories</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { name: "General Request", id: "1513336781263732836" },
                    { name: "User Report", id: "1513336966681460856" },
                    { name: "Bug Report", id: "1513337174148513892" },
                    { name: "Staff Abuse", id: "1513337285024677899" },
                    { name: "Other Support", id: "1513337572078911488" },
                    { name: "Owner Contact", id: "1513337741105037332" },
                  ].map((cat) => (
                    <span
                      key={cat.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs text-slate-200 bg-white/[0.025] border border-white/[0.08]"
                    >
                      <Image
                        src={getLocalEmojiUrl(cat.id)}
                        width={16}
                        height={16}
                        className="w-4 h-4 object-contain select-none"
                        alt={`${cat.name} icon`}
                      />
                      <span>{cat.name}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Feature grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-white/[0.06]">
                <FeatureItem
                  icon={Lock}
                  title="Private Threads Engine"
                  description="Avoids channel limits. Only the ticket creator and assigned moderators can view and participate."
                  accentClass="bg-blue-500/15 text-blue-400"
                  physicsGroup="bot1-feat"
                />
                <FeatureItem
                  icon={Zap}
                  title="Auto-Claim & Mentions"
                  description="Staff are automatically assigned when replying or mentioned inside any ticket thread."
                  accentClass="bg-blue-500/15 text-blue-400"
                  physicsGroup="bot1-feat"
                />
                <FeatureItem
                  icon={FileCheck}
                  title="Encrypted Transcripts"
                  description="Full message logs, screenshots, and timestamps archived in our secure viewer."
                  accentClass="bg-blue-500/15 text-blue-400"
                  physicsGroup="bot1-feat"
                />
              </div>
            </div>
          </LiquidGlass>

          {/* ─── BOT 2: VOICE BOT ──────────────────────────────────── */}
          <LiquidGlass id="voice-bot" variant="matte" className="premium-card rounded-2xl overflow-hidden scroll-mt-28">
            <div className="p-6 sm:p-8 relative z-10">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6 border-b border-white/[0.08]">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-white/[0.03] border border-white/[0.09] flex items-center justify-center shrink-0 overflow-hidden">
                    <Image
                      src="/voice-logo.png"
                      alt="SyncInk Voice Bot Logo"
                      width={44}
                      height={44}
                      className="w-10 h-10 sm:w-11 sm:h-11 object-contain rounded-lg"
                    />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-400/25">
                        Voice channels
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/[0.06] text-slate-200 border border-white/[0.1]">
                        Auto-generator
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold text-white">SyncInk Voice Bot</h3>
                    <p className="text-sm text-slate-300/85 mt-1 max-w-lg leading-relaxed">
                      Dynamic temporary voice channel manager. Users click a generator hub to create a room with custom naming, user limits, and instant cleanup when empty.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                  <LiquidButton
                    href={SYNCINK_INVITE_URLS.voice}
                    external
                    tone="cyan"
                    physicsGroup="bot2-cta"
                    className="flex-1 basis-[calc(50%-0.3125rem)] lg:basis-auto lg:flex-initial min-w-0 h-9 px-3 sm:px-4 rounded-full font-medium text-[11px] sm:text-xs whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-cyan-100" />
                    <span>Invite bot</span>
                  </LiquidButton>
                  <LiquidButton
                    href="/dashboard"
                    tone="glass"
                    physicsGroup="bot2-cta"
                    className="flex-1 basis-[calc(50%-0.3125rem)] lg:basis-auto lg:flex-initial min-w-0 h-9 px-3 sm:px-4 rounded-full font-medium text-[11px] sm:text-xs whitespace-nowrap"
                  >
                    <span>Dashboard</span>
                  </LiquidButton>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-6">
                <FeatureItem
                  icon={Radio}
                  title="Join-to-Create Hubs"
                  description="Click a master hub to spawn a private temporary voice room with customizable naming schemes."
                  accentClass="bg-cyan-500/15 text-cyan-400"
                  physicsGroup="bot2-feat"
                />
                <FeatureItem
                  icon={Sliders}
                  title="Owner Controls"
                  description="Creators can lock, ghost-hide, limit users, or kick members with slash commands and panels."
                  accentClass="bg-cyan-500/15 text-cyan-400"
                  physicsGroup="bot2-feat"
                />
                <FeatureItem
                  icon={CheckCircle2}
                  title="Automatic Cleanup"
                  description="Channels are deleted within 1.5 seconds when the last user leaves, keeping server channels tidy."
                  accentClass="bg-cyan-500/15 text-cyan-400"
                  physicsGroup="bot2-feat"
                />
              </div>
            </div>
          </LiquidGlass>

          {/* ─── BOT 3: SYNCINK RADIO (POWERED BY AUDIA AI) ────────────────── */}
          <LiquidGlass id="radio-bot" variant="matte" className="premium-card rounded-2xl overflow-hidden scroll-mt-28">
            <div className="p-6 sm:p-8 relative z-10">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6 border-b border-white/[0.08]">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="relative group/avatar shrink-0">
                    <div className="w-14 h-14 rounded-xl bg-white/[0.03] border border-white/[0.09] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                      <Image
                        src="/radio-logo.png"
                        alt="SyncInk Radio Official Logo"
                        width={48}
                        height={48}
                        className="w-full h-full object-contain rounded-lg select-none"
                      />
                    </div>
                    {/* Live Opus Audio Stream Indicator */}
                    <div className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full bg-[#090d18]/90 border border-white/[0.12] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span className="text-[9px] font-mono font-medium text-slate-200">OPUS</span>
                    </div>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-purple-500/15 text-purple-200 border border-purple-400/30 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-purple-300" />
                        Powered by Audia AI
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Official release
                      </span>
                      <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-mono text-slate-300 bg-white/[0.04] border border-white/[0.08]">
                        48kHz Opus
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">SyncInk Radio</h3>
                      <span className="text-slate-500 hidden sm:inline">•</span>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.03] border border-white/[0.08]">
                        <span className="text-[10px] text-slate-300 font-mono uppercase">Engine:</span>
                        <Image
                          src="/audia-symbol.png"
                          alt="Audia AI"
                          width={14}
                          height={14}
                          className="w-3.5 h-3.5 object-contain"
                        />
                        <span className="text-xs font-medium text-white">Audia AI</span>
                      </div>
                    </div>
                    <p className="text-sm text-text-mid mt-1 max-w-xl leading-relaxed">
                      24/7 high-fidelity 48kHz Opus streaming for Discord powered natively by{" "}
                      <span className="text-white font-medium">Audia AI</span>. Learns personal listener taste vectors, executes continuous AutoPlay, and enforces strict zero-bleed acoustic isolation.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:flex lg:flex-nowrap items-center gap-2 w-full lg:w-auto shrink-0">
                  <LiquidButton
                    href={SYNCINK_INVITE_URLS.radio}
                    external
                    tone="primary"
                    physicsGroup="bot3-cta"
                    className="min-w-0 lg:flex-initial h-9 px-3 rounded-full font-medium text-[11px] sm:text-xs whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-100 shrink-0" />
                    <span>Invite bot</span>
                  </LiquidButton>
                  <LiquidButton
                    href="/dashboard/radio"
                    tone="glass"
                    physicsGroup="bot3-cta"
                    className="min-w-0 lg:flex-initial h-9 px-3 rounded-full font-medium text-[11px] sm:text-xs whitespace-nowrap"
                  >
                    <Radio className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                    <span>Dashboard</span>
                  </LiquidButton>
                  <LiquidButton
                    href="/audia"
                    tone="glass"
                    physicsGroup="bot3-cta"
                    className="min-w-0 lg:flex-initial h-9 px-3 rounded-full font-medium text-[11px] sm:text-xs text-purple-200 whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                    <span>Spec</span>
                  </LiquidButton>
                  <LiquidButton
                    href="/updates"
                    tone="ghost"
                    physicsGroup="bot3-cta"
                    className="min-w-0 lg:flex-initial h-9 px-3 rounded-full font-medium text-[11px] sm:text-xs whitespace-nowrap"
                  >
                    <span>Changelog</span>
                  </LiquidButton>
                </div>
              </div>

              {/* Audia AI Embedded Engine Rack with Live Studio Telemetry */}
              <LiquidGlass variant="subtle" className="my-5 p-4 rounded-xl">
                <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-white/[0.10] p-1.5 flex items-center justify-center shrink-0">
                      <Image
                        src="/audia-symbol.png"
                        alt="Audia AI Logo"
                        width={28}
                        height={28}
                        className="w-full h-full object-contain select-none"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">Audia AI Engine</span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-200 border border-white/[0.12]">
                          v1.0 Core
                        </span>
                      </div>
                      <p className="text-xs text-slate-300/85 mt-0.5">
                        Deep learning taste vectorization • 6-stage recommendation cycle • Zero-bleed filter
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 self-stretch md:self-auto justify-between md:justify-end border-t md:border-t-0 pt-3 md:pt-0 border-white/[0.07]">
                    <div className="flex items-center gap-1.5 text-xs text-slate-300">
                      <span className="text-[11px] font-mono text-slate-400">Commands:</span>
                      <code className="text-slate-100 font-mono bg-white/[0.04] px-2 py-0.5 rounded-full border border-white/[0.1] text-[11px]">/audia</code>
                    </div>
                    <LiquidButton
                      href="/audia"
                      tone="glass"
                      className="text-xs font-medium text-slate-100 px-3 py-1 rounded-full"
                    >
                      <span>Engine architecture</span>
                      <ArrowRight className="w-3 h-3" />
                    </LiquidButton>
                  </div>
                </div>

                {/* Real-Time Studio Telemetry Metrics */}
                <div className="relative z-10 mt-3.5 pt-3.5 border-t border-white/[0.07] grid grid-cols-2 sm:grid-cols-4 gap-y-3 sm:gap-y-0 sm:divide-x divide-white/[0.07] text-xs">
                  <div className="sm:pr-3">
                    <div className="text-[10px] text-slate-400 font-mono uppercase">Audio format</div>
                    <div className="font-mono text-xs font-medium text-slate-100 mt-0.5">Opus 48kHz Stereo</div>
                  </div>

                  <div className="pl-3 sm:px-3">
                    <div className="text-[10px] text-slate-400 font-mono uppercase">Autoplay</div>
                    <div className="font-mono text-xs font-medium text-slate-100 mt-0.5">Continuous AI loop</div>
                  </div>

                  <div className="sm:px-3">
                    <div className="text-[10px] text-slate-400 font-mono uppercase">Personal taste</div>
                    <div className="font-mono text-xs font-medium text-slate-100 mt-0.5">Mathematical vectors</div>
                  </div>

                  <div className="pl-3">
                    <div className="text-[10px] text-slate-400 font-mono uppercase">Language lock</div>
                    <div className="font-mono text-xs font-medium text-emerald-400 mt-0.5">Strict zero-bleed</div>
                  </div>
                </div>
              </LiquidGlass>

              {/* Genre / Mood Showcase */}
              <div className="pt-1 pb-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                    Curated Moods &amp; AutoPlay Genres (Strict Language Isolation)
                  </p>
                  <Link
                    href="/audia#sec-05"
                    className="text-[11px] text-purple-300 hover:text-purple-200 font-medium transition-colors"
                  >
                    View Signal Processing →
                  </Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { name: "Romantic & Soulful", id: "1568327378504130600" },
                    { name: "Lo-Fi & Chill", id: "1568327227983007864" },
                    { name: "Energetic & High BPM", id: "1568327456434430093" },
                    { name: "Punjabi Pop & Urban", id: "1568327108533551144" },
                    { name: "Hip-Hop & Rap", id: "1568327544279662663" },
                    { name: "Indie Acoustic", id: "1568327695639650464" },
                    { name: "EDM & Dance", id: "1568327771501895762" },
                    { name: "K-Pop", id: "1568327830981583039" },
                  ].map((genre) => (
                    <span
                      key={genre.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs text-slate-200 bg-white/[0.025] border border-white/[0.08]"
                    >
                      <Image
                        src={getLocalEmojiUrl(genre.id)}
                        width={16}
                        height={16}
                        className="w-4 h-4 object-contain select-none"
                        alt={`${genre.name} mood icon`}
                      />
                      <span>{genre.name}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Feature grid with Studio SVG Symbols */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-white/[0.06]">
                <FeatureItem
                  icon={AutoPlayWaveSymbol}
                  title="Audia AI AutoPlay"
                  description="Six-stage recommendation pipeline continuously analyzes track completions, skips, and vibes to queue the next song automatically."
                  accentClass="bg-purple-500/15 text-purple-400"
                  physicsGroup="bot3-feat"
                />
                <FeatureItem
                  icon={ParametricTasteSymbol}
                  title="Parametric Taste Modeling"
                  description="Builds structured mathematical preference weights from your play history and explicit like/dislike ratings."
                  accentClass="bg-purple-500/15 text-purple-400"
                  physicsGroup="bot3-feat"
                />
                <FeatureItem
                  icon={AcousticIsolationSymbol}
                  title="Acoustic & Language Isolation"
                  description="Multi-attribute classifier eliminates repetitive loops and guarantees strict zero-bleed language boundaries."
                  accentClass="bg-purple-500/15 text-purple-400"
                  physicsGroup="bot3-feat"
                />
              </div>
            </div>
          </LiquidGlass>

          {/* ─── BOT 4: SUPPORT & SECURITY BOT ─────────────────────── */}
          <LiquidGlass id="security-bot" variant="matte" className="premium-card rounded-2xl overflow-hidden scroll-mt-28">
            <div className="p-6 sm:p-8 relative z-10">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6 border-b border-white/[0.08]">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-white/[0.03] border border-white/[0.09] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    <Image
                      src={botAvatarUrl || "/syncink-support-logo.png"}
                      alt="SyncInk Support & Security Bot Logo"
                      width={48}
                      height={48}
                      className="w-full h-full object-cover rounded-xl select-none"
                    />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-400/25">
                        Internal only
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                        Active defense
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold text-white">Support &amp; Security Bot</h3>
                    <p className="text-sm text-slate-300/85 mt-1 max-w-lg leading-relaxed">
                      Dedicated defense shield protecting the official SyncInk Support Server 24/7.
                      Raid dampening, quarantine isolation, and synchronized moderation logs.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                  <LiquidButton
                    href="/dashboard/security"
                    tone="primary"
                    physicsGroup="bot4-cta"
                    className="flex-1 lg:flex-initial min-w-0 h-9 px-3 sm:px-4 rounded-full font-medium text-[11px] sm:text-xs whitespace-nowrap"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>{isSignedIn ? "Open Security Console" : "Security Console"}</span>
                  </LiquidButton>
                  <span className="hidden sm:inline-flex h-9 px-3.5 rounded-full bg-white/[0.025] border border-white/[0.08] text-[11px] font-mono text-slate-300 items-center">
                    Official support server
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-6">
                <FeatureItem
                  icon={Shield}
                  title="Velocity Raid Dampeners"
                  description="Real-time join spike and message velocity dampening. Engages emergency lockdown in milliseconds."
                  accentClass="bg-indigo-500/15 text-indigo-400"
                  physicsGroup="bot4-feat"
                />
                <FeatureItem
                  icon={Lock}
                  title="Quarantine Isolation"
                  description="Threat actors are stripped of interaction rights and jailed in quarantine automatically."
                  accentClass="bg-indigo-500/15 text-indigo-400"
                  physicsGroup="bot4-feat"
                />
                <FeatureItem
                  icon={Activity}
                  title="Persistent Database Sync"
                  description="Moderation cases, strike tallies, and audit trails synchronized to a high-availability PostgreSQL engine."
                  accentClass="bg-indigo-500/15 text-indigo-400"
                  physicsGroup="bot4-feat"
                />
              </div>
            </div>
          </LiquidGlass>

          {/* ═════════════════════════════════════════════════════════
             FAQ ACCORDION
             ═════════════════════════════════════════════════════════ */}
          <div id="faq" className="py-4">
            <div className="text-center max-w-lg mx-auto mb-6">
              <p className="text-xs font-mono text-slate-400 mb-1">Help</p>
              <h3 className="text-xl sm:text-2xl font-semibold text-white">
                Frequently asked questions
              </h3>
            </div>

            <LiquidGlass variant="matte" className="max-w-2xl mx-auto rounded-2xl overflow-hidden divide-y divide-white/[0.06]">
              {FAQ_ITEMS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx} className={isOpen ? "bg-white/[0.025]" : "hover:bg-white/[0.015] transition-colors"}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between p-4 sm:px-5 text-left text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 touch-manipulation relative z-10"
                      aria-expanded={isOpen}
                    >
                      <span className="pr-4">{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-300 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isOpen ? "rotate-180 text-blue-300" : ""
                        }`}
                      />
                    </button>

                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] relative z-10 ${
                        isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div
                          className={`px-4 sm:px-5 pb-4 text-xs sm:text-sm text-slate-300/90 leading-relaxed pt-0.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            isOpen ? "translate-y-0" : "-translate-y-1.5"
                          }`}
                        >
                          {faq.a}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </LiquidGlass>
          </div>

          {/* ═════════════════════════════════════════════════════════
             RECRUITMENT CTA
             ═════════════════════════════════════════════════════════ */}
          <LiquidGlass variant="matte" className="premium-card rounded-2xl p-6 sm:p-12 text-center">
            <div className="max-w-lg mx-auto space-y-4 relative z-10">
              <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-400/20 flex items-center justify-center mx-auto text-blue-300">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold text-white">
                Join the team
              </h3>
              <p className="text-sm text-slate-300/85 leading-relaxed">
                Passionate about community moderation or bot development? Apply through
                our portal with your Discord account in under two minutes.
              </p>
              <div className="pt-2 flex flex-col min-[420px]:flex-row items-stretch min-[420px]:items-center justify-center gap-2.5 sm:gap-3">
                <LiquidButton
                  href="/apply"
                  tone="primary"
                  physicsGroup="join-cta"
                  className="h-9 px-5 rounded-full font-medium text-xs"
                >
                  <span>Apply now</span>
                  <ArrowRight className="w-3.5 h-3.5 text-blue-100" />
                </LiquidButton>
                <LiquidButton
                  href={SUPPORT_SERVER_INVITE_URL}
                  external
                  tone="glass"
                  physicsGroup="join-cta"
                  className="h-9 px-5 rounded-full font-medium text-xs"
                >
                  <span>Discord server</span>
                  <ExternalLink className="w-3 h-3 text-slate-300" />
                </LiquidButton>
              </div>
            </div>
          </LiquidGlass>
        </section>
      </main>

      <PublicFooter />
    </div>
    </MotionConfig>
  );
}
