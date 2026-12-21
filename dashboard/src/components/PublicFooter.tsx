import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Mail } from "lucide-react";
import { SUPPORT_SERVER_INVITE_URL } from "@/lib/invites";

const PLATFORM_LINKS = [
  { label: "About", href: "/about" },
  { label: "Updates", href: "/updates" },
  { label: "Incident Desk", href: "/report" },
  { label: "FAQ", href: "/faq" },
  { label: "Radio Architecture", href: "/radio/architecture" },
  { label: "Server Rules", href: "/rules" },
  { label: "Join Team", href: "/apply" },
];

const LEGAL_LINKS = [
  { label: "Multi-Bot Console", href: "/dashboard" },
  { label: "AI Usage Policy", href: "/rules#ai-rules" },
  { label: "Server Terms", href: "/terms" },
  { label: "Server Privacy", href: "/privacy" },
  { label: "Ticket Terms", href: "/dashboard/tickets/terms" },
  { label: "Ticket Privacy", href: "/dashboard/tickets/privacy" },
];

const ECOSYSTEM_ITEMS = [
  {
    name: "SyncInk Ticket Bot",
    desc: "Private-thread ticketing and encrypted HTML transcripts",
    href: "/#ticket-bot",
    meta: "Public",
  },
  {
    name: "SyncInk Voice Bot",
    desc: "Join-to-create temporary voice hubs with auto-purge",
    href: "/#voice-bot",
    meta: "Public",
  },
  {
    name: "SyncInk Radio · Audia AI",
    desc: "High-fidelity 48kHz Opus streaming and taste-vector AutoPlay",
    href: "/#radio-bot",
    meta: "Live",
  },
  {
    name: "Support & Security Bot",
    desc: "Automated raid dampening, quarantine, and telemetry",
    href: "/#security-bot",
    meta: "Shield",
  },
];

export function PublicFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="w-full relative mt-8 liquid-glass liquid-glass-surface border-t border-white/[0.12] border-x-0 border-b-0 text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14 pb-10 md:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
            >
              <div className="relative h-8 w-8 rounded-full overflow-hidden border border-purple-400/35 bg-black shadow-[0_0_14px_rgba(124,58,237,0.25)] shrink-0">
                <Image
                  src="/syncink-main-logo.png"
                  alt="SyncInk"
                  fill
                  sizes="32px"
                  className="object-cover scale-[1.52]"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-white tracking-tight">
                  SyncInk
                </span>
                <span className="font-mono text-[11px] text-slate-400">.site</span>
              </div>
            </Link>

            <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed max-w-sm">
              Dedicated Discord bots, web consoles, and automated server defense engineered for reliable community operations.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href="/updates"
                className="liquid-glass liquid-glass-pill inline-flex items-center gap-2 px-3 min-h-[36px] py-1.5 rounded-full text-[11px] font-mono text-slate-200 hover:text-white transition-colors touch-manipulation"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] shrink-0" />
                <span>All systems operational</span>
              </Link>

              <a
                href={SUPPORT_SERVER_INVITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass liquid-glass-pill inline-flex items-center gap-1 px-3 min-h-[36px] py-1.5 rounded-full text-[11px] text-slate-300 hover:text-white transition-colors touch-manipulation"
              >
                <span>Discord</span>
                <ArrowUpRight className="w-3 h-3 text-slate-400" />
              </a>

              <a
                href="mailto:support@syncink.site"
                aria-label="Email SyncInk Business Support at support@syncink.site"
                className="liquid-glass liquid-glass-pill inline-flex items-center gap-1.5 px-3 min-h-[36px] py-1.5 rounded-full text-[11px] text-slate-200 hover:text-white transition-colors touch-manipulation"
              >
                <Mail className="w-3 h-3 text-blue-300 shrink-0" />
                <span>support@syncink.site</span>
              </a>
            </div>
          </div>

          {/* Mobile 2-Column Wrapper for Platform + Legal Links */}
          <div className="grid grid-cols-2 gap-8 lg:col-span-4">
            <div className="space-y-3">
              <h4 className="text-xs font-medium text-slate-200">Platform</h4>
              <ul className="space-y-2 text-[13px]">
                {PLATFORM_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={item.href.startsWith("/dashboard") ? false : undefined}
                      className="link-underline text-slate-400 hover:text-white transition-colors inline-flex items-center min-h-[36px] py-1.5 touch-manipulation"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-medium text-slate-200">Legal & Access</h4>
              <ul className="space-y-2 text-[13px]">
                {LEGAL_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={item.href.startsWith("/dashboard") ? false : undefined}
                      className="link-underline text-slate-400 hover:text-white transition-colors inline-flex items-center min-h-[36px] py-1.5 touch-manipulation"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Clean Stacked Product Suite */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-xs font-medium text-slate-200">Product suite</h4>
              <div className="flex items-center gap-3">
                <Link
                  href="/radio/architecture/download"
                  className="text-[11px] font-mono text-slate-400 hover:text-white transition-colors inline-flex items-center min-h-[36px] px-1 touch-manipulation"
                >
                  Radio Blueprints
                </Link>
                <Link
                  href="/audia"
                  className="text-[11px] font-mono text-slate-400 hover:text-white transition-colors inline-flex items-center min-h-[36px] px-1 touch-manipulation"
                >
                  Audia Spec
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {ECOSYSTEM_ITEMS.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  prefetch={item.href.startsWith("/dashboard") ? false : undefined}
                  className="group liquid-glass liquid-glass-subtle flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl transition-all touch-manipulation"
                >
                  <div className="min-w-0 relative z-10">
                    <div className="text-xs font-medium text-slate-100 group-hover:text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                      {item.desc}
                    </div>
                  </div>
                  <span className="relative z-10 font-mono text-[10px] text-slate-300 px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.1] shrink-0">
                    {item.meta}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Compact Links */}
        <div className="mt-10 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="tabular-nums">
            ©{" "}{year}{" "}SyncInk. All rights reserved.
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link href="/about" className="hover:text-slate-300 transition-colors inline-flex items-center min-h-[36px] px-1 py-1.5 touch-manipulation">
              About
            </Link>
            <Link href="/updates" className="hover:text-slate-300 transition-colors inline-flex items-center min-h-[36px] px-1 py-1.5 touch-manipulation">
              Updates
            </Link>
            <Link href="/rules" className="hover:text-slate-300 transition-colors inline-flex items-center min-h-[36px] px-1 py-1.5 touch-manipulation">
              Rules
            </Link>
            <Link href="/faq" className="hover:text-slate-300 transition-colors inline-flex items-center min-h-[36px] px-1 py-1.5 touch-manipulation">
              FAQ
            </Link>
            <Link href="/terms" className="hover:text-slate-300 transition-colors inline-flex items-center min-h-[36px] px-1 py-1.5 touch-manipulation">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-slate-300 transition-colors inline-flex items-center min-h-[36px] px-1 py-1.5 touch-manipulation">
              Privacy
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
