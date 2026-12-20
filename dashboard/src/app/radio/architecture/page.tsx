"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MotionConfig } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Code2,
  Cpu,
  Download,
  GitBranch,
  Layers,
  LayoutGrid,
  Lock,
  Network,
  Radio,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { LiquidButton, LiquidGlass } from "@/components/liquid/LiquidSurface";
import {
  ARCHITECTURE_EDGES,
  ARCHITECTURE_LAYERS,
  ARCHITECTURE_NODES,
  ARCHITECTURE_VIEWBOX,
  CLOSED_SOURCE_NOTICE,
  ENGINEERING_PATTERNS,
  FLOW_TRACES,
  type ArchitectureEdge,
  type ArchitectureLayer,
  type ArchitectureNode,
  type FlowTraceId,
} from "@/lib/radio-architecture";
import { computeEdgePath } from "@/lib/radio-architecture-export";

function wrapSvgLines(text: string, maxChars: number, maxLines = 2): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:\s]*$/, "") + "…";
  }
  return lines;
}

export default function RadioArchitectureViewPage() {
  const [activeFlow, setActiveFlow] = useState<FlowTraceId>("all");
  const [selectedNodeId, setSelectedNodeId] = useState<string>("music-cog");
  const [viewMode, setViewMode] = useState<"blueprint" | "layers">("blueprint");
  const [zoomScale, setZoomScale] = useState<number>(1);

  const layerMap = useMemo(
    () => new Map<string, ArchitectureLayer>(ARCHITECTURE_LAYERS.map((l) => [l.id, l])),
    []
  );
  const nodeMap = useMemo(
    () => new Map<string, ArchitectureNode>(ARCHITECTURE_NODES.map((n) => [n.id, n])),
    []
  );

  const activeFlowMeta = useMemo(
    () => FLOW_TRACES.find((f) => f.id === activeFlow) ?? FLOW_TRACES[0],
    [activeFlow]
  );

  const selectedNode = useMemo(
    () => nodeMap.get(selectedNodeId) ?? ARCHITECTURE_NODES[0],
    [nodeMap, selectedNodeId]
  );

  const selectedLayer = useMemo(
    () => layerMap.get(selectedNode.layer) ?? ARCHITECTURE_LAYERS[0],
    [layerMap, selectedNode]
  );

  const inboundEdges = useMemo(
    () => ARCHITECTURE_EDGES.filter((e) => e.to === selectedNode.id),
    [selectedNode.id]
  );

  const outboundEdges = useMemo(
    () => ARCHITECTURE_EDGES.filter((e) => e.from === selectedNode.id),
    [selectedNode.id]
  );

  const flowNodeIds = useMemo(() => {
    if (activeFlow === "all") {
      return new Set(ARCHITECTURE_NODES.map((n) => n.id));
    }
    return new Set(
      ARCHITECTURE_NODES.filter((n) => n.flows.includes(activeFlow)).map((n) => n.id)
    );
  }, [activeFlow]);

  const flowEdgeIds = useMemo(() => {
    if (activeFlow === "all") {
      return new Set(ARCHITECTURE_EDGES.map((e) => e.id));
    }
    return new Set(
      ARCHITECTURE_EDGES.filter((e) => e.flows.includes(activeFlow)).map((e) => e.id)
    );
  }, [activeFlow]);

  const neighborNodeIds = useMemo(() => {
    const ids = new Set<string>([selectedNode.id]);
    for (const edge of ARCHITECTURE_EDGES) {
      if (edge.from === selectedNode.id) ids.add(edge.to);
      if (edge.to === selectedNode.id) ids.add(edge.from);
    }
    return ids;
  }, [selectedNode.id]);

  const computedEdges = useMemo(() => {
    return ARCHITECTURE_EDGES.map((edge: ArchitectureEdge) => {
      const fromNode = nodeMap.get(edge.from);
      const toNode = nodeMap.get(edge.to);
      if (!fromNode || !toNode) return null;
      const fromLayer = layerMap.get(fromNode.layer);
      const stroke = fromLayer?.accentHex ?? "#94a3b8";
      const path = computeEdgePath(fromNode.box, toNode.box);
      return { edge, fromNode, toNode, stroke, path };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [layerMap, nodeMap]);

  const handleSelectNode = (nodeId: string) => {
    setSelectedNodeId(nodeId);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-slate-100 flex flex-col font-sans overflow-x-clip selection:bg-purple-600 selection:text-white relative">
        <PublicNavbar />

        <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
          {/* ========================================================= */}
          {/* HERO HEADER */}
          {/* ========================================================= */}
          <LiquidGlass variant="panel" accent="purple" className="rounded-2xl p-6 sm:p-8 lg:p-10">
            <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
              <div className="flex items-start sm:items-center gap-5 min-w-0 flex-1">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl liquid-glass liquid-glass-pill lg-chromatic p-1.5 flex items-center justify-center overflow-hidden">
                    <Image
                      src="/radio-logo.png"
                      alt="SyncInk Radio Logo"
                      width={80}
                      height={80}
                      className="w-full h-full object-cover rounded-xl"
                      priority
                    />
                  </div>
                </div>

                <div className="space-y-2 min-w-0">
                  <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-purple-300">
                    <Network className="w-3.5 h-3.5 text-purple-400" />
                    <span>System Blueprint · 6 Layers · {ARCHITECTURE_NODES.length} Modules · {ARCHITECTURE_EDGES.length} Bridges</span>
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                    SyncInk Radio — How It Really Works
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                    Interactive verification map of our production architecture across Cloudflare edge routing,{" "}
                    <code className="text-purple-300 font-mono text-xs sm:text-sm">discord.py</code> Gateway &amp; DAVE E2EE voice streaming,
                    Audia AI recommendations, <code className="text-sky-300 font-mono text-xs sm:text-sm">aiohttp :8888</code> 1Hz WebSockets, Spotify PKCE, and dual Postgres/SQLite persistence.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 min-w-0 xl:max-w-md xl:justify-end">
                <LiquidButton
                  href="/radio/architecture/download"
                  tone="purple"
                  physicsGroup="arch-hero-cta"
                  className="h-11 px-5 rounded-full font-bold text-xs sm:text-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Diagrams &amp; Spec</span>
                </LiquidButton>

                <LiquidButton
                  href="/dashboard/radio"
                  tone="glass"
                  physicsGroup="arch-hero-cta"
                  className="h-11 px-4 rounded-full font-semibold text-xs sm:text-sm"
                >
                  <Radio className="w-4 h-4 text-purple-300" />
                  <span>Live Console</span>
                </LiquidButton>

                <LiquidButton
                  href="/audia"
                  tone="cyan"
                  physicsGroup="arch-hero-cta"
                  className="h-11 px-4 rounded-full font-semibold text-xs sm:text-sm"
                >
                  <Sparkles className="w-4 h-4 text-sky-300" />
                  <span>Audia AI Spec</span>
                </LiquidButton>
              </div>
            </div>
          </LiquidGlass>

          {/* ========================================================= */}
          {/* MANDATORY CLOSED-SOURCE + DEVELOPER REFERENCE NOTICE */}
          {/* ========================================================= */}
          <LiquidGlass
            variant="elevated"
            accent="amber"
            className="rounded-2xl p-5 sm:p-6 border border-amber-400/25"
            data-testid="closed-source-notice"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Lock className="w-5 h-5 text-amber-300" />
                </div>
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/25 text-[11px] font-mono uppercase tracking-wider text-amber-200">
                    <span>{CLOSED_SOURCE_NOTICE.badge}</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {CLOSED_SOURCE_NOTICE.headline}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-4xl">
                    {CLOSED_SOURCE_NOTICE.body}
                  </p>
                </div>
              </div>

              <div className="lg:w-72 shrink-0 rounded-xl bg-black/35 border border-white/10 p-3.5 text-xs space-y-1.5">
                <div className="font-semibold text-amber-200 flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5" />
                  <span>What Discord Devs Can Reuse</span>
                </div>
                <p className="text-slate-400 leading-relaxed">
                  Module boundaries, SQL dual-placeholder adapter, 1Hz WebSocket tick loop, PKCE vault architecture, and AI fallback tiers.
                </p>
              </div>
            </div>
          </LiquidGlass>

          {/* ========================================================= */}
          {/* FLOW TRACE FILTER + VIEW MODE CONTROLS */}
          {/* ========================================================= */}
          <LiquidGlass variant="surface" accent="neutral" className="rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Interactive Signal Trace Filter
                </div>
                <p className="text-xs sm:text-sm text-slate-300">
                  Select a runtime pipeline to isolate active modules and arrows, then click any module box to inspect its real file path &amp; developer takeaway.
                </p>
              </div>

              {/* View Mode + Zoom Bar */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="inline-flex items-center rounded-full p-1 bg-black/40 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setViewMode("blueprint")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      viewMode === "blueprint"
                        ? "bg-purple-500/25 text-white border border-purple-400/40"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Network className="w-3.5 h-3.5" />
                    <span>Blueprint Map</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("layers")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      viewMode === "layers"
                        ? "bg-purple-500/25 text-white border border-purple-400/40"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Layer Cards</span>
                  </button>
                </div>

                {viewMode === "blueprint" && (
                  <div className="inline-flex items-center gap-1 rounded-full px-2 py-1 bg-black/40 border border-white/10 text-xs">
                    <button
                      type="button"
                      onClick={() => setZoomScale((s) => Math.max(0.75, Number((s - 0.15).toFixed(2))))}
                      className="p-1 text-slate-300 hover:text-white rounded-full hover:bg-white/10"
                      aria-label="Zoom out diagram"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-1.5 font-mono text-[11px] text-slate-300 min-w-[42px] text-center">
                      {Math.round(zoomScale * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoomScale((s) => Math.min(1.45, Number((s + 0.15).toFixed(2))))}
                      className="p-1 text-slate-300 hover:text-white rounded-full hover:bg-white/10"
                      aria-label="Zoom in diagram"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    {zoomScale !== 1 && (
                      <button
                        type="button"
                        onClick={() => setZoomScale(1)}
                        className="px-2 py-0.5 text-[11px] font-medium text-purple-300 hover:text-white rounded-full hover:bg-white/10"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Flow Buttons */}
            <div className="flex flex-wrap gap-2">
              {FLOW_TRACES.map((trace) => {
                const isActive = trace.id === activeFlow;
                return (
                  <button
                    key={trace.id}
                    type="button"
                    onClick={() => setActiveFlow(trace.id)}
                    aria-pressed={isActive}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      isActive
                        ? "bg-purple-500/25 border-purple-400/50 text-white shadow-[0_0_20px_rgba(168,85,247,0.2)]"
                        : "bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    {trace.label}
                  </button>
                );
              })}
            </div>

            {/* Active Trace Summary Strip */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
              <div className="flex items-center gap-2 text-slate-200">
                <GitBranch className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="font-semibold text-white">{activeFlowMeta.label}:</span>
                <span className="text-slate-300">{activeFlowMeta.shortDesc}</span>
              </div>
              <div className="font-mono text-[11px] text-slate-400 shrink-0">
                Active: {flowNodeIds.size} modules · {flowEdgeIds.size} connections
              </div>
            </div>
          </LiquidGlass>

          {/* ========================================================= */}
          {/* INTERACTIVE BLUEPRINT + MODULE INSPECTOR */}
          {/* ========================================================= */}
          {viewMode === "blueprint" ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between sm:hidden text-xs text-slate-400 px-1">
                <span>Swipe horizontally inside blueprint or switch to Layer Cards</span>
                <button
                  type="button"
                  onClick={() => setViewMode("layers")}
                  className="text-purple-300 font-semibold underline underline-offset-2"
                >
                  Open Layer Cards
                </button>
              </div>

              <LiquidGlass variant="panel" accent="neutral" className="rounded-2xl p-2 sm:p-3 overflow-hidden">
                <div className="w-full overflow-x-auto overflow-y-hidden rounded-xl bg-[#050609] border border-white/10">
                  <div
                    style={{
                      width: `${Math.round(100 * zoomScale)}%`,
                      minWidth: "820px",
                    }}
                    className="mx-auto transition-[width] duration-200"
                  >
                    <svg
                      viewBox={`0 0 ${ARCHITECTURE_VIEWBOX.width} ${ARCHITECTURE_VIEWBOX.height}`}
                      className="w-full h-auto block select-none"
                      role="img"
                      aria-label="Interactive SyncInk Radio 6-layer system architecture blueprint"
                    >
                      <defs>
                        <pattern id="interactiveGrid" width="44" height="44" patternUnits="userSpaceOnUse">
                          <path
                            d="M 44 0 L 0 0 0 44"
                            fill="none"
                            stroke="#ffffff"
                            strokeOpacity="0.032"
                            strokeWidth="1"
                          />
                        </pattern>
                        {ARCHITECTURE_LAYERS.map((l) => (
                          <marker
                            key={l.id}
                            id={`live-arrow-${l.id}`}
                            viewBox="0 0 10 10"
                            refX="8.5"
                            refY="5"
                            markerWidth="6.5"
                            markerHeight="6.5"
                            orient="auto-start-reverse"
                          >
                            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={l.accentHex} fillOpacity="0.92" />
                          </marker>
                        ))}
                      </defs>

                      <rect
                        width={ARCHITECTURE_VIEWBOX.width}
                        height={ARCHITECTURE_VIEWBOX.height}
                        fill="#050609"
                      />
                      <rect
                        width={ARCHITECTURE_VIEWBOX.width}
                        height={ARCHITECTURE_VIEWBOX.height}
                        fill="url(#interactiveGrid)"
                      />

                      {/* Title inside SVG */}
                      <text
                        x="42"
                        y="48"
                        fontFamily="Inter, Segoe UI, system-ui, sans-serif"
                        fontSize="24"
                        fontWeight="800"
                        fill="#f8fafc"
                      >
                        SyncInk Radio — Live System Architecture Topology
                      </text>
                      <text
                        x="42"
                        y="70"
                        fontFamily="Inter, Segoe UI, system-ui, sans-serif"
                        fontSize="12.5"
                        fill="#94a3b8"
                      >
                        Click any module box to trace upstream/downstream signal paths and read developer notes below
                      </text>

                      {/* Layers */}
                      {ARCHITECTURE_LAYERS.map((layer) => {
                        const { x, y, w, h } = layer.box;
                        return (
                          <g key={layer.id}>
                            <rect
                              x={x}
                              y={y}
                              width={w}
                              height={h}
                              rx="18"
                              fill={layer.bgHex}
                              stroke={layer.borderHex}
                              strokeWidth="1.25"
                            />
                            <text
                              x={x + 22}
                              y={y + 28}
                              fontFamily="Inter, Segoe UI, system-ui, sans-serif"
                              fontSize="14"
                              fontWeight="700"
                              fill={layer.accentHex}
                            >
                              {layer.title}
                            </text>
                            <text
                              x={x + 22}
                              y={y + 46}
                              fontFamily="Inter, Segoe UI, system-ui, sans-serif"
                              fontSize="11.5"
                              fill="#94a3b8"
                            >
                              {layer.subtitle}
                            </text>
                            <rect
                              x={x + w - 122}
                              y={y + 14}
                              width="102"
                              height="22"
                              rx="11"
                              fill="#0b0e17"
                              stroke={layer.borderHex}
                              strokeWidth="1"
                            />
                            <text
                              x={x + w - 71}
                              y={y + 29}
                              textAnchor="middle"
                              fontFamily="JetBrains Mono, Consolas, monospace"
                              fontSize="10"
                              fontWeight="600"
                              fill={layer.accentHex}
                            >
                              {layer.pillText}
                            </text>
                          </g>
                        );
                      })}

                      {/* Edges */}
                      {computedEdges.map(({ edge, fromNode, stroke, path }) => {
                        const inFlow = flowEdgeIds.has(edge.id);
                        const touchesSelected =
                          edge.from === selectedNode.id || edge.to === selectedNode.id;
                        const opacity = touchesSelected
                          ? 0.96
                          : activeFlow === "all"
                          ? 0.34
                          : inFlow
                          ? 0.72
                          : 0.08;
                        const strokeWidth = touchesSelected ? 2.5 : inFlow ? 1.7 : 1.1;

                        return (
                          <path
                            key={edge.id}
                            d={path.d}
                            fill="none"
                            stroke={stroke}
                            strokeOpacity={opacity}
                            strokeWidth={strokeWidth}
                            strokeDasharray={edge.dashed ? "5 4" : undefined}
                            markerEnd={`url(#live-arrow-${fromNode.layer})`}
                          />
                        );
                      })}

                      {/* Nodes */}
                      {ARCHITECTURE_NODES.map((node) => {
                        const layer = layerMap.get(node.layer);
                        const accent = layer?.accentHex ?? "#a78bfa";
                        const { x, y, w, h } = node.box;
                        const isSelected = node.id === selectedNode.id;
                        const isNeighbor = neighborNodeIds.has(node.id);
                        const inFlow = flowNodeIds.has(node.id);
                        const nodeOpacity = isSelected || isNeighbor ? 1 : inFlow ? 0.95 : 0.25;
                        const maxChars = Math.max(28, Math.floor((w - 28) / 6.3));
                        const lines = wrapSvgLines(node.summary, maxChars, 2);

                        return (
                          <g
                            key={node.id}
                            role="button"
                            tabIndex={0}
                            aria-label={`${node.title} (${node.modulePath})`}
                            onClick={() => handleSelectNode(node.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleSelectNode(node.id);
                              }
                            }}
                            style={{ cursor: "pointer", opacity: nodeOpacity }}
                          >
                            {isSelected && (
                              <rect
                                x={x - 3}
                                y={y - 3}
                                width={w + 6}
                                height={h + 6}
                                rx="15"
                                fill="none"
                                stroke={accent}
                                strokeOpacity="0.6"
                                strokeWidth="2"
                              />
                            )}
                            <rect
                              x={x}
                              y={y}
                              width={w}
                              height={h}
                              rx="12"
                              fill={isSelected ? "#13192c" : "#0b0e17"}
                              stroke={isSelected ? accent : "#1e293b"}
                              strokeWidth={isSelected ? "1.8" : "1.15"}
                            />
                            <rect x={x} y={y + 8} width="3.5" height={h - 16} rx="2" fill={accent} />
                            <text
                              x={x + 14}
                              y={y + 23}
                              fontFamily="Inter, Segoe UI, system-ui, sans-serif"
                              fontSize="12.5"
                              fontWeight="700"
                              fill="#f8fafc"
                            >
                              {node.title}
                            </text>
                            <text
                              x={x + 14}
                              y={y + 40}
                              fontFamily="JetBrains Mono, Consolas, monospace"
                              fontSize="10"
                              fill={accent}
                            >
                              {node.modulePath}
                            </text>
                            {lines.map((ln, idx) => (
                              <text
                                key={idx}
                                x={x + 14}
                                y={y + 57 + idx * 14}
                                fontFamily="Inter, Segoe UI, system-ui, sans-serif"
                                fontSize="10.5"
                                fill="#94a3b8"
                              >
                                {ln}
                              </text>
                            ))}
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
              </LiquidGlass>
            </div>
          ) : (
            /* RESPONSIVE LAYER CARDS VIEW */
            <div className="space-y-6">
              {ARCHITECTURE_LAYERS.map((layer) => {
                const layerNodes = ARCHITECTURE_NODES.filter((n) => n.layer === layer.id);
                return (
                  <LiquidGlass
                    key={layer.id}
                    variant="panel"
                    accent="neutral"
                    className="rounded-2xl p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
                      <div>
                        <h3 className="text-base sm:text-lg font-bold" style={{ color: layer.accentHex }}>
                          {layer.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-400">{layer.subtitle}</p>
                      </div>
                      <span
                        className="self-start sm:self-auto px-3 py-1 rounded-full font-mono text-[11px] font-semibold bg-black/40 border"
                        style={{ color: layer.accentHex, borderColor: layer.borderHex }}
                      >
                        {layer.pillText}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {layerNodes.map((node) => {
                        const isSelected = node.id === selectedNode.id;
                        const inFlow = flowNodeIds.has(node.id);
                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => handleSelectNode(node.id)}
                            className={`text-left rounded-xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                              isSelected
                                ? "bg-white/[0.08] border-purple-400/60 shadow-[0_0_24px_rgba(168,85,247,0.18)]"
                                : inFlow
                                ? "bg-black/35 border-white/10 hover:border-white/25 hover:bg-white/[0.04]"
                                : "bg-black/20 border-white/5 opacity-45 hover:opacity-80"
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-sm font-bold text-white">{node.title}</span>
                                <span
                                  className="w-2 h-2 rounded-full shrink-0 mt-1.5"
                                  style={{ backgroundColor: layer.accentHex }}
                                />
                              </div>
                              <div className="font-mono text-[11px]" style={{ color: layer.accentHex }}>
                                {node.modulePath}
                              </div>
                              <p className="text-xs text-slate-300 leading-relaxed">{node.summary}</p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {node.tags.map((t) => (
                                <span
                                  key={t}
                                  className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 font-mono text-[10px] text-slate-300"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </LiquidGlass>
                );
              })}
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE INSPECTOR PANEL */}
          {/* ========================================================= */}
          <LiquidGlass
            id="inspector"
            variant="elevated"
            accent="purple"
            className="rounded-2xl p-6 sm:p-8 space-y-6"
            data-testid="module-inspector"
          >
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5 pb-5 border-b border-white/10">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold bg-black/50 border"
                    style={{
                      color: selectedLayer.accentHex,
                      borderColor: selectedLayer.borderHex,
                    }}
                  >
                    {selectedLayer.title}
                  </span>
                  <span className="px-2.5 py-1 rounded-full font-mono text-[11px] bg-white/[0.06] border border-white/10 text-slate-200">
                    {selectedNode.modulePath}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">{selectedNode.title}</h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {selectedNode.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1 rounded-lg bg-white/[0.05] border border-white/10 font-mono text-xs text-slate-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-black/35 border border-white/10 p-5 space-y-2">
                <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
                  Production Role
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">{selectedNode.summary}</p>
              </div>

              <div className="rounded-xl bg-purple-950/25 border border-purple-400/25 p-5 space-y-2">
                <div className="text-xs font-mono uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Discord Developer Takeaway</span>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">{selectedNode.devTakeaway}</p>
              </div>
            </div>

            {/* Interactive Graph Links */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-black/30 border border-white/10 p-4 space-y-3">
                <div className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
                  <span>Inbound Signals ({inboundEdges.length})</span>
                </div>
                {inboundEdges.length === 0 ? (
                  <p className="text-xs text-slate-500">Top-level system entry point.</p>
                ) : (
                  <div className="space-y-2">
                    {inboundEdges.map((e) => {
                      const src = nodeMap.get(e.from);
                      if (!src) return null;
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => handleSelectNode(src.id)}
                          className="w-full text-left px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 transition-colors flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-white">{src.title}</span>
                          <span className="text-slate-400 font-mono truncate">{e.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-black/30 border border-white/10 p-4 space-y-3">
                <div className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Outbound Dispatches ({outboundEdges.length})</span>
                </div>
                {outboundEdges.length === 0 ? (
                  <p className="text-xs text-slate-500">Terminal runtime or storage sink.</p>
                ) : (
                  <div className="space-y-2">
                    {outboundEdges.map((e) => {
                      const dst = nodeMap.get(e.to);
                      if (!dst) return null;
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => handleSelectNode(dst.id)}
                          className="w-full text-left px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 transition-colors flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-white">{dst.title}</span>
                          <span className="text-slate-400 font-mono truncate">{e.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </LiquidGlass>

          {/* ========================================================= */}
          {/* HOW IT REALLY WORKS — KEY ENGINEERING PATTERNS */}
          {/* ========================================================= */}
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-sky-300">
                  <Cpu className="w-4 h-4" />
                  <span>Real Production Engineering</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white">
                  5 Core Patterns Behind SyncInk Radio
                </h2>
              </div>
              <Link
                href="/radio/architecture/download"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-purple-300 hover:text-white transition-colors"
              >
                <span>Download full Markdown guide &amp; diagrams</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {ENGINEERING_PATTERNS.map((pattern) => (
                <LiquidGlass
                  key={pattern.id}
                  variant="surface"
                  accent="neutral"
                  className="rounded-2xl p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <span className="font-mono text-xs font-bold text-purple-400">
                          PATTERN {pattern.num}
                        </span>
                        <h3 className="text-lg font-bold text-white leading-snug">
                          {pattern.title}
                        </h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 font-mono text-[11px] text-sky-300 shrink-0 max-w-[190px] truncate">
                        {pattern.moduleRef}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs sm:text-sm">
                      <p className="text-slate-400 leading-relaxed">
                        <strong className="text-slate-200">Problem: </strong>
                        {pattern.problem}
                      </p>
                      <p className="text-slate-300 leading-relaxed">
                        <strong className="text-white">How SyncInk Solves It: </strong>
                        {pattern.howItWorks}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-emerald-950/25 border border-emerald-400/20 p-3.5 text-xs text-emerald-100 leading-relaxed">
                    <strong className="text-emerald-300 font-semibold">Discord Dev Tip: </strong>
                    {pattern.devTip}
                  </div>
                </LiquidGlass>
              ))}
            </div>
          </section>

          {/* ========================================================= */}
          {/* BOTTOM CTA TO DOWNLOAD CENTER */}
          {/* ========================================================= */}
          <LiquidGlass variant="panel" accent="cyan" className="rounded-2xl p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-sky-300">
                  <Layers className="w-4 h-4" />
                  <span>Offline Reference Pack</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  Take the Architecture Blueprint Offline
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Download the 3360×2520 ultra-HD diagram (PNG), scalable vector artwork (SVG), Mermaid script, complete Markdown developer handbook, or structured JSON spec.{" "}
                  <span className="text-amber-200 font-medium">
                    SyncInk Radio remains closed-source; all exported docs are for Discord developer learning.
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap gap-3 shrink-0">
                <LiquidButton
                  href="/radio/architecture/download"
                  tone="cyan"
                  physicsGroup="arch-bottom-cta"
                  className="h-12 px-6 rounded-full font-bold text-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>Open Download Center</span>
                </LiquidButton>
              </div>
            </div>
          </LiquidGlass>
        </main>

        <PublicFooter />
      </div>
    </MotionConfig>
  );
}
