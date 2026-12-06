"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, MotionConfig } from "framer-motion";
import {
  Shield,
  Lock,
  ExternalLink,
  ChevronRight,
  CheckCircle2,
  Layers,
  Cpu,
  Database,
  Radio,
  FileCheck,
  BookOpen,
  HelpCircle,
  Sparkles,
  ArrowRight,
  ArrowUpRight,
  Mail,
  Server,
  Zap,
  Terminal,
  Activity,
  Users,
} from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { spring, transition } from "@/lib/motion-tokens";
import { LiquidGlass, LiquidButton, LiquidCluster } from "@/components/liquid/LiquidSurface";

type BotFilter = "all" | "ticket" | "voice" | "radio" | "security";

interface BotSpec {
  id: Exclude<BotFilter, "all">;
  name: string;
  tagline: string;
  availability: string;
  runtime: string;
  logo: string;
  logoAlt: string;
  useNextImage?: boolean;
  primaryAction: {
    label: string;
    href: string;
    external?: boolean;
  };
  secondaryAction?: {
    label: string;
    href: string;
  };
  tertiaryAction?: {
    label: string;
    href: string;
  };
  metaText?: string;
  highlights: { title: string; desc: string }[];
}

const BOT_SPECS: BotSpec[] = [
  {
    id: "ticket",
    name: "SyncInk Ticket Bot",
    tagline: "Enterprise support ticketing with native private thread isolation",
    availability: "Public · Invitable",
    runtime: "Node.js & Discord.js v14",
    logo: "/ticket-logo.png",
    logoAlt: "SyncInk Ticket Bot Logo",
    primaryAction: {
      label: "Invite Ticket Bot",
      href: "https://discord.com/oauth2/authorize?client_id=1513075101992747158&permissions=361046068240&integration_type=0&scope=bot+applications.commands",
      external: true,
    },
    secondaryAction: {
      label: "Ticket Dashboard",
      href: "/dashboard/tickets",
    },
    highlights: [
      {
        title: "Private Thread Infrastructure",
        desc: "Operates inside Discord's native private threads. Avoids filling up the server channel list, preserves member confidentiality, and never hits server channel quotas.",
      },
      {
        title: "Custom Categories & Emojis",
        desc: "Interactive buttons and drop-down menus with support for custom Discord emojis. Routes user tickets into dedicated departments (General, Bug Reports, Reports, etc.).",
      },
      {
        title: "Encrypted Web Transcripts",
        desc: "Automatic transcript generation upon closure. Archives message timestamps, attachments, and embedded messages in an encrypted HTML viewer for staff auditability.",
      },
    ],
  },
  {
    id: "voice",
    name: "SyncInk Voice Bot",
    tagline: "Dynamic temporary voice channels with in-room owner controls",
    availability: "Public · Invitable",
    runtime: "Node.js & Express",
    logo: "/voice-logo.png",
    logoAlt: "SyncInk Voice Bot Logo",
    primaryAction: {
      label: "Invite Voice Bot",
      href: "https://discord.com/oauth2/authorize?client_id=1516578887109181520&permissions=285220880&integration_type=0&scope=bot+applications.commands",
      external: true,
    },
    secondaryAction: {
      label: "Voice Dashboard",
      href: "/dashboard/voice",
    },
    highlights: [
      {
        title: "Join-to-Create Hubs",
        desc: "Members connect to a single generator channel. The bot instantly spawns a dedicated temporary voice channel and moves the user into it seamlessly.",
      },
      {
        title: "In-Room Owner Controls",
        desc: "Room creators manage permissions with slash commands and interactive panels: lock, hide (ghost mode), set user limits, permit friends, or kick unwanted members.",
      },
      {
        title: "1.5-Second Auto-Purge",
        desc: "When the last member disconnects, the channel is permanently deleted within 1.5 seconds. No lingering empty rooms or voice channel debris left behind.",
      },
    ],
  },
  {
    id: "radio",
    name: "SyncInk Radio",
    tagline: "24/7 lossless 48kHz music and radio streaming powered by Audia AI",
    availability: "Official Release · Live",
    runtime: "Opus 48kHz Stereo · Audia AI",
    logo: "/radio-logo.png",
    logoAlt: "SyncInk Radio Logo",
    useNextImage: true,
    primaryAction: {
      label: "Invite Radio Bot",
      href: "https://discord.com/oauth2/authorize?client_id=1500567606648897819&permissions=8&scope=bot%20applications.commands",
      external: true,
    },
    secondaryAction: {
      label: "Radio Dashboard",
      href: "/dashboard/radio",
    },
    tertiaryAction: {
      label: "Audia Spec",
      href: "/audia",
    },
    highlights: [
      {
        title: "48kHz Lossless Opus Audio",
        desc: "Direct Opus container extraction eliminates CPU resampling jitter. Streams at uncompromised 192kbps stereo with zero-buffer socket reconnections.",
      },
      {
        title: "Audia AI Autonomous AutoPlay",
        desc: "Continuously vectorizes listener preferences, tracks skips, and runs a six-stage recommendation cycle to queue matching upcoming tracks automatically.",
      },
      {
        title: "Strict Zero-Bleed Isolation",
        desc: "Enforces strict language isolation (e.g. Hindi, English, Punjabi) and acoustic mood barriers so tracks never bleed into dissonant or unwanted genres.",
      },
    ],
  },
  {
    id: "security",
    name: "SyncInk Support & Security Bot",
    tagline: "Automod defense and real-time quarantine for the official SyncInk Support Server",
    availability: "Internal Shield · Non-Invitable",
    runtime: "Python 3.10+ & PostgreSQL",
    logo: "/syncink-support-logo.png",
    logoAlt: "SyncInk Support & Security Bot Logo",
    primaryAction: {
      label: "Security Console",
      href: "/dashboard/security",
    },
    metaText: "Server ID: 1520457643842342912",
    highlights: [
      {
        title: "Velocity Raid Dampening",
        desc: "Detects abnormal member join spikes and message velocity surges. Engages instant emergency lockdowns in milliseconds to neutralize automated raid attacks.",
      },
      {
        title: "Automated Quarantine",
        desc: "Raid suspects and policy bypass accounts are automatically stripped of permissions and confined to an isolated quarantine channel awaiting staff review.",
      },
      {
        title: "Live Database Forensics",
        desc: "Persistent PostgreSQL migrations record every moderation action, strike tally, and whitelist change with real-time API sync to our web console.",
      },
    ],
  },
];

const ARCHITECTURE_LAYERS = [
  {
    id: "runtime",
    icon: Terminal,
    title: "Discord.js v14 & Python",
    tag: "Gateway & Worker Processes",
    summary:
      "Utilizing latest Discord gateway intents, slash command routing, and localized Cog architecture for predictable low-latency execution.",
    details: [
      "Isolated bot processes prevent voice spikes or radio decoding from delaying ticket interactions.",
      "Dedicated command sync and event queues per domain with clean graceful shutdown handling.",
      "Custom Components V2 layouts, ephemeral moderation responses, and structured audit logging.",
    ],
  },
  {
    id: "storage",
    icon: Database,
    title: "PostgreSQL & MongoDB",
    tag: "Relational + Document Storage",
    summary:
      "Persistent relational data for moderation audit logs and thread state, paired with document storage for dynamic voice configurations.",
    details: [
      "Strict schema migrations preserve moderation case histories, strike tallies, and recovery tickets.",
      "Encrypted HTML transcript payloads stored with strict staff/requester access boundaries.",
      "Low-latency read paths power live status telemetry on syncink.site.",
    ],
  },
  {
    id: "console",
    icon: Layers,
    title: "Next.js 14 App Router",
    tag: "Edge-Delivered Web Console",
    summary:
      "Server-rendered console hosted on Vercel with strict security headers and real-time API synchronization.",
    details: [
      "Unified multi-bot navigation across Ticket, Voice, Radio, Security, and Application portals.",
      "Responsive layouts engineered for desktop consoles and mobile administration on the go.",
      "Respects user motion preferences and keyboard-first workflows.",
    ],
  },
  {
    id: "security",
    icon: Shield,
    title: "Role-Based OAuth2 Security",
    tag: "Verified Access Control",
    summary:
      "Discord OAuth2 session authentication restricting server dashboards exclusively to verified administrators and guild owners.",
    details: [
      "Session validation verifies live guild roles, staff clearance, and owner signatures.",
      "Anti-duplicate application guards and verified account matching on onboarding endpoints.",
      "Zero secret exposure across client bundles or public telemetry routes.",
    ],
  },
];

const QUICK_JUMP_SECTIONS = [
  { id: "philosophy", label: "Philosophy" },
  { id: "bots", label: "Bot suite" },
  { id: "architecture", label: "Architecture" },
  { id: "resources", label: "Resources" },
];

export default function AboutPage() {
  const [selectedBot, setSelectedBot] = useState<BotFilter>("all");
  const [activeLayer, setActiveLayer] = useState<string>("runtime");

  const visibleBots =
    selectedBot === "all"
      ? BOT_SPECS
      : BOT_SPECS.filter((b) => b.id === selectedBot);

  const currentLayer =
    ARCHITECTURE_LAYERS.find((l) => l.id === activeLayer) || ARCHITECTURE_LAYERS[0];
  const ActiveLayerIcon = currentLayer.icon;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-slate-100 flex flex-col font-sans selection:bg-brand-blue selection:text-white overflow-x-hidden pb-16">
        <PublicNavbar />

        <main className="flex-1 w-full">
          {/* Hero Section */}
          <section
            aria-labelledby="about-hero-title"
            className="pt-14 sm:pt-20 pb-12 sm:pb-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-b border-white/[0.08]"
          >
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={spring.liquid}
              className="max-w-3xl space-y-5"
            >
              <div className="liquid-glass liquid-glass-pill lg-chromatic inline-flex items-center gap-2 px-3 py-1 rounded-full font-mono text-[11px] text-slate-200">
                <Layers className="h-3.5 w-3.5 text-blue-400" />
                <span>About SyncInk · Platform architecture</span>
              </div>

              <h1
                id="about-hero-title"
                className="text-3xl sm:text-5xl font-semibold text-white tracking-tight leading-[1.12]"
              >
                Purpose-built automation for modern Discord communities
              </h1>

              <p className="text-sm sm:text-base text-slate-300/85 max-w-2xl leading-relaxed">
                SyncInk designs and operates specialized Discord bots, web consoles, and community infrastructure. Instead of cramming every feature into a fragile monolith, each system runs independently for reliability, privacy, and predictable scale.
              </p>

              {/* Spec Summary Strip */}
              <div className="pt-4 mt-2 border-t border-white/[0.07] grid grid-cols-2 sm:grid-cols-4 gap-y-4 sm:gap-y-0 sm:divide-x divide-white/[0.07]">
                <div className="sm:pr-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <Cpu className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                    <span className="truncate">Micro-bots</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Isolated domains
                  </div>
                </div>

                <div className="pl-4 sm:px-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <Lock className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span className="truncate">Thread-native</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Encrypted transcripts
                  </div>
                </div>

                <div className="sm:px-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <Zap className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                    <span className="truncate tabular-nums">1.5s purge</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Ephemeral voice rooms
                  </div>
                </div>

                <div className="pl-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <Server className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="truncate">PostgreSQL</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Next.js &amp; Node.js
                  </div>
                </div>
              </div>
            </motion.div>
            {/* Real Optical Liquid Glass Platform Modules (Interactive Cards — zero circular lenses) */}
            <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {BOT_SPECS.map((bot) => {
                const active = selectedBot === bot.id;
                return (
                  <LiquidGlass
                    key={bot.id}
                    variant="surface"
                    physics
                    draggable
                    maxShift={84}
                    physicsGroup="about-ecosystem"
                    magnetic={0.18}
                    onClick={() => {
                      setSelectedBot(bot.id);
                      document.getElementById("bots")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedBot(bot.id);
                        document.getElementById("bots")?.scrollIntoView({ behavior: "smooth" });
                      }
                    }}
                    className={`p-4 rounded-2xl cursor-grab active:cursor-grabbing select-none text-left transition-[border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      active ? "ring-1 ring-white/25" : ""
                    }`}
                  >
                    <div className="relative z-10 flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        {bot.availability}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    </div>
                    <div className="relative z-10 text-sm font-semibold text-white">
                      {bot.name}
                    </div>
                    <div className="relative z-10 text-[11px] text-slate-400 mt-1 line-clamp-2">
                      {bot.tagline}
                    </div>
                  </LiquidGlass>
                );
              })}
            </div>
          </section>

          {/* Mobile Sticky Jump Strip */}
          <div className="lg:hidden sticky top-20 z-30 liquid-glass liquid-glass-capsule border-x-0 px-4 py-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-6xl mx-auto">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 shrink-0 pr-1">
                Sections
              </span>
              {QUICK_JUMP_SECTIONS.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="liquid-glass liquid-glass-pill shrink-0 min-h-[30px] px-3 py-1 rounded-full text-xs font-medium text-slate-200 hover:text-white inline-flex items-center touch-manipulation"
                >
                  {sec.label}
                </a>
              ))}
            </div>
          </div>

          {/* Philosophy Section */}
          <section
            id="philosophy"
            aria-labelledby="philosophy-title"
            className="scroll-mt-32 lg:scroll-mt-24 py-14 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-b border-white/[0.08]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-5 space-y-4">
                <div className="font-mono text-xs text-slate-400">
                  Engineering philosophy
                </div>
                <h2
                  id="philosophy-title"
                  className="text-2xl sm:text-3xl font-semibold text-white tracking-tight leading-tight"
                >
                  Why specialization beats monolithic bots
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Bundling tickets, voice channels, leveling, and moderation into one fragile bot creates channel clutter, gateway rate limits, and unpredictable lag during peak server traffic.
                </p>
                <p className="text-sm text-slate-400 leading-relaxed">
                  SyncInk separates each operational boundary into dedicated micro-bots with isolated queues, giving communities faster responses and zero server channel spam.
                </p>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-5 rounded-xl bg-white/[0.015] border border-white/[0.06] space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-400/20 flex items-center justify-center text-blue-300">
                    <Layers className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">Zero channel clutter</h3>
                  <p className="text-xs text-slate-300/85 leading-relaxed">
                    Instead of creating hundreds of separate text channels near Discord&apos;s 500-channel cap, tickets run inside native private threads.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white/[0.015] border border-white/[0.06] space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-400/20 flex items-center justify-center text-cyan-300">
                    <Zap className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">Ephemeral resources</h3>
                  <p className="text-xs text-slate-300/85 leading-relaxed">
                    Voice rooms spawn on demand and purge cleanly within 1.5 seconds once empty, leaving zero dead rooms behind.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white/[0.015] border border-white/[0.06] space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-400/20 flex items-center justify-center text-purple-300">
                    <Lock className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">Confidential transcripts</h3>
                  <p className="text-xs text-slate-300/85 leading-relaxed">
                    Ticket archives save as encrypted HTML transcripts accessible only to authorized staff and the original ticket author.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white/[0.015] border border-white/[0.06] space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-400/20 flex items-center justify-center text-emerald-300">
                    <Activity className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">Decoupled operations</h3>
                  <p className="text-xs text-slate-300/85 leading-relaxed">
                    A surge in temporary voice hubs never slows down ticket support or security defense triggers.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Product Suite */}
          <section
            id="bots"
            aria-labelledby="products-title"
            className="scroll-mt-32 lg:scroll-mt-24 py-14 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-b border-white/[0.08]"
          >
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div className="space-y-2 max-w-xl">
                <div className="font-mono text-xs text-slate-400">
                  Product suite
                </div>
                <h2
                  id="products-title"
                  className="text-2xl sm:text-3xl font-semibold text-white tracking-tight"
                >
                  The SyncInk bot ecosystem
                </h2>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Filter by bot below to inspect specifications, invites, and web console endpoints.
                </p>
              </div>

              {/* Liquid Metaball Filter Tabs */}
              <LiquidCluster
                persistKey="about-bot-suite"
                activeId={selectedBot}
                onSelect={(id) => setSelectedBot(id as BotFilter)}
                scrollable
                className="p-1 rounded-full liquid-glass liquid-glass-capsule shrink-0 max-w-full"
                pillTint="rgba(255, 255, 255, 0.16)"
                items={[
                  { id: "all", label: "All bots" },
                  { id: "ticket", label: "Ticket" },
                  { id: "voice", label: "Voice" },
                  { id: "radio", label: "Radio" },
                  { id: "security", label: "Security" },
                ]}
              />
            </div>

            <motion.div
              key={selectedBot}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
                {visibleBots.map((bot) => (
                  <article
                    key={bot.id}
                    className="liquid-glass liquid-glass-surface lg-chromatic p-5 sm:p-7 rounded-2xl"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-white/[0.06]">
                      <div className="flex items-start sm:items-center gap-4 min-w-0">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#060812] border border-white/[0.1] flex items-center justify-center shrink-0 overflow-hidden p-1.5">
                          {bot.useNextImage ? (
                            <Image
                              src={bot.logo}
                              alt={bot.logoAlt}
                              width={52}
                              height={52}
                              className="object-contain rounded-lg select-none"
                            />
                          ) : (
                            <img
                              src={bot.logo}
                              alt={bot.logoAlt}
                              className="w-full h-full rounded-lg object-cover select-none"
                            />
                          )}
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-slate-300">
                              {bot.availability}
                            </span>
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/[0.02] border border-white/[0.06] text-slate-400">
                              {bot.runtime}
                            </span>
                          </div>
                          <h3 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
                            {bot.name}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-400 leading-snug">
                            {bot.tagline}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">
                        {bot.metaText && (
                          <span className="px-3 py-2 rounded-lg bg-[#060812] border border-white/[0.06] text-[11px] font-mono text-slate-400 w-full sm:w-auto text-center">
                            {bot.metaText}
                          </span>
                        )}

                        {bot.primaryAction.external ? (
                          <a
                            href={bot.primaryAction.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="motion-btn-smooth flex-1 sm:flex-initial h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 touch-manipulation"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>{bot.primaryAction.label}</span>
                          </a>
                        ) : (
                          <Link
                            href={bot.primaryAction.href}
                            className="motion-btn-smooth flex-1 sm:flex-initial h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 touch-manipulation"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            <span>{bot.primaryAction.label}</span>
                          </Link>
                        )}

                        {bot.secondaryAction && (
                          <Link
                            href={bot.secondaryAction.href}
                            className="motion-btn-smooth flex-1 sm:flex-initial h-9 px-3.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-200 hover:text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 touch-manipulation"
                          >
                            {bot.id === "radio" ? (
                              <Radio className="w-3.5 h-3.5 text-slate-400" />
                            ) : (
                              <Layers className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            <span>{bot.secondaryAction.label}</span>
                          </Link>
                        )}

                        {bot.tertiaryAction && (
                          <Link
                            href={bot.tertiaryAction.href}
                            className="motion-btn-smooth h-9 px-3 rounded-lg bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.06] text-slate-300 hover:text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 touch-manipulation"
                          >
                            <span>{bot.tertiaryAction.label}</span>
                            <ArrowRight className="w-3 h-3 text-slate-400" />
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-5">
                      {bot.highlights.map((h) => (
                        <div key={h.title} className="space-y-1.5">
                          <h4 className="text-xs sm:text-sm font-medium text-white flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{h.title}</span>
                          </h4>
                          <p className="text-xs text-slate-400 leading-relaxed pl-5">
                            {h.desc}
                          </p>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
            </motion.div>
          </section>

          {/* Interactive Architecture Breakdown */}
          <section
            id="architecture"
            aria-labelledby="tech-title"
            className="scroll-mt-32 lg:scroll-mt-24 py-14 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-b border-white/[0.06]"
          >
            <div className="max-w-2xl mb-8 space-y-2">
              <div className="font-mono text-xs text-slate-400">
                Under the hood
              </div>
              <h2
                id="tech-title"
                className="text-2xl sm:text-3xl font-semibold text-white tracking-tight"
              >
                Architected for stability and low latency
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Select any infrastructure layer to inspect how our Discord workers, databases, and web dashboard stay decoupled.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Layer Selector (Liquid Droplet Rail: Horizontal on Mobile, Vertical on Desktop) */}
              <div className="lg:col-span-5 min-w-0">
                <LiquidCluster
                  persistKey="about-arch-layers"
                  verticalOnDesktop
                  scrollable
                  activeId={activeLayer}
                  onSelect={(id) => setActiveLayer(id)}
                  roundedClass="rounded-xl"
                  className="p-1.5 rounded-2xl liquid-glass liquid-glass-surface border border-white/[0.08]"
                  itemClassName="!px-3 sm:!px-3.5 !py-2.5 lg:!py-3.5 !justify-start lg:!justify-between !text-left lg:!w-full"
                  pillTint="rgba(255, 255, 255, 0.16)"
                  items={ARCHITECTURE_LAYERS.map((layer) => {
                    const Icon = layer.icon;
                    const active = activeLayer === layer.id;
                    return {
                      id: layer.id,
                      label: (
                        <div className="flex items-center gap-2.5 sm:gap-3 lg:w-full min-w-0">
                          <div
                            className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                              active
                                ? "bg-blue-500/20 border-blue-400/40 text-blue-300"
                                : "bg-white/[0.04] border-white/[0.08] text-slate-400"
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </div>
                          <div className="min-w-0 lg:flex-1 text-left">
                            <div className="text-xs sm:text-sm font-medium text-white whitespace-nowrap lg:whitespace-normal">
                              {layer.title}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 hidden lg:block truncate">
                              {layer.tag}
                            </div>
                          </div>
                          <ChevronRight
                            className={`w-4 h-4 ml-auto hidden lg:block transition-transform ${
                              active ? "text-blue-200 translate-x-0.5" : "text-slate-500"
                            }`}
                          />
                        </div>
                      ),
                    };
                  })}
                />
              </div>

              {/* Detail Panel (Direct GPU Transition — zero exit blank flash) */}
              <div className="lg:col-span-7">
                <motion.div
                  key={currentLayer.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="liquid-glass liquid-glass-elevated lg-chromatic p-5 sm:p-8 rounded-2xl space-y-5"
                >
                    <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/[0.06]">
                      <div>
                        <div className="font-mono text-[11px] text-blue-400 mb-1">
                          {currentLayer.tag}
                        </div>
                        <h3 className="text-lg sm:text-xl font-semibold text-white">
                          {currentLayer.title}
                        </h3>
                      </div>
                      <ActiveLayerIcon className="w-5 h-5 text-slate-400 shrink-0 mt-1" />
                    </div>

                    <p className="text-sm text-slate-300 leading-relaxed">
                      {currentLayer.summary}
                    </p>

                    <ul className="space-y-2.5 pt-1">
                      {currentLayer.details.map((line) => (
                        <li
                          key={line}
                          className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-400 leading-relaxed"
                        >
                          <CheckCircle2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
              </div>
            </div>
          </section>

          {/* Governance & Public Directory */}
          <section
            id="resources"
            aria-labelledby="governance-title"
            className="scroll-mt-32 lg:scroll-mt-24 py-14 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-b border-white/[0.06]"
          >
            <div className="max-w-2xl mb-8 space-y-2">
              <div className="font-mono text-xs text-slate-400">
                Governance &amp; resources
              </div>
              <h2
                id="governance-title"
                className="text-2xl sm:text-3xl font-semibold text-white tracking-tight"
              >
                Public standards and transparency
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Structured documentation, server policies, and direct pathways for team applications.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  href: "/rules",
                  icon: BookOpen,
                  title: "Community Rules",
                  desc: "Behavior policies, bot usage guidelines, and moderation standards across SyncInk servers.",
                },
                {
                  href: "/faq",
                  icon: HelpCircle,
                  title: "Frequently Asked Questions",
                  desc: "Guides covering permissions, /setup configuration, voice hubs, and troubleshooting.",
                },
                {
                  href: "/privacy",
                  icon: Lock,
                  title: "Privacy Policies",
                  desc: "Documentation of data retention, transcript encryption, and minimal data protocols.",
                },
                {
                  href: "/terms",
                  icon: FileCheck,
                  title: "Terms of Service",
                  desc: "Conditions governing bot invitations, web dashboard usage, and API interactions.",
                },
                {
                  href: "/apply",
                  icon: Sparkles,
                  title: "Join the Team",
                  desc: "Application portal for community moderators, support staff, and software developers.",
                },
              ].map((card) => (
                <Link
                  key={card.href}
                  href={card.href}
                  className="group p-5 rounded-xl bg-white/[0.015] border border-white/[0.06] hover:border-white/[0.15] hover:bg-white/[0.03] transition-all space-y-2.5 touch-manipulation"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-200">
                      <card.icon className="w-4 h-4" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-300/85 leading-relaxed">
                    {card.desc}
                  </p>
                </Link>
              ))}

              <a
                href="mailto:support@syncink.site"
                className="group p-5 rounded-xl bg-white/[0.015] border border-white/[0.06] hover:border-white/[0.15] hover:bg-white/[0.03] transition-all space-y-2.5 touch-manipulation"
              >
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-200">
                    <Mail className="w-4 h-4" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
                </div>
                <h3 className="text-sm font-semibold text-white">
                  Business Email
                </h3>
                <p className="text-xs text-slate-300/85 leading-relaxed">
                  Official support, partnerships, and business inquiries via{" "}
                  <span className="font-mono text-white">support@syncink.site</span>.
                </p>
              </a>
            </div>
          </section>

          {/* Call To Action */}
          <section
            aria-labelledby="community-cta-title"
            className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto"
          >
            <LiquidGlass variant="surface" accent="blue" physics className="p-6 sm:p-10 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl relative z-10">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-slate-300">
                  <Users className="w-3.5 h-3.5 text-blue-300" />
                  <span>SyncInk Community</span>
                </div>
                <h2
                  id="community-cta-title"
                  className="text-xl sm:text-2xl font-semibold text-white tracking-tight"
                >
                  Ready to deploy in your server?
                </h2>
                <p className="text-xs sm:text-sm text-slate-300/85 leading-relaxed">
                  Connect with our developer community or open the Multi-Bot Console to configure your bots right away.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 relative z-10">
                <LiquidButton
                  href="https://discord.gg/PmxfJwmQuB"
                  external
                  tone="primary"
                  physicsGroup="about-cta"
                  className="h-10 px-5 rounded-full text-xs sm:text-sm font-medium"
                >
                  <span>Join Support Discord</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </LiquidButton>

                <LiquidButton
                  href="/dashboard"
                  tone="glass"
                  physicsGroup="about-cta"
                  className="h-10 px-5 rounded-full text-xs sm:text-sm font-medium"
                >
                  <Layers className="w-3.5 h-3.5 text-sky-300" />
                  <span>Multi-Bot Console</span>
                </LiquidButton>
              </div>
            </LiquidGlass>
          </section>
        </main>

        <PublicFooter />
      </div>
    </MotionConfig>
  );
}
