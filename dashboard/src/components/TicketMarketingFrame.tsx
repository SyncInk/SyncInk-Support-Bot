"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { spring, transition } from "@/lib/motion-tokens";
import { LiquidButton, LiquidCluster } from "@/components/liquid/LiquidSurface";
import {
  Shield,
  BookOpen,
  HelpCircle,
  Activity,
  FileText,
  Lock,
  ExternalLink,
  Menu,
  X,
  Sparkles,
  MessageSquare,
} from "lucide-react";
import { PublicFooter } from "@/components/PublicFooter";
import { SYNCINK_INVITE_URLS } from "@/lib/invites";

const SUPPORT_URL = "https://discord.gg/PmxfJwmQuB";
const INVITE_URL = SYNCINK_INVITE_URLS.ticket;

interface MarketingAction {
  label: string;
  href?: string;
  to?: string;
  tone?: "primary" | "secondary";
  external?: boolean;
}

interface TicketMarketingFrameProps {
  active?: "privacy" | "terms" | "faqs" | "guides" | "status" | "overview";
  eyebrow?: string;
  eyebrowIcon?: React.ReactNode;
  title: string;
  description: string;
  actions?: MarketingAction[];
  children: React.ReactNode;
}

export function TicketMarketingFrame({
  active,
  eyebrow,
  eyebrowIcon,
  title,
  description,
  actions = [],
  children,
}: TicketMarketingFrameProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: "/dashboard/tickets/guides", label: "Setup Guides", icon: BookOpen, id: "guides" },
    { href: "/dashboard/tickets/faq", label: "FAQ", icon: HelpCircle, id: "faqs" },
    { href: "/dashboard/tickets/status", label: "System Status", icon: Activity, id: "status" },
    { href: "/dashboard/tickets/privacy", label: "Privacy Policy", icon: Lock, id: "privacy" },
    { href: "/dashboard/tickets/terms", label: "Terms of Service", icon: FileText, id: "terms" },
  ];

  const activeId =
    navLinks.find((n) => pathname === n.href || active === n.id)?.id || "";

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen text-slate-100 flex flex-col font-sans overflow-x-clip selection:bg-[#8b4cff]/30 selection:text-white">
      {/* Sticky Floating Liquid Glass Navigation Capsule */}
      <header className="sticky top-3 z-50 w-full px-3 sm:px-6 lg:px-8 pointer-events-none">
        <div className="max-w-7xl mx-auto pointer-events-auto">
          <div className="site-header-capsule lg-chromatic rounded-full px-3 sm:px-5 h-14 sm:h-[60px] flex items-center justify-between gap-2 relative min-w-0">
            {/* Brand Logo & Name */}
            <Link
              href="/dashboard/tickets"
              prefetch={false}
              className="flex items-center gap-3 group focus:outline-none relative z-10 min-w-0 shrink"
            >
              <div className="relative h-9 w-9 rounded-full overflow-hidden border border-purple-400/35 bg-black shadow-[0_0_16px_rgba(124,58,237,0.28)] group-hover:scale-105 transition-transform shrink-0">
                <Image
                  src="/syncink-main-logo.png"
                  alt="SyncInk"
                  fill
                  sizes="36px"
                  className="object-cover scale-[1.52]"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm sm:text-base font-semibold text-white tracking-tight group-hover:text-blue-300 transition-colors whitespace-nowrap truncate">
                    SyncInk Ticket
                  </span>
                  <span className="hidden xl:inline-flex px-2 py-0.5 text-[10px] font-mono bg-white/[0.06] text-slate-200 border border-white/[0.12] rounded-full shrink-0">
                    Tickets
                  </span>
                </div>
                <span className="hidden xl:block text-[11px] text-slate-400 whitespace-nowrap">
                  Enterprise Discord support
                </span>
              </div>
            </Link>

            {/* Desktop Liquid Metaball Navigation */}
            <nav className="hidden xl:flex items-center relative z-10 min-w-0">
              <LiquidCluster
                persistKey="ticket-marketing-nav"
                activeId={activeId}
                className="p-1 rounded-full liquid-glass liquid-glass-subtle border border-white/[0.10] max-w-full"
                itemClassName="!px-2.5 2xl:!px-3.5 whitespace-nowrap"
                pillTint="rgba(255, 255, 255, 0.16)"
                items={navLinks.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href || active === item.id;
                  return {
                    id: item.id,
                    href: item.href,
                    label: (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-blue-300" : "text-slate-400"}`} />
                        <span>{item.label}</span>
                      </span>
                    ),
                  };
                })}
              />
            </nav>

            {/* Right Action Buttons */}
            <div className="hidden sm:flex items-center gap-2 relative z-10 shrink-0">
              <LiquidButton
                href="/dashboard/tickets"
                tone="glass"
                magnetic={0.14}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 !min-h-[36px] h-9"
              >
                <Shield className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                <span className="whitespace-nowrap">Ticket Console</span>
              </LiquidButton>
              <LiquidButton
                href={SUPPORT_URL}
                external
                tone="primary"
                magnetic={0.16}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 !min-h-[36px] h-9"
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">Join Discord</span>
              </LiquidButton>
            </div>

            {/* Mobile Menu Button */}
            <button
              type="button"
              className="xl:hidden relative z-10 p-2 rounded-full liquid-glass liquid-glass-pill text-slate-300 hover:text-white transition-colors touch-manipulation shrink-0"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          {/* Mobile Navigation Drawer */}
          <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={spring.liquid}
              className="xl:hidden mt-2 overflow-hidden rounded-2xl liquid-glass-dropdown lg-chromatic"
            >
            <div className="px-4 pt-3 pb-5 space-y-1">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || active === item.id;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors touch-manipulation ${
                      isActive
                        ? "bg-white/[0.1] text-white border border-white/[0.15]"
                        : "text-slate-300 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${isActive ? "text-blue-400" : "text-slate-400"}`} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <div className="pt-3 border-t border-white/[0.08] flex flex-col gap-2">
                <Link
                  href="/dashboard/tickets"
                  prefetch={false}
                  onClick={() => setMobileMenuOpen(false)}
                  className="liquid-glass-btn liquid-btn-glass flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium text-white"
                >
                  <Shield className="h-4 w-4 text-slate-300" />
                  <span>Ticket Console</span>
                </Link>
                <a
                  href={SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="liquid-glass-btn liquid-btn-primary flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium text-white"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>Join Discord Support</span>
                </a>
              </div>
            </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-12 pb-10 border-b border-white/[0.08]">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={transition.enter}
          className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center"
        >
          {eyebrow && (
            <div className="liquid-glass liquid-glass-pill lg-chromatic inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-slate-200 font-mono text-[11px] mb-4">
              {eyebrowIcon || <Sparkles className="h-3.5 w-3.5 text-blue-400" />}
              <span>{eyebrow}</span>
            </div>
          )}

          <h1 className="text-3xl sm:text-5xl font-semibold text-white tracking-tight leading-tight">
            {title}
          </h1>

          <p className="mt-3 text-sm sm:text-base text-slate-400 max-w-2xl mx-auto leading-relaxed">
            {description}
          </p>

          {actions && actions.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 text-xs">
              {actions.map((act, i) => {
                const isPrimary = act.tone !== "secondary";
                const btnClass = isPrimary
                  ? "liquid-glass-btn liquid-btn-primary inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-white font-medium touch-manipulation"
                  : "liquid-glass-btn liquid-btn-glass inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-slate-100 font-medium touch-manipulation";

                if (act.to) {
                  const isProtectedDashboard =
                    act.to === "/dashboard/tickets" ||
                    (act.to.startsWith("/dashboard") && !act.to.startsWith("/dashboard/tickets/"));
                  return (
                    <Link
                      key={i}
                      href={act.to}
                      prefetch={isProtectedDashboard ? false : undefined}
                      className={btnClass}
                    >
                      <span>{act.label}</span>
                    </Link>
                  );
                }
                return (
                  <a
                    key={i}
                    href={act.href}
                    target={act.external ? "_blank" : undefined}
                    rel={act.external ? "noopener noreferrer" : undefined}
                    className={btnClass}
                  >
                    <span>{act.label}</span>
                    {act.external && <ExternalLink className="h-3 w-3 opacity-70" />}
                  </a>
                );
              })}
            </div>
          )}
        </motion.div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 flex-1 w-full space-y-10">
        {children}
      </main>

      {/* Public Footer */}
      <PublicFooter />
    </div>
    </MotionConfig>
  );
}
