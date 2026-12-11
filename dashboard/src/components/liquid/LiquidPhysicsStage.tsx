"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Shield, Radio, MessageSquare, Headphones, ChevronRight } from "lucide-react";
import { LiquidGlass } from "@/components/liquid/LiquidSurface";

const SERVICE_CARDS = [
  {
    id: "ticket",
    label: "Ticket Bot",
    sub: "Private thread isolation & logs",
    href: "/dashboard/tickets",
    icon: MessageSquare,
    iconTint: "text-sky-300",
    badgeTint: "bg-sky-500/10 border-sky-400/20",
  },
  {
    id: "voice",
    label: "Voice Bot",
    sub: "Ephemeral join-to-create rooms",
    href: "/dashboard/voice",
    icon: Headphones,
    iconTint: "text-cyan-300",
    badgeTint: "bg-cyan-500/10 border-cyan-400/20",
  },
  {
    id: "radio",
    label: "Radio · Audia AI",
    sub: "High-fidelity 48kHz Opus & AutoPlay",
    href: "/dashboard/radio",
    icon: Radio,
    iconTint: "text-brand-300",
    badgeTint: "bg-brand-500/10 border-brand-400/20",
  },
  {
    id: "security",
    label: "Security Bot",
    sub: "Velocity raid shield & audit",
    href: "/dashboard/security",
    icon: Shield,
    iconTint: "text-emerald-300",
    badgeTint: "bg-emerald-500/10 border-emerald-400/20",
  },
];

/**
 * Hero Service Grid — Quiet dark matte architectural cards with 1px hairlines.
 */
export function LiquidPhysicsStage() {
  const router = useRouter();

  return (
    <div className="mt-10 w-full">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 text-left">
        {SERVICE_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <LiquidGlass
              key={card.id}
              variant="matte"
              onClick={() => router.push(card.href)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.push(card.href);
                }
              }}
              aria-label={`Open ${card.label} console`}
              className="group p-4 sm:p-5 rounded-2xl cursor-pointer select-none hover:border-white/[0.16] hover:bg-[#0e111f]/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] transition-[border-color,background-color] duration-200"
            >
              <div className="relative z-10 flex items-start justify-between gap-2 mb-3">
                <div
                  className={`w-9 h-9 rounded-xl ${card.badgeTint} border flex items-center justify-center shrink-0`}
                >
                  <Icon className={`w-4 h-4 ${card.iconTint}`} />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white group-hover:translate-x-0.5 transition-[color,transform] duration-200 shrink-0 mt-0.5" />
              </div>
              <div className="relative z-10 font-semibold text-sm text-[var(--text-hi)] tracking-tight">
                {card.label}
              </div>
              <div className="relative z-10 text-[11px] sm:text-xs text-[var(--text-lo)] mt-1 leading-snug">
                {card.sub}
              </div>
            </LiquidGlass>
          );
        })}
      </div>
    </div>
  );
}
