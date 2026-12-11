"use client";

import React from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/**
 * Pro Dark Architectural Backdrop Layer (Layer 0):
 * - Restores crisp near-black `#050609` base with slightly brightened `52px` parallax square grid
 * - Limits violet aurora to MAX 2 subtle lobes (14% & 10% opacity), localised ONLY behind the hero
 *   so scrolling body sections & cards sit over clean matte grid with zero purple wash
 * - Renders high-detail optical targets behind the sticky nav, hero buttons, and quick-nav dock
 *   (thin rings, sharp-edged small gradient orbs, faint large "SyncInk" wordmark + S-glyph, and tick-mark rulers)
 *   so glass refraction curvature is clearly visible everywhere a glass control sits.
 */
export function AmbientAuroraBackground() {
  const reducedMotion = useReducedMotion();
  const { scrollY } = useScroll();

  // Smooth GPU parallax for the grid and hero optical stage (moves naturally as content scrolls)
  const gridParallaxY = useTransform(scrollY, [0, 3000], [0, -240]);
  const heroStageY = useTransform(scrollY, [0, 900], [0, -560]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#050609]"
    >
      {/* 1. Parallax Technical Square Grid (slightly brightened crisp lines for clean optical bending) */}
      <motion.div
        style={
          reducedMotion
            ? {
                backgroundImage:
                  "linear-gradient(to right, rgba(226, 232, 255, 0.068) 1px, transparent 1px), linear-gradient(to bottom, rgba(226, 232, 255, 0.068) 1px, transparent 1px), radial-gradient(circle, rgba(226, 232, 255, 0.16) 1px, transparent 1px)",
                backgroundSize: "52px 52px, 52px 52px, 52px 52px",
                backgroundPosition: "0 0, 0 0, -0.5px -0.5px",
              }
            : {
                y: gridParallaxY,
                backgroundImage:
                  "linear-gradient(to right, rgba(226, 232, 255, 0.068) 1px, transparent 1px), linear-gradient(to bottom, rgba(226, 232, 255, 0.068) 1px, transparent 1px), radial-gradient(circle, rgba(226, 232, 255, 0.16) 1px, transparent 1px)",
                backgroundSize: "52px 52px, 52px 52px, 52px 52px",
                backgroundPosition: "0 0, 0 0, -0.5px -0.5px",
              }
        }
        className="absolute -inset-x-0 -top-[280px] -bottom-[320px] opacity-100"
      />

      {/* 2. Top Navbar Tick-Mark Ruler & Drifting Razor-Sharp Accent Behind Sticky Nav */}
      <div
        className="absolute top-0 inset-x-0 h-[76px] opacity-85"
        style={{
          backgroundImage:
            "repeating-linear-gradient(90deg, rgba(226, 232, 255, 0.14) 0 1px, transparent 1px 13px), repeating-linear-gradient(90deg, rgba(226, 232, 255, 0.24) 0 1px, transparent 1px 52px)",
          backgroundSize: "100% 8px, 100% 15px",
          backgroundPosition: "0 6px, 0 6px",
          backgroundRepeat: "no-repeat",
          maskImage: "linear-gradient(90deg, transparent 4%, #000 18%, #000 82%, transparent 96%)",
          WebkitMaskImage: "linear-gradient(90deg, transparent 4%, #000 18%, #000 82%, transparent 96%)",
        }}
      />

      {/* Slow-drifting sharp geometric calibration accents behind top navbar rail */}
      <div
        className={`hidden md:block absolute top-2.5 left-[29%] w-[72px] h-[28px] rounded-full border border-[#dccaf9]/28 ${
          reducedMotion ? "" : "aurora-blob-a"
        }`}
        style={{
          background:
            "linear-gradient(125deg, rgba(100, 59, 234, 0.42) 0%, rgba(171, 131, 244, 0.16) 65%, rgba(226, 232, 255, 0.20) 100%)",
        }}
      />
      <div
        className={`hidden md:block absolute top-2.5 right-[27%] w-[64px] h-[28px] rounded-full border border-sky-300/25 ${
          reducedMotion ? "" : "aurora-blob-b"
        }`}
        style={{
          background:
            "linear-gradient(135deg, rgba(56, 189, 248, 0.34) 0%, rgba(100, 59, 234, 0.26) 100%)",
        }}
      />

      {/* 3. HERO-LOCALISED BACKDROP (scrolls cleanly out of view below hero — NEVER behind body cards) */}
      <motion.div
        style={reducedMotion ? undefined : { y: heroStageY }}
        className="absolute top-0 left-0 right-0 h-[780px] overflow-hidden"
      >
        {/* Max 2 localised hero aurora blobs (14% & 10% opacity) */}
        <div
          className="absolute -top-[140px] left-[16%] w-[540px] h-[440px] rounded-full blur-[110px] opacity-[0.14]"
          style={{
            background: "radial-gradient(circle, #643bea 0%, transparent 72%)",
          }}
        />
        <div
          className="absolute top-[20px] right-[14%] w-[440px] h-[360px] rounded-full blur-[115px] opacity-[0.10]"
          style={{
            background: "radial-gradient(circle, #ab83f4 0%, transparent 74%)",
          }}
        />

        {/* Large Faint Architectural SyncInk Wordmark & Crisp Rings Behind Hero + Hero Buttons */}
        <div className="absolute inset-x-0 top-[76px] flex flex-col items-center justify-center">
          <div className="text-[clamp(5.5rem,18vw,13.5rem)] font-bold tracking-[-0.06em] leading-none text-white/[0.032] select-none">
            SyncInk
          </div>
        </div>

        {/* Thin Architectural Concentric Rings & Vector Glyph */}
        <svg
          className="absolute left-1/2 -translate-x-1/2 top-[48px] w-[840px] max-w-[140vw] h-[520px] opacity-80"
          viewBox="0 0 840 520"
          fill="none"
        >
          <circle cx="420" cy="240" r="148" stroke="rgba(226,232,255,0.08)" strokeWidth="1" />
          <circle cx="420" cy="240" r="224" stroke="rgba(220,202,249,0.065)" strokeWidth="1" strokeDasharray="4 6" />
          <circle cx="420" cy="240" r="312" stroke="rgba(226,232,255,0.045)" strokeWidth="1" />
          {/* Horizontal tick-mark optical chord behind hero CTA row */}
          <line x1="120" y1="336" x2="720" y2="336" stroke="rgba(226,232,255,0.075)" strokeWidth="1" />
          {/* Faint geometric SyncInk S-arc */}
          <path
            d="M454 176C432 158 394 164 388 192C382 220 452 224 446 254C440 282 402 288 380 270"
            stroke="rgba(220,202,249,0.10)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>

        {/* Sharp-Edged Small Geometric Targets Behind Hero CTA Buttons */}
        <div
          className={`hidden sm:block absolute top-[270px] left-[calc(50%-148px)] w-[74px] h-[74px] rounded-full border border-white/25 ${
            reducedMotion ? "" : "aurora-blob-c"
          }`}
          style={{
            background:
              "linear-gradient(140deg, rgba(171, 131, 244, 0.56) 0%, rgba(100, 59, 234, 0.42) 55%, rgba(6, 8, 18, 0.6) 100%)",
          }}
        />
        <div
          className={`hidden sm:block absolute top-[276px] left-[calc(50%+64px)] w-[66px] h-[66px] rounded-full border border-cyan-200/30 ${
            reducedMotion ? "" : "aurora-blob-d"
          }`}
          style={{
            background:
              "linear-gradient(145deg, rgba(56, 189, 248, 0.44) 0%, rgba(100, 59, 234, 0.36) 75%)",
          }}
        />
      </motion.div>

      {/* 4. Bottom-Right Quick-Nav Dock Tick-Mark Ruler & Sharp Anchor Ring */}
      <div
        className="hidden md:block absolute bottom-2 right-4 w-[420px] h-[72px] opacity-85"
        style={{
          backgroundImage:
            "repeating-linear-gradient(90deg, rgba(226, 232, 255, 0.14) 0 1px, transparent 1px 12px), repeating-linear-gradient(90deg, rgba(226, 232, 255, 0.25) 0 1px, transparent 1px 48px)",
          backgroundSize: "100% 7px, 100% 14px",
          backgroundPosition: "bottom right, bottom right",
          backgroundRepeat: "no-repeat",
          maskImage: "linear-gradient(90deg, transparent 0%, #000 30%, #000 100%)",
          WebkitMaskImage: "linear-gradient(90deg, transparent 0%, #000 30%, #000 100%)",
        }}
      />
      <div
        className="hidden md:block absolute bottom-4 right-10 w-[56px] h-[56px] rounded-full border border-[#dccaf9]/28"
        style={{
          background:
            "linear-gradient(135deg, rgba(100, 59, 234, 0.46) 0%, rgba(56, 189, 248, 0.28) 100%)",
        }}
      />

      {/* 5. Fine Grain + Subtle Dark Framing Vignette (keeps deep obsidian contrast everywhere) */}
      <div className="aurora-grain-overlay absolute inset-0" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 90% 85% at 50% 40%, transparent 52%, rgba(5, 6, 9, 0.65) 100%)",
        }}
      />
    </div>
  );
}
