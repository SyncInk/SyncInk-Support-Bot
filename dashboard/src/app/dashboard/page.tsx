"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Shield,
  MessageSquare,
  Radio,
  ExternalLink,
  ChevronRight,
  Activity,
  Layers,
  Sparkles,
  Lock,
  CheckCircle2,
  Users,
  Settings,
  ArrowRight,
  LifeBuoy,
  ClipboardList,
  RotateCcw,
  Crown,
  FileText,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { MotionConfig } from "framer-motion";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { LiquidGlass, LiquidButton } from "@/components/liquid/LiquidSurface";
import { SYNCINK_INVITE_URLS } from "@/lib/invites";
import { DISCORD_CUSTOM_EMOJIS } from "@/lib/custom-emojis";

interface CurrentUser {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  isOwner?: boolean;
  isAdmin?: boolean;
  isStaff?: boolean;
  role?: string;
}

export default function MasterDashboardHub() {
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [securityStats, setSecurityStats] = useState({
    jailedCount: 0,
    whitelistCount: 0,
    incidentCount: 0,
    modCasesCount: 0,
    violationsCount: 0,
  });
  const [raidState, setRaidState] = useState("NORMAL");
  const [reportCount, setReportCount] = useState<number | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // 1. Authenticate user & load profile
  useEffect(() => {
    async function loadUser() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.status === 401) {
          router.push("/login?redirect=/dashboard");
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user) {
            setCurrentUser(data.user);
          } else {
            router.push("/login?redirect=/dashboard");
            return;
          }
        }
      } catch (err) {
        console.error("Auth verification failed:", err);
      } finally {
        setAuthLoading(false);
      }
    }
    loadUser();
  }, [router]);

  // 2. Fetch ecosystem statistics
  useEffect(() => {
    async function loadStats() {
      try {
        // Fetch security telemetry
        const secRes = await fetch("/api/security");
        if (secRes.ok) {
          const secData = await secRes.json();
          if (secData.stats) {
            setSecurityStats({
              jailedCount: secData.stats.jailedCount || 0,
              whitelistCount: secData.stats.whitelistCount || 0,
              incidentCount: secData.stats.incidentCount || 0,
              modCasesCount: secData.stats.modCasesCount || 0,
              violationsCount: secData.stats.violationsCount || 0,
            });
          }
          if (secData.raidState) {
            setRaidState(secData.raidState);
          }
        }

        // Fetch recovery reports count
        const repRes = await fetch("/api/reports");
        if (repRes.ok) {
          const repData = await repRes.json();
          if (Array.isArray(repData.reports)) {
            setReportCount(repData.reports.length);
          }
        }
      } catch (e) {
        console.error("Ecosystem telemetry error:", e);
      } finally {
        setStatsLoading(false);
      }
    }
    loadStats();
  }, []);

  const isOwner =
    currentUser?.isOwner ||
    currentUser?.id === "930306512864280607" ||
    currentUser?.id === "admin";
  const isPrivilegedStaff =
    isOwner || currentUser?.isAdmin || currentUser?.isStaff;

  const getAvatarUrl = (user: CurrentUser | null) => {
    if (!user) return "https://cdn.discordapp.com/embed/avatars/0.png";
    if (user.id === "admin" || user.avatar?.includes("syncink-admin")) {
      return "/syncink-admin.jpg";
    }
    if (user.avatar) {
      if (user.avatar.startsWith("http") || user.avatar.startsWith("/")) return user.avatar;
      const ext = user.avatar.startsWith("a_") ? "gif" : "png";
      return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
    }
    const idx = Math.abs(parseInt(user.id || "0", 10) % 5);
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  };

  if (authLoading) {
    return (
      <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-slate-100 flex flex-col font-sans overflow-x-hidden relative">
        <PublicNavbar />
        <main className="flex-1 flex items-center justify-center p-6">
          <LiquidGlass variant="modal" accent="blue" className="max-w-md w-full rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl liquid-glass liquid-glass-pill flex items-center justify-center">
              <RefreshCw className="w-6 h-6 text-blue-400 animate-spin" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-white">Loading Bot Operations</h3>
              <p className="text-xs text-slate-400">Verifying authenticated session...</p>
            </div>
          </LiquidGlass>
        </main>
      </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen text-slate-100 flex flex-col font-sans overflow-x-hidden selection:bg-blue-600 selection:text-white relative pb-20">
      <PublicNavbar />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {/* Top Command Center Header */}
        <LiquidGlass variant="panel" accent="blue" className="rounded-2xl p-5 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="liquid-glass liquid-glass-pill lg-chromatic inline-flex items-center gap-2 px-3 py-1 rounded-full text-blue-300 font-mono text-[11px] mb-3">
                <Shield className="w-3.5 h-3.5 text-blue-400" />
                <span>SyncInk bot operations console</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-semibold text-white tracking-tight">
                Unified Support Bot Dashboard
              </h1>
              <p className="text-xs sm:text-sm text-slate-300/85 mt-2 max-w-2xl leading-relaxed">
                Centralized management for incident recovery, server automod defense, ticket archives, and developer governance.
              </p>
            </div>

            {/* Authenticated Identity Pill */}
            {currentUser && (
              <div className="flex items-center gap-3.5 p-3.5 sm:p-4 rounded-2xl liquid-glass liquid-glass-subtle shrink-0">
                <div className="relative">
                  <Image
                    src={getAvatarUrl(currentUser)}
                    alt={`${currentUser.username} avatar`}
                    width={44}
                    height={44}
                    className="w-11 h-11 rounded-xl object-cover border border-white/10"
                  />
                  <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#0b0e1d]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[160px]">
                      {currentUser.id === "admin"
                        ? "SyncInk Admin"
                        : currentUser.global_name || currentUser.username}
                    </span>
                    {currentUser.id === "admin" ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-purple-500/15 text-purple-300 border border-purple-500/30">
                        SyncInk Admin
                      </span>
                    ) : isOwner ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                        <Image
                          src={DISCORD_CUSTOM_EMOJIS.owner.url}
                          alt={DISCORD_CUSTOM_EMOJIS.owner.alt}
                          width={12}
                          height={12}
                          className="w-3 h-3 object-contain inline-block"
                        />
                        <span>Owner</span>
                      </span>
                    ) : isPrivilegedStaff ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-blue-500/15 text-blue-300 border border-blue-500/30">
                        {currentUser.role || "Staff"}
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Verified
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5 flex items-center gap-2">
                    <span className="text-slate-500">Discord ID: {currentUser.id}</span>
                    <span className="text-slate-600">•</span>
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" />
                      <span>Encrypted</span>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </LiquidGlass>

        {/* ========================================================= */}
        {/* LIVE ECOSYSTEM STATUS BAR */}
        {/* ========================================================= */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Tile 1: Security Shield */}
          <LiquidGlass variant="surface" accent="emerald" physicsGroup="dashboard-telemetry" magnetic={0.1} className="p-4 sm:p-5 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Raid Shield
              </div>
              <div className="text-sm sm:text-base font-black text-white flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{raidState}</span>
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                {securityStats.jailedCount} Quarantined
              </div>
            </div>
          </LiquidGlass>

          {/* Tile 2: Incident Recovery */}
          <LiquidGlass variant="surface" accent="blue" physicsGroup="dashboard-telemetry" magnetic={0.1} className="p-4 sm:p-5 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-400 shrink-0">
              <LifeBuoy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Recovery Desk
              </div>
              <div className="text-sm sm:text-base font-black text-white mt-0.5">
                {reportCount !== null ? `${reportCount} Total Reports` : "Active"}
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                Two-Way Discord Mirror
              </div>
            </div>
          </LiquidGlass>

          {/* Tile 3: Ticket System */}
          <LiquidGlass variant="surface" accent="cyan" physicsGroup="dashboard-telemetry" magnetic={0.1} className="p-4 sm:p-5 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-400 shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Ticket Engine
              </div>
              <div className="text-sm sm:text-base font-black text-white mt-0.5">
                6 Categories
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                Private HTML Transcripts
              </div>
            </div>
          </LiquidGlass>

          {/* Tile 4: AutoMod Defense */}
          <LiquidGlass variant="surface" accent="amber" physicsGroup="dashboard-telemetry" magnetic={0.1} className="p-4 sm:p-5 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                AutoMod Filters
              </div>
              <div className="text-sm sm:text-base font-black text-white mt-0.5">
                {securityStats.violationsCount} Filtered
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                Anti-Nuke Velocity Active
              </div>
            </div>
          </LiquidGlass>
        </div>

        {/* ========================================================= */}
        {/* COMMAND CENTERS GRID */}
        {/* ========================================================= */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* CARD 1: DATA LOSS RECOVERY & INCIDENT DESK */}
          <LiquidGlass variant="panel" accent="blue" physicsGroup="dashboard-hub" className="p-6 sm:p-7 rounded-2xl flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-600/15 border border-blue-400/30 flex items-center justify-center text-blue-400 shadow-sm">
                  <LifeBuoy className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-500/15 text-blue-300 border border-blue-400/30">
                  Recovery Portal
                </span>
              </div>
              <h2 className="text-xl font-bold text-white group-hover:text-blue-300 transition-colors">
                Incident &amp; Data Recovery Desk
              </h2>
              <p className="text-xs text-slate-300/85 mt-2 leading-relaxed">
                Experiencing missing ticket transcripts, accidental channel wipe, or bot disruptions? Open a recovery inquiry with private two-way chat with staff and engineering leads.
              </p>
              <div className="mt-5 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Direct browser-to-Discord thread synchronization</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Secure attachment permissions managed by staff</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Dedicated staff escalation channel</span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5">
              <LiquidButton
                href="/report"
                tone="primary"
                className="w-full py-3 px-4 rounded-full font-bold text-xs"
              >
                <span>Open Recovery Desk</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </LiquidButton>
            </div>
          </LiquidGlass>

          {/* CARD 2: SUPPORT SERVER SECURITY & AUTOMOD */}
          <LiquidGlass variant="panel" accent="red" physicsGroup="dashboard-hub" className="p-6 sm:p-7 rounded-2xl flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-red-600/15 border border-red-400/30 flex items-center justify-center text-red-400 shadow-sm">
                  <Shield className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-red-500/15 text-red-300 border border-red-400/30">
                  Defense Engine
                </span>
              </div>
              <h2 className="text-xl font-bold text-white group-hover:text-red-300 transition-colors">
                Support Security &amp; AutoMod
              </h2>
              <p className="text-xs text-slate-300/85 mt-2 leading-relaxed">
                Automated security engine protecting the official SyncInk Support Server. Manage velocity dampeners, auto-quarantine, security thresholds, and export audit reports.
              </p>
              <div className="mt-5 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Real-time raid velocity monitor and quarantine</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Customizable spam &amp; invite link filters</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Audited incident history and JSON/CSV export</span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5">
              <LiquidButton
                href="/dashboard/security"
                tone="danger"
                className="w-full py-3 px-4 rounded-full font-bold text-xs"
              >
                <span>Launch Security Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </LiquidButton>
            </div>
          </LiquidGlass>

          {/* CARD 3: TICKET BOT & TRANSCRIPTS */}
          <LiquidGlass variant="panel" accent="blue" physicsGroup="dashboard-hub" className="p-6 sm:p-7 rounded-2xl flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600/15 border border-indigo-400/30 flex items-center justify-center text-indigo-400 shadow-sm">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-indigo-500/15 text-indigo-300 border border-indigo-400/30">
                  Support Engine
                </span>
              </div>
              <h2 className="text-xl font-bold text-white group-hover:text-indigo-300 transition-colors">
                Ticket Bot &amp; Transcripts
              </h2>
              <p className="text-xs text-slate-300/85 mt-2 leading-relaxed">
                Configure private thread ticket departments, staff claim actions, embed panels, and view encrypted HTML transcripts directly in your browser.
              </p>
              <div className="mt-5 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Private threads organized by 6 departments</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>HTML transcripts retained with attachments</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Staff transfer and claim button interactions</span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5">
              <LiquidButton
                href="/dashboard/tickets"
                tone="primary"
                className="w-full py-3 px-4 rounded-full font-bold text-xs"
              >
                <span>Launch Ticket Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </LiquidButton>
            </div>
          </LiquidGlass>

          {/* CARD 4: MEMBER APPLICATIONS PANEL */}
          <LiquidGlass variant="panel" accent="purple" physicsGroup="dashboard-hub" className="p-6 sm:p-7 rounded-2xl flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-violet-600/15 border border-violet-400/30 flex items-center justify-center text-violet-400 shadow-sm">
                  <ClipboardList className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-violet-500/15 text-violet-300 border border-violet-400/30">
                  Staff &amp; Dev Roster
                </span>
              </div>
              <h2 className="text-xl font-bold text-white group-hover:text-violet-300 transition-colors">
                Candidate Applications
              </h2>
              <p className="text-xs text-slate-300/85 mt-2 leading-relaxed">
                Review and evaluate submissions for Staff and Developer roles. Inspect applicant questionnaires, evaluate experience, and store confidential reviewer feedback.
              </p>
              <div className="mt-5 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Verified applicant background questionnaire</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Application status toggling: Pending, Accepted, Rejected</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Internal team notes and audit logging</span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5">
              <LiquidButton
                href="/dashboard/applications"
                tone="purple"
                className="w-full py-3 px-4 rounded-full font-bold text-xs"
              >
                <span>Open Applications Panel</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </LiquidButton>
            </div>
          </LiquidGlass>

          {/* CARD 5: CONFIDENTIAL OWNER / ADMIN GOVERNANCE CONSOLE */}
          {/* Strictly restricted and hidden from normal members */}
          {(isOwner || currentUser?.isAdmin) && (
            <LiquidGlass variant="panel" accent="amber" physicsGroup="dashboard-hub" className="p-6 sm:p-7 rounded-2xl flex flex-col justify-between group">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shadow-sm">
                    <Crown className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-400/30 flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Confidential Governance</span>
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white group-hover:text-amber-300 transition-colors">
                  Executive Admin Console
                </h2>
                <p className="text-xs text-slate-300/85 mt-2 leading-relaxed">
                  Dedicated control room for the primary owner and administrators. Manage team role assignments, configure website parameters, and supervise recovery cases.
                </p>
                <div className="mt-5 space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Role assignments: Owner, Admin, Developer, Staff</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Live data loss recovery desk queue management</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Immutable administrative audit trail</span>
                  </div>
                </div>
              </div>
              <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5">
                <LiquidButton
                  href="/dashboard/admin"
                  tone="amber"
                  className="w-full py-3 px-4 rounded-full font-bold text-xs"
                >
                  <Crown className="w-3.5 h-3.5 text-amber-300" />
                  <span>Enter Governance Console</span>
                  <ArrowRight className="w-3.5 h-3.5 text-amber-300" />
                </LiquidButton>
              </div>
            </LiquidGlass>
          )}

          {/* CARD 6: SYNCINK RADIO & AUDIA AI */}
          <LiquidGlass variant="panel" accent="purple" physicsGroup="dashboard-hub" className="p-6 sm:p-7 rounded-2xl flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-600/15 border border-purple-400/30 flex items-center justify-center text-purple-400 shadow-sm">
                  <Radio className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-500/15 text-purple-300 border border-purple-400/30 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-purple-400" />
                  <span>Audia AI Engine • Live</span>
                </span>
              </div>
              <h2 className="text-xl font-bold text-white group-hover:text-purple-300 transition-colors">
                SyncInk Radio &amp; Audia AI
              </h2>
              <p className="text-xs text-slate-300/85 mt-2 leading-relaxed">
                High-fidelity 24/7 Discord music streaming and radio directory powered natively by Audia AI. Manage AutoPlay taste models, browse global radio stations, and control playback telemetry.
              </p>
              <div className="mt-5 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>48kHz Opus hardware-aligned stereo audio pipeline</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Audia AI continuous AutoPlay with personal taste learning</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Worldwide 24/7 radio stations &amp; Lo-Fi focus beats</span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-2.5">
              <LiquidButton
                href="/dashboard/radio"
                tone="purple"
                className="w-full py-3 px-4 rounded-full font-bold text-xs"
              >
                <span>Launch Radio Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </LiquidButton>
              <LiquidButton
                href={SYNCINK_INVITE_URLS.radio}
                external
                tone="glass"
                className="w-full py-2.5 px-4 rounded-full font-semibold text-xs text-slate-200"
              >
                <span>Invite SyncInk Radio</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-300" />
              </LiquidButton>
            </div>
          </LiquidGlass>
        </div>

        {/* ========================================================= */}
        {/* SECURITY & DATA INTEGRITY COMMITMENT */}
        {/* ========================================================= */}
        <LiquidGlass variant="subtle" className="p-5 sm:p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-300">
          <div className="flex items-center gap-3">
            <Lock className="w-4 h-4 text-blue-400 shrink-0" />
            <div>
              <span className="font-semibold text-white">Platform Security Standard:</span> Webhook endpoints, OAuth2 tokens, and database sessions are strictly encrypted with TLS 1.3 and zero client-side credential exposure.
            </div>
          </div>
          <div className="flex items-center gap-4 shrink-0 font-medium">
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
            <span>•</span>
            <Link href="/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
            <span>•</span>
            <Link href="/rules" className="hover:text-white transition-colors">
              Rules
            </Link>
          </div>
        </LiquidGlass>
      </main>

      <PublicFooter />
    </div>
    </MotionConfig>
  );
}
