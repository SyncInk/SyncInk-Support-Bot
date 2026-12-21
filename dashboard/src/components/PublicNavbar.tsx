"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Compass,
  Crown,
  Download,
  ExternalLink,
  FileCheck,
  HelpCircle,
  Layers,
  LifeBuoy,
  Lock,
  LogOut,
  Menu,
  Network,
  Radio,
  Shield,
  Sparkles,
  X,
} from "lucide-react";
import { ease, spring } from "@/lib/motion-tokens";
import { SUPPORT_SERVER_INVITE_URL, SYNCINK_INVITE_URLS } from "@/lib/invites";
import { LiquidButton, LiquidGlass, type LiquidAccent } from "@/components/liquid/LiquidSurface";
import { useLiquidGlass } from "@/hooks/useLiquidGlass";

interface AuthenticatedUser {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  isOwner?: boolean;
  isAdmin?: boolean;
  isStaff?: boolean;
  roleType?: string;
  roleIcon?: string;
  role?: string;
}

type MegaKey = "bots" | "resources";

interface NavProductItem {
  id: string;
  name: string;
  summary: string;
  href: string;
  logo: string;
  logoAlt: string;
  badge: string;
  badgeTone: string;
  prefetch?: boolean;
}

interface NavResourceItem {
  label: string;
  desc: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  external?: boolean;
  prefetch?: boolean;
}

const MEGA_PRODUCTS: NavProductItem[] = [
  {
    id: "ticket",
    name: "SyncInk Ticket Bot",
    summary: "Private-thread ticketing & encrypted HTML transcripts",
    href: "/#ticket-bot",
    logo: "/ticket-logo.png",
    logoAlt: "SyncInk Ticket Bot",
    badge: "Public",
    badgeTone: "bg-brand-500/18 text-brand-200 border-brand-400/30",
  },
  {
    id: "voice",
    name: "SyncInk Voice Bot",
    summary: "Join-to-Create temporary hubs with instant room controls",
    href: "/#voice-bot",
    logo: "/voice-logo.png",
    logoAlt: "SyncInk Voice Bot",
    badge: "Public",
    badgeTone: "bg-cyan-500/15 text-cyan-200 border-cyan-400/30",
    prefetch: false,
  },
  {
    id: "radio",
    name: "SyncInk Radio · Audia AI",
    summary: "High-fidelity 48kHz Opus streaming & AutoPlay intelligence",
    href: "/#radio-bot",
    logo: "/radio-logo.png",
    logoAlt: "SyncInk Radio",
    badge: "Live",
    badgeTone: "bg-emerald-500/15 text-emerald-200 border-emerald-400/30",
    prefetch: false,
  },
  {
    id: "security",
    name: "SyncInk Security Bot",
    summary: "Velocity raid shield, quarantine & moderation telemetry",
    href: "/#security-bot",
    logo: "/syncink-support-logo.png",
    logoAlt: "SyncInk Security Bot",
    badge: "Shield",
    badgeTone: "bg-amber-500/15 text-amber-200 border-amber-400/30",
    prefetch: false,
  },
];

const MEGA_BOT_ACTIONS = [
  { label: "Explore Bots Showcase", href: "/#bots", external: false, meta: "Overview" },
  { label: "Invite Ticket Bot", href: SYNCINK_INVITE_URLS.ticket, external: true, meta: "Discord OAuth2" },
  { label: "Invite Voice Bot", href: SYNCINK_INVITE_URLS.voice, external: true, meta: "Discord OAuth2" },
  { label: "Invite SyncInk Radio", href: SYNCINK_INVITE_URLS.radio, external: true, meta: "Least-privilege" },
];

const MEGA_RESOURCES_COL: NavResourceItem[] = [
  {
    label: "About",
    desc: "Platform overview & runtime stack",
    href: "/about",
    icon: Compass,
    iconColor: "text-brand-300",
  },
  {
    label: "Updates",
    desc: "Release notes & server-rendered changelog",
    href: "/updates",
    icon: Sparkles,
    iconColor: "text-brand-200",
  },
  {
    label: "FAQ",
    desc: "Common questions & setup answers",
    href: "/faq",
    icon: HelpCircle,
    iconColor: "text-amber-300",
  },
  {
    label: "Radio Architecture",
    desc: "6-layer audio & WebSocket topology",
    href: "/radio/architecture",
    icon: Network,
    iconColor: "text-sky-300",
  },
  {
    label: "Audia Spec",
    desc: "Technical specification v1.0",
    href: "/audia",
    icon: Radio,
    iconColor: "text-brand-300",
  },
  {
    label: "Radio Blueprints",
    desc: "Offline schematics & system exports",
    href: "/radio/architecture/download",
    icon: Download,
    iconColor: "text-emerald-300",
  },
];

const MEGA_SUPPORT_LEGAL_COL: NavResourceItem[] = [
  {
    label: "Incident Desk",
    desc: "Transcript recovery & disruption reports",
    href: "/report",
    icon: LifeBuoy,
    iconColor: "text-amber-300",
  },
  {
    label: "Discord",
    desc: "Official support community server",
    href: SUPPORT_SERVER_INVITE_URL,
    icon: ExternalLink,
    iconColor: "text-indigo-300",
    external: true,
  },
  {
    label: "Rules",
    desc: "Server guidelines & enforcement",
    href: "/rules",
    icon: BookOpen,
    iconColor: "text-sky-300",
  },
  {
    label: "Terms",
    desc: "Platform terms of service",
    href: "/terms",
    icon: FileCheck,
    iconColor: "text-cyan-300",
  },
  {
    label: "Privacy",
    desc: "Data handling & retention policy",
    href: "/privacy",
    icon: Lock,
    iconColor: "text-emerald-300",
  },
  {
    label: "AI Usage Policy",
    desc: "SyncInk AI rules, cooldowns & safety",
    href: "/rules#ai-rules",
    icon: Shield,
    iconColor: "text-brand-200",
  },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReduced = useReducedMotion();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileAccordion, setMobileAccordion] = useState<MegaKey | null>("bots");
  const [openMega, setOpenMega] = useState<MegaKey | null>(null);
  // Menu opened by click/keyboard stays open until toggled/Escape/outside-click;
  // hover-opened menus close on mouse-leave. Without this, hover opened the
  // menu and the subsequent click immediately toggled it closed.
  const [pinnedMega, setPinnedMega] = useState<MegaKey | null>(null);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [caretOffsetX, setCaretOffsetX] = useState<number>(0);

  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [greeting, setGreeting] = useState("");
  const [avatarError, setAvatarError] = useState(false);

  const lastScrollYRef = useRef(0);
  const headerShellRef = useRef<HTMLDivElement>(null);
  const megaWrapperRef = useRef<HTMLDivElement>(null);
  const megaPanelRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const botsTriggerRef = useRef<HTMLButtonElement>(null);
  const resourcesTriggerRef = useRef<HTMLButtonElement>(null);
  const topItemRefs = useRef<Array<HTMLElement | null>>([]);
  const pendingFocusMegaRef = useRef<MegaKey | null>(null);

  const openIntentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeGraceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearMegaTimers = useCallback(() => {
    if (openIntentTimer.current) {
      clearTimeout(openIntentTimer.current);
      openIntentTimer.current = null;
    }
    if (closeGraceTimer.current) {
      clearTimeout(closeGraceTimer.current);
      closeGraceTimer.current = null;
    }
  }, []);

  const updateCaretPosition = useCallback((menu: MegaKey) => {
    const shell = headerShellRef.current;
    const triggerEl = menu === "bots" ? botsTriggerRef.current : resourcesTriggerRef.current;
    if (!shell || !triggerEl) return;
    const shellRect = shell.getBoundingClientRect();
    const trigRect = triggerEl.getBoundingClientRect();
    const trigCenter = trigRect.left + trigRect.width / 2;
    const shellCenter = shellRect.left + shellRect.width / 2;
    setCaretOffsetX(Math.round(trigCenter - shellCenter));
  }, []);

  const openMegaNow = useCallback(
    (menu: MegaKey) => {
      clearMegaTimers();
      setUserDropdownOpen(false);
      updateCaretPosition(menu);
      setOpenMega(menu);
    },
    [clearMegaTimers, updateCaretPosition]
  );

  const openWithIntent = useCallback(
    (menu: MegaKey) => {
      if (closeGraceTimer.current) {
        clearTimeout(closeGraceTimer.current);
        closeGraceTimer.current = null;
      }
      if (openIntentTimer.current) {
        clearTimeout(openIntentTimer.current);
        openIntentTimer.current = null;
      }
      if (openMega !== null) {
        // Switching between menus stays instantaneous with zero flicker
        updateCaretPosition(menu);
        setOpenMega(menu);
        return;
      }
      openIntentTimer.current = setTimeout(() => {
        updateCaretPosition(menu);
        setOpenMega(menu);
      }, 40);
    },
    [openMega, updateCaretPosition]
  );

  const scheduleClose = useCallback(() => {
    if (openIntentTimer.current) {
      clearTimeout(openIntentTimer.current);
      openIntentTimer.current = null;
    }
    if (pinnedMega) return; // click/keyboard-opened menus ignore mouse-leave
    if (closeGraceTimer.current) {
      clearTimeout(closeGraceTimer.current);
    }
    closeGraceTimer.current = setTimeout(() => {
      setOpenMega(null);
      setHoveredNav(null);
    }, 250);
  }, [pinnedMega]);

  const cancelClose = useCallback(() => {
    if (closeGraceTimer.current) {
      clearTimeout(closeGraceTimer.current);
      closeGraceTimer.current = null;
    }
  }, []);

  useEffect(() => {
    if (!openMega) setPinnedMega(null);
  }, [openMega]);

  // Re-measure caret if window resizes while Mega Menu is open
  useEffect(() => {
    if (!openMega) return;
    const onResize = () => updateCaretPosition(openMega);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, [openMega, updateCaretPosition]);

  // Condense navbar slightly at shallow scroll & smoothly hide after deep downward scroll
  useEffect(() => {
    lastScrollYRef.current = typeof window !== "undefined" ? window.scrollY : 0;
    let rafId = 0;

    const updateOnScroll = () => {
      rafId = 0;
      const y = window.scrollY;
      const delta = y - lastScrollYRef.current;
      lastScrollYRef.current = y;

      setScrolled(y > 32);

      if (y <= 108 || mobileMenuOpen || openMega || userDropdownOpen) {
        setHeaderHidden(false);
        return;
      }

      if (delta > 6 && y > 132) {
        setHeaderHidden(true);
        setHoveredNav(null);
      } else if (delta < -20) {
        setHeaderHidden(false);
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateOnScroll);
    };

    updateOnScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [pathname, mobileMenuOpen, openMega, userDropdownOpen]);

  // Apply optical edge refraction + gentle interior diffusion so Mega Menu items stay crisp over hero text
  const megaOptics = useLiquidGlass(megaPanelRef, {
    bezelWidth: 22,
    glassThickness: 54,
    refraction: Boolean(openMega),
    priority: 3,
    blurPx: 5.5,
    saturate: 1.45,
    disabled: !openMega,
  });

  // 1. Fetch current authentication state
  useEffect(() => {
    let isMounted = true;
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setCurrentUser(data.authenticated ? data.user : null);
          }
        }
      } catch {
        if (isMounted) setCurrentUser(null);
      } finally {
        if (isMounted) setAuthLoading(false);
      }
    }
    checkAuth();
    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Time-of-day personalized greeting
  useEffect(() => {
    function updateGreeting() {
      if (!currentUser) return;
      const hour = new Date().getHours();
      let timeGreeting = "Hello";
      if (hour >= 5 && hour < 12) timeGreeting = "Good morning";
      else if (hour >= 12 && hour < 17) timeGreeting = "Good afternoon";
      else if (hour >= 17 && hour < 21) timeGreeting = "Good evening";
      else timeGreeting = "Good night";

      const rawName = currentUser.global_name || currentUser.username || "Member";
      const cleanName = rawName.length > 14 ? rawName.slice(0, 14) + "…" : rawName;
      setGreeting(`${timeGreeting}, ${cleanName}`);
    }
    updateGreeting();
    const interval = setInterval(updateGreeting, 60000);
    return () => clearInterval(interval);
  }, [currentUser]);

  // 3. Outside click & global Escape listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        megaWrapperRef.current &&
        !megaWrapperRef.current.contains(target) &&
        (!megaPanelRef.current || !megaPanelRef.current.contains(target))
      ) {
        setOpenMega(null);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserDropdownOpen(false);
      }
    }

    function handleGlobalKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        const prevOpen = openMega;
        setOpenMega(null);
        setUserDropdownOpen(false);
        setMobileMenuOpen(false);
        if (prevOpen === "bots") botsTriggerRef.current?.focus({ preventScroll: true });
        else if (prevOpen === "resources") resourcesTriggerRef.current?.focus({ preventScroll: true });
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleGlobalKeyDown);
      clearMegaTimers();
    };
  }, [openMega, clearMegaTimers]);

  // 4. Focus first item reliably once target Mega Menu panel finishes mounting
  useEffect(() => {
    if (!openMega || pendingFocusMegaRef.current !== openMega) return;
    pendingFocusMegaRef.current = null;
    const raf = requestAnimationFrame(() => {
      const panel = megaPanelRef.current;
      if (!panel) return;
      const scope = panel.querySelector(`[data-mega-menu="${openMega}"]`) || panel;
      const first = scope.querySelector<HTMLElement>('[data-mega-item="true"]');
      first?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [openMega]);

  // 5. Close menus on route change & lock body scroll cleanly on mobile full-screen sheet
  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenMega(null);
    setUserDropdownOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    try {
      await fetch("/api/auth/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      setCurrentUser(null);
      setUserDropdownOpen(false);
      router.refresh();
    } catch (err) {
      console.error("Logout failed:", err);
    }
  }

  const focusFirstMegaItem = useCallback((menu: MegaKey) => {
    pendingFocusMegaRef.current = menu;
  }, []);

  const handleTopNavKeyDown = (index: number, e: React.KeyboardEvent<HTMLElement>, megaId?: MegaKey) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = (index + 1) % 5;
      topItemRefs.current[next]?.focus();
      if (openMega) {
        if (next === 0) openMegaNow("bots");
        else if (next === 4) openMegaNow("resources");
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = (index + 4) % 5;
      topItemRefs.current[prev]?.focus();
      if (openMega) {
        if (prev === 0) openMegaNow("bots");
        else if (prev === 4) openMegaNow("resources");
      }
    } else if (e.key === "ArrowDown" && megaId) {
      e.preventDefault();
      focusFirstMegaItem(megaId);
      openMegaNow(megaId);
    } else if (e.key === "Home") {
      e.preventDefault();
      topItemRefs.current[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      topItemRefs.current[4]?.focus();
    }
  };

  const handleMegaPanelKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const panel = megaPanelRef.current;
    if (!panel) return;
    const items = Array.from(panel.querySelectorAll<HTMLElement>('[data-mega-item="true"]'));
    if (!items.length) return;

    const activeIdx = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = activeIdx < 0 ? 0 : (activeIdx + 1) % items.length;
      items[next]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (activeIdx <= 0) {
        if (openMega === "bots") botsTriggerRef.current?.focus({ preventScroll: true });
        else if (openMega === "resources") resourcesTriggerRef.current?.focus({ preventScroll: true });
        setOpenMega(null);
      } else {
        items[activeIdx - 1]?.focus({ preventScroll: true });
      }
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const cols = Array.from(panel.querySelectorAll<HTMLElement>('[data-mega-col="true"]'));
      if (cols.length < 2) return;
      const curColIdx = cols.findIndex((col) => col.contains(document.activeElement));
      if (curColIdx === -1) return;
      e.preventDefault();
      const curColItems = Array.from(cols[curColIdx].querySelectorAll<HTMLElement>('[data-mega-item="true"]'));
      const rowOffset = Math.max(0, curColItems.indexOf(document.activeElement as HTMLElement));
      const delta = e.key === "ArrowRight" ? 1 : -1;
      const nextColIdx = (curColIdx + delta + cols.length) % cols.length;
      const nextColItems = Array.from(cols[nextColIdx].querySelectorAll<HTMLElement>('[data-mega-item="true"]'));
      const target = nextColItems[Math.min(rowOffset, Math.max(0, nextColItems.length - 1))];
      target?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const handleNavContainerBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const nextFocus = e.relatedTarget as Node | null;
    if (
      nextFocus &&
      ((megaWrapperRef.current && megaWrapperRef.current.contains(nextFocus)) ||
        (megaPanelRef.current && megaPanelRef.current.contains(nextFocus)))
    ) {
      return;
    }
    if (openMega) {
      setOpenMega(null);
      setHoveredNav(null);
    }
  };

  const isOwnerUser =
    currentUser?.id === "930306512864280607" ||
    currentUser?.isOwner === true ||
    currentUser?.id === "admin";
  const isStaffUser = Boolean(currentUser?.isStaff || currentUser?.isAdmin || isOwnerUser);

  const avatarUrl = currentUser?.avatar
    ? `https://cdn.discordapp.com/avatars/${currentUser.id}/${currentUser.avatar}.png`
    : currentUser
    ? `https://cdn.discordapp.com/embed/avatars/${parseInt(currentUser.id || "0", 10) % 5}.png`
    : null;

  const isResourceRoute = ["/audia", "/radio", "/faq", "/rules", "/report", "/privacy", "/terms", "/verify"].some((p) =>
    pathname.startsWith(p)
  );

  const routeActiveId =
    pathname === "/"
      ? "bots"
      : pathname.startsWith("/about")
      ? "about"
      : pathname.startsWith("/updates")
      ? "updates"
      : pathname.startsWith("/apply")
      ? "apply"
      : isResourceRoute
      ? "resources"
      : "bots";

  const hoverPillId = hoveredNav || openMega;
  const navActiveSpring = { type: "spring" as const, stiffness: 320, damping: 32, mass: 0.85 };
  const navHoverSpring = { type: "spring" as const, stiffness: 360, damping: 34, mass: 0.78 };

  const columnStagger = {
    hidden: {},
    visible: {
      transition: { staggerChildren: prefersReduced ? 0 : 0.035 },
    },
  };

  const columnReveal = {
    hidden: prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 },
    visible: {
      opacity: 1,
      y: 0,
      transition: prefersReduced ? { duration: 0.1 } : { duration: 0.22, ease: ease.out },
    },
  };

  return (
    <header
      aria-hidden={headerHidden || undefined}
      className={`sticky top-2.5 sm:top-3 z-50 w-full px-3 sm:px-4 lg:px-6 pointer-events-none transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        headerHidden ? "-translate-y-[140%] opacity-0" : "opacity-100"
      }`}
    >
      <div
        ref={headerShellRef}
        className={`mx-auto relative w-full min-w-0 transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          headerHidden ? "pointer-events-none" : "pointer-events-auto"
        } ${scrolled ? "max-w-6xl" : "max-w-7xl"}`}
        onBlur={handleNavContainerBlur}
      >
        <LiquidGlass
          variant="capsule"
          accent="neutral"
          priority={3}
          physics={true}
          interactive={false}
          chromatic={true}
          bezelWidth={20}
          glassThickness={62}
          blurPx={0.8}
          className={`site-header-capsule rounded-full px-3 sm:px-4 xl:px-5 flex items-center justify-between gap-2 min-w-0 transition-[height,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            scrolled ? "h-12 sm:h-[52px]" : "h-14 sm:h-[60px]"
          }`}
        >
          {/* LEFT: BRAND */}
          <div className="flex items-center gap-2.5 shrink-0 relative z-10">
            <Link
              href="/"
              className="flex items-center gap-2 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] rounded-full p-0.5 whitespace-nowrap"
            >
              <div className="relative h-8 w-8 lg:h-9 lg:w-9 rounded-full overflow-hidden border border-brand-300/35 bg-black shadow-[0_0_16px_rgba(100,59,234,0.28)] group-hover:scale-105 transition-transform shrink-0">
                <Image
                  src="/syncink-main-logo.png"
                  alt="SyncInk Logo"
                  width={36}
                  height={36}
                  priority
                  className="w-full h-full object-cover scale-[1.52]"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm lg:text-base font-semibold text-[var(--text-hi)] tracking-tight group-hover:text-brand-200 transition-colors">
                  SyncInk
                </span>
                <span className="hidden xl:inline-flex px-2 py-0.5 text-[10px] font-mono font-medium bg-white/[0.06] text-[var(--text-mid)] border border-white/[0.12] rounded-full">
                  .site
                </span>
              </div>
            </Link>
          </div>

          {/* CENTER: UNIFIED SLIDING-PILL NAV + MEGA MENU TRIGGERS */}
          <div ref={megaWrapperRef} className="hidden lg:flex items-center relative z-10 min-w-0">
            <nav aria-label="Primary navigation">
              <LayoutGroup id="syncink-navbar-pills">
                <div
                  className="inline-flex items-center gap-1 lg:gap-1.5 p-1 rounded-full relative"
                  onMouseLeave={() => setHoveredNav(null)}
                >
                  {/* 0: Bots Mega Menu Trigger — matches clean nav tabs with subtle chevron */}
                  <button
                    ref={(el) => {
                      botsTriggerRef.current = el;
                      topItemRefs.current[0] = el;
                    }}
                    type="button"
                    data-testid="mega-trigger-bots"
                    aria-expanded={openMega === "bots"}
                    aria-haspopup="true"
                    aria-controls="nav-mega-menu"
                    onMouseEnter={() => {
                      setHoveredNav("bots");
                      openWithIntent("bots");
                    }}
                    onMouseLeave={scheduleClose}
                    onClick={(e) => {
                      if (openMega === "bots" && pinnedMega === "bots") {
                        setOpenMega(null);
                      } else {
                        if (e.detail === 0) focusFirstMegaItem("bots");
                        setPinnedMega("bots");
                        openMegaNow("bots");
                      }
                    }}
                    onKeyDown={(e) => handleTopNavKeyDown(0, e, "bots")}
                    className={`relative z-10 inline-flex items-center gap-1 px-2.5 xl:px-4 min-h-[36px] py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-[color,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] touch-manipulation ${
                      routeActiveId === "bots" || hoverPillId === "bots"
                        ? "text-[var(--text-hi)]"
                        : "text-[var(--text-mid)] hover:text-[var(--text-hi)]"
                    }`}
                  >
                    {routeActiveId === "bots" && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navActiveSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-white/[0.08] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] pointer-events-none"
                      />
                    )}
                    {hoverPillId === "bots" && routeActiveId !== "bots" && (
                      <motion.span
                        layoutId="nav-hover-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navHoverSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-gradient-to-b from-white/[0.15] to-white/[0.06] border border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_12px_-4px_rgba(0,0,0,0.42)] pointer-events-none"
                      />
                    )}
                    <span className="relative z-10">Bots</span>
                    <ChevronDown
                      className={`relative z-10 w-3 h-3 opacity-65 transition-transform duration-200 ${
                        openMega === "bots" ? "rotate-180 opacity-100 text-brand-200" : ""
                      }`}
                    />
                  </button>

                  {/* 1: About */}
                  <Link
                    ref={(el) => {
                      topItemRefs.current[1] = el;
                    }}
                    href="/about"
                    onMouseEnter={() => {
                      setHoveredNav("about");
                      scheduleClose();
                    }}
                    onKeyDown={(e) => handleTopNavKeyDown(1, e)}
                    className={`relative z-10 inline-flex items-center px-2.5 xl:px-4 min-h-[36px] py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-[color,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] touch-manipulation ${
                      routeActiveId === "about" || hoverPillId === "about"
                        ? "text-[var(--text-hi)]"
                        : "text-[var(--text-mid)] hover:text-[var(--text-hi)]"
                    }`}
                  >
                    {routeActiveId === "about" && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navActiveSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-white/[0.08] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] pointer-events-none"
                      />
                    )}
                    {hoverPillId === "about" && routeActiveId !== "about" && (
                      <motion.span
                        layoutId="nav-hover-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navHoverSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-gradient-to-b from-white/[0.15] to-white/[0.06] border border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_12px_-4px_rgba(0,0,0,0.42)] pointer-events-none"
                      />
                    )}
                    <span className="relative z-10">About</span>
                  </Link>

                  {/* 2: Updates */}
                  <Link
                    ref={(el) => {
                      topItemRefs.current[2] = el;
                    }}
                    href="/updates"
                    onMouseEnter={() => {
                      setHoveredNav("updates");
                      scheduleClose();
                    }}
                    onKeyDown={(e) => handleTopNavKeyDown(2, e)}
                    className={`relative z-10 inline-flex items-center px-2.5 xl:px-4 min-h-[36px] py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-[color,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] touch-manipulation ${
                      routeActiveId === "updates" || hoverPillId === "updates"
                        ? "text-[var(--text-hi)]"
                        : "text-[var(--text-mid)] hover:text-[var(--text-hi)]"
                    }`}
                  >
                    {routeActiveId === "updates" && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navActiveSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-white/[0.08] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] pointer-events-none"
                      />
                    )}
                    {hoverPillId === "updates" && routeActiveId !== "updates" && (
                      <motion.span
                        layoutId="nav-hover-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navHoverSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-gradient-to-b from-white/[0.15] to-white/[0.06] border border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_12px_-4px_rgba(0,0,0,0.42)] pointer-events-none"
                      />
                    )}
                    <span className="relative z-10">Updates</span>
                  </Link>

                  {/* 3: Join team */}
                  <Link
                    ref={(el) => {
                      topItemRefs.current[3] = el;
                    }}
                    href="/apply"
                    onMouseEnter={() => {
                      setHoveredNav("apply");
                      scheduleClose();
                    }}
                    onKeyDown={(e) => handleTopNavKeyDown(3, e)}
                    className={`relative z-10 inline-flex items-center px-2.5 xl:px-4 min-h-[36px] py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-[color,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] touch-manipulation ${
                      routeActiveId === "apply" || hoverPillId === "apply"
                        ? "text-[var(--text-hi)]"
                        : "text-[var(--text-mid)] hover:text-[var(--text-hi)]"
                    }`}
                  >
                    {routeActiveId === "apply" && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navActiveSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-white/[0.08] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] pointer-events-none"
                      />
                    )}
                    {hoverPillId === "apply" && routeActiveId !== "apply" && (
                      <motion.span
                        layoutId="nav-hover-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navHoverSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-gradient-to-b from-white/[0.15] to-white/[0.06] border border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_12px_-4px_rgba(0,0,0,0.42)] pointer-events-none"
                      />
                    )}
                    <span className="relative z-10">Join team</span>
                  </Link>

                  {/* 4: Resources Mega Menu Trigger */}
                  <button
                    ref={(el) => {
                      resourcesTriggerRef.current = el;
                      topItemRefs.current[4] = el;
                    }}
                    type="button"
                    data-testid="mega-trigger-resources"
                    aria-expanded={openMega === "resources"}
                    aria-haspopup="true"
                    aria-controls="nav-mega-menu"
                    onMouseEnter={() => {
                      setHoveredNav("resources");
                      openWithIntent("resources");
                    }}
                    onMouseLeave={scheduleClose}
                    onClick={(e) => {
                      if (openMega === "resources" && pinnedMega === "resources") {
                        setOpenMega(null);
                      } else {
                        if (e.detail === 0) focusFirstMegaItem("resources");
                        setPinnedMega("resources");
                        openMegaNow("resources");
                      }
                    }}
                    onKeyDown={(e) => handleTopNavKeyDown(4, e, "resources")}
                    className={`relative z-10 inline-flex items-center gap-1 px-2.5 xl:px-4 min-h-[36px] py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-[color,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] touch-manipulation ${
                      routeActiveId === "resources" || hoverPillId === "resources"
                        ? "text-[var(--text-hi)]"
                        : "text-[var(--text-mid)] hover:text-[var(--text-hi)]"
                    }`}
                  >
                    {routeActiveId === "resources" && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navActiveSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-white/[0.08] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] pointer-events-none"
                      />
                    )}
                    {hoverPillId === "resources" && routeActiveId !== "resources" && (
                      <motion.span
                        layoutId="nav-hover-pill"
                        transition={prefersReduced ? { duration: 0.1 } : navHoverSpring}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-gradient-to-b from-white/[0.15] to-white/[0.06] border border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_12px_-4px_rgba(0,0,0,0.42)] pointer-events-none"
                      />
                    )}
                    <span className="relative z-10">Resources</span>
                    <ChevronDown
                      className={`relative z-10 w-3.5 h-3.5 opacity-70 transition-transform duration-200 ${
                        openMega === "resources" ? "rotate-180 opacity-100 text-brand-200" : "text-[var(--text-lo)]"
                      }`}
                    />
                  </button>
                </div>
              </LayoutGroup>
            </nav>
          </div>

          {/* RIGHT: ACCOUNT & CONSOLE ACTIONS */}
          <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 relative z-10 shrink-0">
            <LiquidButton
              href="/dashboard"
              tone="glass"
              bezelWidth={18}
              glassThickness={56}
              magnetic={0.06}
              className="h-9 !min-h-[36px] px-2.5 xl:px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>
                <span className="hidden 2xl:inline">Multi-Bot </span>
                <span>Console</span>
                <span className="sr-only"> (sign in required)</span>
              </span>
            </LiquidButton>

            {authLoading ? (
              <span
                aria-busy="true"
                className="inline-flex items-center justify-center h-8 min-w-[5.5rem] xl:min-w-[10.5rem] px-3 lg:px-3.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 text-[var(--text-mid)] bg-white/[0.04] border border-white/[0.08] animate-pulse"
              >
                <span aria-hidden="true" className="invisible">Sign in with Discord</span>
              </span>
            ) : currentUser ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMega(null);
                    setUserDropdownOpen((prev) => !prev);
                  }}
                  className={`motion-btn-smooth flex items-center gap-2 px-2.5 py-1 rounded-full border whitespace-nowrap touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] ${
                    userDropdownOpen
                      ? "bg-white/[0.14] border-white/25"
                      : "liquid-glass liquid-glass-pill hover:border-white/25"
                  }`}
                  aria-expanded={userDropdownOpen}
                  aria-haspopup="menu"
                >
                  {avatarUrl && !avatarError ? (
                    <Image
                      src={avatarUrl}
                      alt={`${currentUser.username} avatar`}
                      width={24}
                      height={24}
                      onError={() => setAvatarError(true)}
                      className="w-6 h-6 rounded-full object-cover ring-1 ring-white/25 shrink-0 bg-gradient-to-br from-brand-500/60 to-purple-700/60"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-brand-600/40 text-brand-100 flex items-center justify-center text-xs font-bold shrink-0">
                      {currentUser.username.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <span className="text-xs font-semibold text-[var(--text-hi)] max-w-[96px] xl:max-w-[150px] 2xl:max-w-[190px] truncate">
                    <span className="hidden 2xl:inline">
                      {greeting ? `${greeting.split(",")[0]}, ` : ""}
                    </span>
                    <span>
                      {(currentUser.global_name || currentUser.username).length > 14
                        ? `${(currentUser.global_name || currentUser.username).slice(0, 14)}…`
                        : currentUser.global_name || currentUser.username}
                    </span>
                  </span>

                  {isOwnerUser && (
                    <span className="hidden xl:inline-flex px-1.5 py-0.5 rounded-full text-[10px] font-mono font-medium uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                      Owner
                    </span>
                  )}

                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[var(--text-mid)] transition-transform duration-200 ${
                      userDropdownOpen ? "rotate-180 text-brand-200" : ""
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {userDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={spring.liquid}
                      className="absolute right-0 mt-3 w-64 rounded-2xl liquid-glass-dropdown lg-chromatic p-2 z-50 origin-top-right"
                    >
                      <div className="px-3 py-2.5 border-b border-white/[0.08] mb-1">
                        <div className="text-xs font-bold text-[var(--text-hi)] truncate">
                          {currentUser.global_name || currentUser.username}
                        </div>
                        <div className="text-[11px] text-[var(--text-lo)] font-mono truncate">
                          @{currentUser.username} · {currentUser.id}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="text-[10px] font-semibold text-brand-200 bg-brand-500/20 px-2 py-0.5 rounded-full border border-brand-400/30">
                            {currentUser.role || "Member"}
                          </span>
                        </div>
                      </div>

                      {(isOwnerUser || currentUser?.isAdmin) && (
                        <Link
                          href="/dashboard/admin"
                          prefetch={false}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-amber-200 bg-amber-500/12 hover:bg-amber-500/22 border border-amber-500/25 transition-colors my-1"
                        >
                          <Crown className="w-3.5 h-3.5 text-amber-400" />
                          <span>Admin Control Panel</span>
                        </Link>
                      )}

                      {isStaffUser && (
                        <Link
                          href="/dashboard/applications"
                          prefetch={false}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-hi)] hover:bg-white/[0.08] transition-colors"
                        >
                          <ClipboardList className="w-3.5 h-3.5 text-brand-300" />
                          <span>Manage Applications</span>
                        </Link>
                      )}

                      <Link
                        href="/report"
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-amber-200 hover:bg-white/[0.08] transition-colors"
                      >
                        <LifeBuoy className="w-3.5 h-3.5 text-amber-400" />
                        <span>My Recovery Reports</span>
                      </Link>

                      <Link
                        href="/dashboard"
                        prefetch={false}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-hi)] hover:bg-white/[0.08] transition-colors"
                      >
                        <Layers className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Bot Ecosystem Dashboard</span>
                      </Link>

                      <div className="my-1 border-t border-white/[0.08]" />

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/12 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <LiquidButton
                href="/api/auth/discord"
                tone="primary"
                magnetic={0.06}
                className="h-9 !min-h-[36px] px-3 xl:px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0"
              >
                <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                </svg>
                <span className="hidden xl:inline">Sign in with Discord</span>
                <span className="xl:hidden">Sign in</span>
              </LiquidButton>
            )}
          </div>

          {/* MOBILE RIGHT ACTIONS (>= 44px touch targets) */}
          <div className="flex lg:hidden items-center gap-2 relative z-10 shrink-0">
            {authLoading && (
              <span
                aria-busy="true"
                className="px-3.5 h-11 min-h-[44px] inline-flex items-center text-xs font-semibold text-[var(--text-mid)] rounded-full bg-white/[0.04] border border-white/[0.08] animate-pulse"
              >
                <span aria-hidden="true" className="invisible">Sign in</span>
              </span>
            )}
            {!authLoading && !currentUser && (
              <a
                href="/api/auth/discord"
                className="liquid-glass-btn liquid-btn-primary px-3.5 h-11 min-h-[44px] inline-flex items-center text-xs font-semibold text-white rounded-full touch-manipulation"
              >
                Sign in
              </a>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-glass-nav-sheet"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="motion-btn-smooth h-11 w-11 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full liquid-glass liquid-glass-pill text-[var(--text-hi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] touch-manipulation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </LiquidGlass>

        {/* DESKTOP MORPHING MEGA MENU (ONE PERSISTENT SHELL FOR BOTS + RESOURCES) */}
        <AnimatePresence>
          {openMega && (
            <div
              className="hidden lg:flex justify-center pt-2.5 absolute left-0 right-0 top-full z-50 pointer-events-auto px-4"
              onMouseEnter={cancelClose}
              onMouseLeave={scheduleClose}
            >
              <motion.div
                ref={megaPanelRef}
                id="nav-mega-menu"
                data-testid="mega-menu-panel"
                data-lg-surface={`tier-${megaOptics.tier}`}
                data-lg-refract={megaOptics.debugInfo.active ? "true" : "false"}
                role="region"
                aria-label={openMega === "bots" ? "Bots menu" : "Resources menu"}
                layout="size"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  width: openMega === "bots" ? 740 : 790,
                }}
                exit={
                  prefersReduced
                    ? { opacity: 0, transition: { duration: 0.08 } }
                    : { opacity: 0, y: 4, transition: { duration: 0.14, ease: ease.inOut } }
                }
                transition={prefersReduced ? { duration: 0.12 } : spring.liquid}
                style={megaOptics.backdropStyle}
                onKeyDown={handleMegaPanelKeyDown}
                className="relative max-w-[calc(100vw-2rem)] rounded-3xl liquid-glass-dropdown p-4 sm:p-5 overflow-visible"
              >
                {/* Dynamic Caret pointing smoothly to active trigger */}
                <motion.div
                  aria-hidden="true"
                  animate={{ x: caretOffsetX }}
                  transition={prefersReduced ? { duration: 0.05 } : spring.liquid}
                  className="pointer-events-none absolute -top-[6px] left-1/2 -ml-[7px] w-3.5 h-3.5 rotate-45 rounded-tl-[4px] bg-[#101222] border-l border-t border-white/25"
                />

                {openMega === "bots" ? (
                  <motion.div
                    key="bots-panel"
                    data-mega-menu="bots"
                    variants={columnStagger}
                    initial="hidden"
                    animate="visible"
                    className="grid grid-cols-12 gap-4 relative z-10"
                  >
                      {/* Column 1: 4 Products */}
                      <motion.div variants={columnReveal} data-mega-col="true" className="col-span-6 space-y-1.5">
                        <div className="px-2 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[var(--text-lo)]">
                          Products
                        </div>
                        <div className="space-y-1">
                          {MEGA_PRODUCTS.map((bot) => (
                            <Link
                              key={bot.id}
                              href={bot.href}
                              prefetch={bot.prefetch}
                              data-mega-item="true"
                              onClick={() => setOpenMega(null)}
                              className="group flex items-start gap-3 p-2.5 rounded-2xl border border-transparent hover:border-white/[0.12] hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] focus-visible:bg-white/[0.09] transition-all"
                            >
                              <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-white/[0.12] bg-black/50 shrink-0 mt-0.5">
                                <Image
                                  src={bot.logo}
                                  alt={bot.logoAlt}
                                  width={36}
                                  height={36}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[var(--text-hi)] group-hover:text-brand-200 transition-colors leading-snug">
                                    {bot.name}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${bot.badgeTone}`}
                                  >
                                    {bot.badge}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[var(--text-mid)] leading-snug mt-0.5 line-clamp-2">
                                  {bot.summary}
                                </p>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </motion.div>

                      {/* Column 2: Quick Invites & Showcase */}
                      <motion.div variants={columnReveal} data-mega-col="true" className="col-span-3 space-y-1.5">
                        <div className="px-2 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[var(--text-lo)]">
                          Deploy
                        </div>
                        <div className="space-y-1">
                          {MEGA_BOT_ACTIONS.map((act) =>
                            act.external ? (
                              <a
                                key={act.label}
                                href={act.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-mega-item="true"
                                onClick={() => setOpenMega(null)}
                                className="group flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl border border-transparent hover:border-white/[0.12] hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] focus-visible:bg-white/[0.09] transition-all"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-[var(--text-hi)] group-hover:text-brand-200 leading-snug">
                                    {act.label}
                                  </div>
                                  <div className="text-[10px] font-mono text-[var(--text-lo)]">{act.meta}</div>
                                </div>
                                <ExternalLink className="w-3.5 h-3.5 text-[var(--text-lo)] group-hover:text-brand-200 shrink-0" />
                              </a>
                            ) : (
                              <Link
                                key={act.label}
                                href={act.href}
                                data-mega-item="true"
                                onClick={() => setOpenMega(null)}
                                className="group flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl border border-transparent hover:border-white/[0.12] hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] focus-visible:bg-white/[0.09] transition-all"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-[var(--text-hi)] group-hover:text-brand-200 leading-snug">
                                    {act.label}
                                  </div>
                                  <div className="text-[10px] font-mono text-[var(--text-lo)]">{act.meta}</div>
                                </div>
                                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-lo)] group-hover:text-brand-200 shrink-0" />
                              </Link>
                            )
                          )}
                        </div>
                      </motion.div>

                      {/* Column 3: Featured Audia AI Card */}
                      <motion.div variants={columnReveal} data-mega-col="true" className="col-span-3 flex">
                        <div className="w-full rounded-2xl border border-brand-300/25 bg-gradient-to-br from-brand-500/18 via-brand-700/12 to-black/40 p-3.5 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <Image
                                src="/audia-ai-logo.png"
                                alt="Audia AI by SyncInk"
                                width={104}
                                height={28}
                                className="h-6 w-auto object-contain"
                              />
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-brand-500/25 text-brand-100 border border-brand-300/30">
                                v1.0
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--text-mid)] leading-relaxed">
                              Six-stage taste vectorization, skip penalties, and language locking inside SyncInk Radio.
                            </p>
                          </div>

                          <div className="pt-3 space-y-1.5">
                            <Link
                              href="/audia"
                              data-mega-item="true"
                              onClick={() => setOpenMega(null)}
                              className="w-full inline-flex items-center justify-between px-3 py-2 rounded-xl bg-brand-500/28 hover:bg-brand-500/40 border border-brand-300/35 text-xs font-semibold text-[var(--text-hi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] transition-colors"
                            >
                              <span>Audia AI Spec</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                            <Link
                              href="/radio/architecture"
                              data-mega-item="true"
                              onClick={() => setOpenMega(null)}
                              className="w-full inline-flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.10] text-[11px] font-medium text-[var(--text-mid)] hover:text-[var(--text-hi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] transition-colors"
                            >
                              <span>System Architecture</span>
                              <Network className="w-3 h-3" />
                            </Link>
                          </div>
                        </div>
                      </motion.div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="resources-panel"
                      data-mega-menu="resources"
                      variants={columnStagger}
                      initial="hidden"
                      animate="visible"
                      className="grid grid-cols-12 gap-4 relative z-10"
                    >
                      {/* Column 1: Resources */}
                      <motion.div variants={columnReveal} data-mega-col="true" className="col-span-4 space-y-1.5">
                        <div className="px-2 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[var(--text-lo)]">
                          Resources
                        </div>
                        <div className="space-y-0.5">
                          {MEGA_RESOURCES_COL.map((item) => {
                            const Icon = item.icon;
                            return (
                              <Link
                                key={item.href}
                                href={item.href}
                                data-mega-item="true"
                                onClick={() => setOpenMega(null)}
                                className="group flex items-start gap-2.5 p-2 rounded-xl border border-transparent hover:border-white/[0.12] hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] focus-visible:bg-white/[0.09] transition-all"
                              >
                                <div className="p-1.5 rounded-lg bg-white/[0.05] border border-white/[0.08] shrink-0 mt-0.5">
                                  <Icon className={`w-3.5 h-3.5 ${item.iconColor}`} />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[var(--text-hi)] group-hover:text-brand-200 transition-colors">
                                    {item.label}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-lo)] leading-snug">{item.desc}</div>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </motion.div>

                      {/* Column 2: Support & Legal */}
                      <motion.div variants={columnReveal} data-mega-col="true" className="col-span-4 space-y-1.5">
                        <div className="px-2 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[var(--text-lo)]">
                          Support &amp; Legal
                        </div>
                        <div className="space-y-0.5">
                          {MEGA_SUPPORT_LEGAL_COL.map((item) => {
                            const Icon = item.icon;
                            return item.external ? (
                              <a
                                key={item.href}
                                href={item.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-mega-item="true"
                                onClick={() => setOpenMega(null)}
                                className="group flex items-start gap-2.5 p-2 rounded-xl border border-transparent hover:border-white/[0.12] hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] focus-visible:bg-white/[0.09] transition-all"
                              >
                                <div className="p-1.5 rounded-lg bg-white/[0.05] border border-white/[0.08] shrink-0 mt-0.5">
                                  <Icon className={`w-3.5 h-3.5 ${item.iconColor}`} />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[var(--text-hi)] group-hover:text-brand-200 transition-colors">
                                    {item.label}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-lo)] leading-snug">{item.desc}</div>
                                </div>
                              </a>
                            ) : (
                              <Link
                                key={item.href}
                                href={item.href}
                                data-mega-item="true"
                                onClick={() => setOpenMega(null)}
                                className="group flex items-start gap-2.5 p-2 rounded-xl border border-transparent hover:border-white/[0.12] hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] focus-visible:bg-white/[0.09] transition-all"
                              >
                                <div className="p-1.5 rounded-lg bg-white/[0.05] border border-white/[0.08] shrink-0 mt-0.5">
                                  <Icon className={`w-3.5 h-3.5 ${item.iconColor}`} />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[var(--text-hi)] group-hover:text-brand-200 transition-colors">
                                    {item.label}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-lo)] leading-snug">{item.desc}</div>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </motion.div>

                      {/* Column 3: Featured Audia AI Card */}
                      <motion.div variants={columnReveal} data-mega-col="true" className="col-span-4 flex">
                        <div className="w-full self-start rounded-2xl border border-brand-300/25 bg-gradient-to-br from-brand-500/18 via-brand-700/12 to-black/40 p-4 flex flex-col gap-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-brand-500/25 text-brand-100 border border-brand-300/30">
                                <Sparkles className="w-3 h-3 text-brand-200" />
                                Featured Engine
                              </span>
                              <Image
                                src="/audia-symbol.png"
                                alt="Audia Symbol"
                                width={24}
                                height={24}
                                className="w-6 h-6 object-contain"
                              />
                            </div>
                            <Image
                              src="/audia-ai-logo.png"
                              alt="Audia AI"
                              width={120}
                              height={32}
                              className="h-7 w-auto object-contain"
                            />
                            <p className="text-xs text-[var(--text-mid)] leading-relaxed">
                              Explore the 10-point acoustic recommendation architecture, 48kHz Opus transport, and live AutoPlay prediction queue inside SyncInk Radio.
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <Link
                              href="/audia"
                              data-mega-item="true"
                              onClick={() => setOpenMega(null)}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-brand-500/28 hover:bg-brand-500/40 border border-brand-300/35 text-[11px] font-semibold text-[var(--text-hi)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] transition-colors"
                            >
                              <span>Audia Spec</span>
                              <ChevronRight className="w-3 h-3 shrink-0" />
                            </Link>
                            <Link
                              href="/docs/audia-ai"
                              data-mega-item="true"
                              onClick={() => setOpenMega(null)}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.12] text-[11px] font-medium text-[var(--text-mid)] hover:text-[var(--text-hi)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] transition-colors"
                            >
                              <span>Quick Docs</span>
                            </Link>
                          </div>
                        </div>
                      </motion.div>
                    </motion.div>
                  )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* MOBILE FULL-SCREEN GLASS SHEET WITH ACCORDIONS */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-glass-nav-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={prefersReduced ? { duration: 0.14 } : spring.liquid}
            className="lg:hidden fixed inset-0 z-[70] pointer-events-auto bg-[#060812]/90 backdrop-blur-2xl flex flex-col"
          >
            {/* Top Sheet Header */}
            <div className="px-4 h-16 border-b border-white/[0.08] flex items-center justify-between shrink-0">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 min-h-[44px]"
              >
                <div className="relative h-9 w-9 rounded-full overflow-hidden border border-brand-300/35 bg-black">
                  <Image
                    src="/syncink-main-logo.png"
                    alt="SyncInk Logo"
                    width={36}
                    height={36}
                    className="w-full h-full object-cover scale-[1.52]"
                  />
                </div>
                <span className="text-base font-semibold text-[var(--text-hi)]">SyncInk</span>
                <span className="px-2 py-0.5 text-[10px] font-mono bg-white/[0.06] text-[var(--text-mid)] border border-white/[0.12] rounded-full">
                  .site
                </span>
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="h-11 w-11 min-h-[44px] min-w-[44px] rounded-full liquid-glass liquid-glass-pill inline-flex items-center justify-center text-[var(--text-hi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-300)] touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 pb-24">
              {currentUser && (
                <div className="p-3.5 rounded-2xl liquid-glass liquid-glass-panel flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-hi)] truncate">
                      {greeting || currentUser.username}
                    </div>
                    <div className="text-xs font-mono text-[var(--text-lo)]">
                      {currentUser.role || "Member"}
                    </div>
                  </div>
                  {isOwnerUser && (
                    <Link
                      href="/dashboard/admin"
                      prefetch={false}
                      onClick={() => setMobileMenuOpen(false)}
                      className="min-h-[44px] px-3 rounded-xl text-xs font-semibold bg-amber-500/20 text-amber-200 border border-amber-500/30 inline-flex items-center gap-1.5"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>Admin</span>
                    </Link>
                  )}
                </div>
              )}

              {/* Accordion 1: Bots */}
              <div className="rounded-2xl liquid-glass liquid-glass-surface overflow-hidden">
                <button
                  type="button"
                  onClick={() => setMobileAccordion((prev) => (prev === "bots" ? null : "bots"))}
                  aria-expanded={mobileAccordion === "bots"}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-sm font-semibold text-[var(--text-hi)] touch-manipulation"
                >
                  <span>Bots &amp; Products</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--text-mid)] transition-transform duration-200 ${
                      mobileAccordion === "bots" ? "rotate-180 text-brand-200" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {mobileAccordion === "bots" && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: prefersReduced ? 0.08 : 0.24, ease: ease.inOut }}
                      className="overflow-hidden border-t border-white/[0.08]"
                    >
                      <div className="p-2.5 space-y-1.5">
                        {MEGA_PRODUCTS.map((bot) => (
                          <Link
                            key={bot.id}
                            href={bot.href}
                            prefetch={bot.prefetch}
                            onClick={() => setMobileMenuOpen(false)}
                            className="min-h-[48px] flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06]"
                          >
                            <Image
                              src={bot.logo}
                              alt={bot.logoAlt}
                              width={34}
                              height={34}
                              className="w-8 h-8 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-[var(--text-hi)] truncate">{bot.name}</div>
                              <div className="text-[11px] text-[var(--text-lo)] leading-snug">{bot.summary}</div>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${bot.badgeTone}`}>
                              {bot.badge}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Accordion 2: Resources */}
              <div className="rounded-2xl liquid-glass liquid-glass-surface overflow-hidden">
                <button
                  type="button"
                  onClick={() => setMobileAccordion((prev) => (prev === "resources" ? null : "resources"))}
                  aria-expanded={mobileAccordion === "resources"}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-sm font-semibold text-[var(--text-hi)] touch-manipulation"
                >
                  <span>Resources, Support &amp; Legal</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--text-mid)] transition-transform duration-200 ${
                      mobileAccordion === "resources" ? "rotate-180 text-brand-200" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {mobileAccordion === "resources" && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: prefersReduced ? 0.08 : 0.24, ease: ease.inOut }}
                      className="overflow-hidden border-t border-white/[0.08]"
                    >
                      <div className="p-2.5 grid grid-cols-2 gap-1.5">
                        {[...MEGA_RESOURCES_COL, ...MEGA_SUPPORT_LEGAL_COL].map((item) => {
                          const Icon = item.icon;
                          return item.external ? (
                            <a
                              key={item.href}
                              href={item.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setMobileMenuOpen(false)}
                              className="min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs font-medium text-[var(--text-hi)]"
                            >
                              <Icon className={`w-3.5 h-3.5 shrink-0 ${item.iconColor}`} />
                              <span className="truncate">{item.label}</span>
                            </a>
                          ) : (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => setMobileMenuOpen(false)}
                              className="min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs font-medium text-[var(--text-hi)]"
                            >
                              <Icon className={`w-3.5 h-3.5 shrink-0 ${item.iconColor}`} />
                              <span className="truncate">{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Direct Quick Links (>= 44px touch target) */}
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/updates"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl liquid-glass liquid-glass-pill flex items-center justify-center text-xs font-semibold text-[var(--text-hi)]"
                >
                  Updates
                </Link>
                <Link
                  href="/apply"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl liquid-glass liquid-glass-pill flex items-center justify-center text-xs font-semibold text-[var(--text-hi)]"
                >
                  Join team
                </Link>
              </div>

              {/* Console & Account */}
              <div className="pt-2 space-y-2">
                <Link
                  href="/dashboard"
                  prefetch={false}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 rounded-2xl text-sm font-semibold text-[var(--text-hi)] liquid-glass-btn liquid-btn-glass"
                >
                  <Layers className="w-4 h-4 text-sky-400" />
                  <span>Multi-Bot Console</span>
                </Link>

                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleLogout();
                      setMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 rounded-2xl text-sm font-semibold text-rose-200 bg-rose-500/15 border border-rose-500/30"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <a
                    href="/api/auth/discord"
                    className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 rounded-2xl text-sm font-semibold text-white liquid-glass-btn liquid-btn-primary"
                  >
                    <span>Sign in with Discord</span>
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
