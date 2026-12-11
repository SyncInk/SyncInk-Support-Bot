"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight, Layers, Shield, Sparkles } from "lucide-react";
import { LiquidScope, useLiquid } from "@/components/liquid/LiquidProvider";
import {
  LiquidButton,
  LiquidCluster,
  LiquidGlass,
  LiquidHeroLens,
  LiquidSlider,
  LiquidSwitch,
  type LiquidDebugSnapshot,
} from "@/components/liquid/LiquidSurface";
import type { LiquidTier } from "@/lib/liquid-optics";

function DebugInspector({ snap, visible }: { snap?: LiquidDebugSnapshot; visible: boolean }) {
  if (!visible || !snap) return null;
  return (
    <div
      data-testid={`debug-map-${snap.id}`}
      className="mt-3 p-3 rounded-xl bg-[#050609]/92 border border-white/15 flex flex-wrap items-center gap-4 text-[11px] font-mono text-[var(--text-mid)]"
    >
      {snap.displacementUrl && (
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={snap.displacementUrl}
            alt="Displacement map"
            width={96}
            height={40}
            className="h-10 w-auto rounded border border-white/25 bg-black"
          />
          <span>Disp Map</span>
        </div>
      )}
      {snap.rimUrl && (
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={snap.rimUrl}
            alt="Specular rim map"
            width={96}
            height={40}
            className="h-10 w-auto rounded border border-white/25 bg-[#0a0c16]"
          />
          <span>Rim Map</span>
        </div>
      )}
      <div className="space-y-0.5 tabular-nums">
        <div>
          box: {snap.width}x{snap.height} · r={snap.radius} · bezel={snap.bezelWidth}px
        </div>
        <div>
          scale: R={snap.scale} / G={Math.round(snap.scale * 1.035)} / B={Math.round(snap.scale * 1.07)} · tier={snap.tier} · active={String(snap.active)}
        </div>
      </div>
    </div>
  );
}

function GlassLabInner() {
  const searchParams = useSearchParams();
  const { tier: browserDetectedTier } = useLiquid();

  const paramTier = searchParams.get("tier");
  const paramFilter = searchParams.get("filter");
  const paramFrozen = searchParams.get("frozen");
  const paramDebug = searchParams.get("glassdebug");

  const [tierOverride, setTierOverride] = useState<LiquidTier>(
    paramTier === "2" ? 2 : paramTier === "3" ? 3 : 1
  );
  const [filterOn, setFilterOn] = useState(paramFilter !== "off");
  const [frozen, setFrozen] = useState(paramFrozen === "1");
  const [glassDebug, setGlassDebug] = useState(paramDebug === "1");

  const [switchVal, setSwitchVal] = useState(true);
  const [sliderVal, setSliderVal] = useState(64);
  const [activeTab, setActiveTab] = useState("optics");
  const [snaps, setSnaps] = useState<Record<string, LiquidDebugSnapshot>>({});

  const lensStageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (paramTier === "1" || paramTier === "2" || paramTier === "3") {
      setTierOverride(Number(paramTier) as LiquidTier);
    }
    if (paramFilter === "on") setFilterOn(true);
    if (paramFilter === "off") setFilterOn(false);
    if (paramFrozen === "1") setFrozen(true);
    if (paramDebug === "1") setGlassDebug(true);
  }, [paramTier, paramFilter, paramFrozen, paramDebug]);

  const recordSnap = useCallback((key: string, snap: LiquidDebugSnapshot) => {
    setSnaps((prev) => {
      const existing = prev[key];
      if (
        existing &&
        existing.displacementUrl === snap.displacementUrl &&
        existing.scale === snap.scale &&
        existing.active === snap.active &&
        existing.tier === snap.tier
      ) {
        return prev;
      }
      return { ...prev, [key]: snap };
    });
  }, []);

  const tierLabel =
    tierOverride === 1
      ? `Tier 1 (Chromium SVG Refraction · Filter ${filterOn ? "ON" : "OFF"})`
      : tierOverride === 2
      ? "Tier 2 Fallback (Safari / Firefox: blur + saturate + rim, zero SVG displacement)"
      : "Tier 3 Fallback (Reduced Transparency / Solid surface, zero backdrop-filter)";

  return (
    <div className="min-h-screen bg-[#050609] text-[#f4f6ff] relative overflow-x-clip py-8 px-4 sm:px-8">
      {/* Shared calibration striped backdrop spanning full document behind all specimens */}
      <div
        aria-hidden="true"
        data-lab-backdrop="true"
        className="absolute inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage: frozen
            ? `repeating-linear-gradient(125deg, rgba(244, 246, 255, 0.22) 0px 3px, rgba(100, 59, 234, 0.28) 3px 6px, transparent 6px 26px),
               linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px),
               linear-gradient(to bottom, rgba(255,255,255,0.09) 1px, transparent 1px)`
            : `repeating-linear-gradient(125deg, rgba(244, 246, 255, 0.22) 0px 3px, rgba(100, 59, 234, 0.28) 3px 6px, transparent 6px 26px),
               linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px),
               linear-gradient(to bottom, rgba(255,255,255,0.09) 1px, transparent 1px)`,
          backgroundSize: "100% 100%, 44px 44px, 44px 44px",
        }}
      />

      {!frozen && (
        <style>{`
          @keyframes labDrift {
            0% { background-position: 0px 0px, 0 0, 0 0; }
            100% { background-position: 220px 0px, 0 0, 0 0; }
          }
          [data-lab-backdrop="true"] {
            animation: labDrift 10s linear infinite;
          }
        `}</style>
      )}

      <div className="max-w-5xl mx-auto space-y-8 relative">
        {/* Control Bar (Matte so it never competes for filter budget) */}
        <div
          data-testid="lab-header"
          className="rounded-2xl bg-[#0a0c16]/92 border border-white/15 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-lo)]">
                SyncInk Dev Calibration · NOINDEX
              </p>
              <h1 className="text-2xl font-semibold text-white">Optical Liquid Glass Lab</h1>
              <p data-testid="lab-tier-label" className="text-xs font-mono text-brand-200 mt-1">
                Active preview: {tierLabel} (Browser capability detected: Tier {browserDetectedTier})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <button
                type="button"
                onClick={() => setFilterOn((v) => !v)}
                className={`px-3 py-2 rounded-lg border ${
                  filterOn ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200" : "bg-rose-500/20 border-rose-400/50 text-rose-200"
                }`}
              >
                SVG Filter: {filterOn ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                onClick={() => setFrozen((v) => !v)}
                className="px-3 py-2 rounded-lg border bg-white/[0.06] border-white/20 text-white"
              >
                Backdrop: {frozen ? "FROZEN" : "MOVING"}
              </button>
              <button
                type="button"
                onClick={() => setGlassDebug((v) => !v)}
                className="px-3 py-2 rounded-lg border bg-white/[0.06] border-white/20 text-white"
              >
                ?glassdebug={glassDebug ? "1" : "0"}
              </button>
              {([1, 2, 3] as LiquidTier[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTierOverride(t)}
                  className={`px-3 py-2 rounded-lg border ${
                    tierOverride === t
                      ? "bg-[#643bea]/45 border-[#dccaf9]/60 text-white"
                      : "bg-white/[0.05] border-white/15 text-[var(--text-mid)]"
                  }`}
                >
                  Tier {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <LiquidScope tier={tierOverride} disableSvgFilter={!filterOn} glassDebug={glassDebug}>
          <div className="space-y-72 pb-40">
            {/* SPECIMEN 1: NAVBAR CAPSULE OVER STRIPES + TEXT */}
            <section className="relative py-16 px-4">
              <div
                aria-hidden="true"
                className="text-5xl sm:text-7xl font-bold tracking-tight text-white/45 select-none text-center"
              >
                SYNCINK NAVBAR OPTICS
              </div>
              <div className="max-w-2xl mx-auto -mt-12" data-lab-control="navbar">
                <LiquidGlass
                  variant="capsule"
                  priority={3}
                  bezelWidth={20}
                  glassThickness={54}
                  blurPx={0.6}
                  onDebugSnapshot={(s) => recordSnap("navbar", s)}
                  className="h-14 px-6 flex items-center justify-between"
                >
                  <span className="text-sm font-semibold text-white">SyncInk Navbar Pill</span>
                  <span className="text-xs font-mono text-[var(--text-mid)]">20px bezel · scale 54</span>
                </LiquidGlass>
              </div>
              <DebugInspector snap={snaps.navbar} visible={glassDebug} />
            </section>

            {/* SPECIMEN 2: CTA & GLASS BUTTONS */}
            <section className="relative py-16 px-4">
              <div
                aria-hidden="true"
                className="text-4xl sm:text-6xl font-bold tracking-tight text-white/45 select-none text-center"
              >
                EXPLORE &amp; CONSOLE BUTTONS
              </div>
              <div className="flex flex-wrap items-center justify-center gap-6 -mt-10" data-lab-control="buttons">
                <div data-lab-control="btn-primary">
                  <LiquidButton
                    tone="primary"
                    bezelWidth={18}
                    glassThickness={54}
                    priority={3}
                    onDebugSnapshot={(s) => recordSnap("btnPrimary", s)}
                    className="h-12 px-7 rounded-full font-semibold text-sm"
                  >
                    <span>Explore bots</span>
                    <ChevronRight className="w-4 h-4" />
                  </LiquidButton>
                </div>

                <div data-lab-control="btn-glass">
                  <LiquidButton
                    tone="glass"
                    bezelWidth={18}
                    glassThickness={54}
                    priority={3}
                    onDebugSnapshot={(s) => recordSnap("btnGlass", s)}
                    className="h-12 px-7 rounded-full font-semibold text-sm"
                  >
                    <Layers className="w-4 h-4 text-sky-300" />
                    <span>Multi-Bot Console</span>
                  </LiquidButton>
                </div>
              </div>
              <DebugInspector snap={snaps.btnPrimary} visible={glassDebug} />
              <DebugInspector snap={snaps.btnGlass} visible={glassDebug} />
            </section>

            {/* SPECIMEN 3: ACTIVE TAB INDICATOR + QUICK-NAV DOCK */}
            <section className="relative py-16 px-4">
              <div
                aria-hidden="true"
                className="text-4xl sm:text-6xl font-bold tracking-tight text-white/45 select-none text-center"
              >
                ACTIVE TAB &amp; DOCK CAPSULE
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6 -mt-9">
                <div data-lab-control="active-tab" className="p-1.5 rounded-full bg-[#0a0c16]/45 border border-white/15">
                  <LiquidCluster
                    persistKey="lab-tabs"
                    activeId={activeTab}
                    onSelect={setActiveTab}
                    onActiveDebugSnapshot={(s) => recordSnap("activeTab", s)}
                    items={[
                      { id: "optics", label: "Optics" },
                      { id: "dispersion", label: "Dispersion" },
                      { id: "bezel", label: "Bezel" },
                    ]}
                  />
                </div>

                <div data-lab-control="dock">
                  <LiquidGlass
                    variant="capsule"
                    priority={3}
                    bezelWidth={20}
                    glassThickness={54}
                    blurPx={0.6}
                    onDebugSnapshot={(s) => recordSnap("dock", s)}
                    className="h-12 px-5 flex items-center gap-3 text-xs font-medium text-white"
                  >
                    <Sparkles className="w-4 h-4 text-brand-200" />
                    <span>Quick nav</span>
                    <Shield className="w-4 h-4 text-emerald-300" />
                  </LiquidGlass>
                </div>
              </div>
              <DebugInspector snap={snaps.activeTab} visible={glassDebug} />
              <DebugInspector snap={snaps.dock} visible={glassDebug} />
            </section>

            {/* SPECIMEN 4: SWITCH KNOB + SLIDER KNOB */}
            <section className="relative py-16 px-4">
              <div
                aria-hidden="true"
                className="text-4xl sm:text-6xl font-bold tracking-tight text-white/45 select-none text-center"
              >
                SWITCH &amp; SLIDER LENS KNOBS
              </div>
              <div className="max-w-lg mx-auto -mt-8 flex items-center justify-center gap-8" data-lab-control="knobs">
                <LiquidSwitch
                  checked={switchVal}
                  onChange={setSwitchVal}
                  label="Calibration switch"
                  onDebugSnapshot={(s) => recordSnap("switchKnob", s)}
                />
                <div className="w-64">
                  <LiquidSlider
                    value={sliderVal}
                    onChange={setSliderVal}
                    label="Calibration slider"
                    onDebugSnapshot={(s) => recordSnap("sliderKnob", s)}
                  />
                </div>
              </div>
              <DebugInspector snap={snaps.switchKnob} visible={glassDebug} />
              <DebugInspector snap={snaps.sliderKnob} visible={glassDebug} />
            </section>

            {/* SPECIMEN 5: MEGA MENU DROPDOWN PANEL */}
            <section className="relative py-16 px-4">
              <div
                aria-hidden="true"
                className="text-4xl sm:text-6xl font-bold tracking-tight text-white/45 select-none text-center"
              >
                MEGA MENU &amp; DROPDOWN EDGE BEND
              </div>
              <div className="max-w-md mx-auto -mt-8" data-lab-control="dropdown">
                <LiquidGlass
                  variant="dropdown"
                  priority={3}
                  bezelWidth={24}
                  glassThickness={56}
                  blurPx={0.8}
                  onDebugSnapshot={(s) => recordSnap("dropdown", s)}
                  className="p-5 rounded-3xl space-y-2"
                >
                  <div className="text-sm font-semibold text-white">Resources Dropdown Specimen</div>
                  <p className="text-xs text-[var(--text-mid)] leading-relaxed">
                    Notice the 24px curved bezel warping diagonal calibration stripes and headline letterforms around the perimeter while interior copy remains legible.
                  </p>
                </LiquidGlass>
              </div>
              <DebugInspector snap={snaps.dropdown} visible={glassDebug} />
            </section>

            {/* SPECIMEN 6: 120PX HERO SPHERICAL CURSOR LENS */}
            <section className="relative py-10 px-4">
              <div
                ref={lensStageRef}
                data-lab-control="lens"
                className="relative max-w-2xl mx-auto h-44 rounded-3xl border border-white/15 flex items-center justify-center overflow-clip"
              >
                <div className="text-3xl sm:text-5xl font-bold tracking-tight text-white/85 select-none px-6 text-center">
                  48kHz Opus &amp; SyncInk Grid
                </div>
                <LiquidHeroLens
                  containerRef={lensStageRef}
                  pinnedCenter={{ x: 280, y: 88 }}
                  onDebugSnapshot={(s) => recordSnap("heroLens", s)}
                />
              </div>
              <DebugInspector snap={snaps.heroLens} visible={glassDebug} />
            </section>
          </div>
        </LiquidScope>
      </div>
    </div>
  );
}

export default function GlassLabPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#050609]" />}>
      <GlassLabInner />
    </Suspense>
  );
}
