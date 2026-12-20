"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { MotionConfig } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileJson,
  FileText,
  Lock,
  Network,
  Radio,
  Sparkles,
} from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { LiquidButton, LiquidGlass } from "@/components/liquid/LiquidSurface";
import {
  ARCHITECTURE_EDGES,
  ARCHITECTURE_LAYERS,
  ARCHITECTURE_NODES,
  CLOSED_SOURCE_NOTICE,
} from "@/lib/radio-architecture";
import {
  buildArchitectureJsonSpec,
  buildArchitectureMarkdownGuide,
  buildArchitectureMermaid,
} from "@/lib/radio-architecture-export";
import fileManifest from "@/lib/radio-architecture-files.json";

type PreviewTab = "mmd" | "md" | "json";

const FORMAT_ICONS: Record<string, React.ReactNode> = {
  png: <FileImage className="w-5 h-5 text-purple-300" />,
  svg: <Sparkles className="w-5 h-5 text-sky-300" />,
  mmd: <Network className="w-5 h-5 text-emerald-300" />,
  md: <FileText className="w-5 h-5 text-amber-300" />,
  json: <FileJson className="w-5 h-5 text-pink-300" />,
};

export default function RadioArchitectureDownloadPage() {
  const [previewTab, setPreviewTab] = useState<PreviewTab>("mmd");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const sourceTexts = useMemo<Record<PreviewTab, string>>(
    () => ({
      mmd: buildArchitectureMermaid(),
      md: buildArchitectureMarkdownGuide(),
      json: buildArchitectureJsonSpec(),
    }),
    []
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked by browser permission
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-slate-100 flex flex-col font-sans overflow-x-clip selection:bg-purple-600 selection:text-white relative">
        <PublicNavbar />

        <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
          {/* ========================================================= */}
          {/* HERO HEADER */}
          {/* ========================================================= */}
          <LiquidGlass variant="panel" accent="cyan" className="rounded-2xl p-6 sm:p-8 lg:p-10">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-sky-300">
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    Offline Reference Center · {fileManifest.files.length} Formats ·{" "}
                    {fileManifest.pngDimensions.width}×{fileManifest.pngDimensions.height} Master PNG
                  </span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                  Download SyncInk Radio Architecture
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Grab crisp offline copies of how SyncInk Radio really works — from Ultra-HD static visuals and infinite-zoom vectors to editable Mermaid scripts and full developer documentation.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <LiquidButton
                  href="/radio/architecture"
                  tone="purple"
                  physicsGroup="dl-hero-cta"
                  className="h-11 px-5 rounded-full font-bold text-xs sm:text-sm"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Interactive View</span>
                </LiquidButton>

                <LiquidButton
                  href="/dashboard/radio"
                  tone="glass"
                  physicsGroup="dl-hero-cta"
                  className="h-11 px-4 rounded-full font-semibold text-xs sm:text-sm"
                >
                  <Radio className="w-4 h-4 text-purple-300" />
                  <span>Live Console</span>
                </LiquidButton>
              </div>
            </div>
          </LiquidGlass>

          {/* ========================================================= */}
          {/* MANDATORY CLOSED-SOURCE NOTICE */}
          {/* ========================================================= */}
          <LiquidGlass
            variant="elevated"
            accent="amber"
            className="rounded-2xl p-5 sm:p-6 border border-amber-400/25"
            data-testid="closed-source-notice"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Lock className="w-5 h-5 text-amber-300" />
                </div>
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/25 text-[11px] font-mono uppercase tracking-wider text-amber-200">
                    <span>Not Open Source · Educational Reference</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {CLOSED_SOURCE_NOTICE.headline}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-4xl">
                    {CLOSED_SOURCE_NOTICE.body}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-xs font-mono text-amber-200/90 bg-black/40 border border-amber-400/20 rounded-xl px-4 py-3 md:max-w-[260px]">
                {CLOSED_SOURCE_NOTICE.licenseSummary}
              </div>
            </div>
          </LiquidGlass>

          {/* ========================================================= */}
          {/* DIAGRAM PREVIEW + QUICK ACTIONS */}
          {/* ========================================================= */}
          <LiquidGlass variant="panel" accent="neutral" className="rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  Architecture Diagram Preview
                </h2>
                <p className="text-xs sm:text-sm text-slate-400">
                  {ARCHITECTURE_LAYERS.length} architectural layers · {ARCHITECTURE_NODES.length} real modules ·{" "}
                  {ARCHITECTURE_EDGES.length} directional bridges
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/downloads/radio-architecture/syncink-radio-architecture.png"
                  download="syncink-radio-architecture.png"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-600/80 hover:bg-purple-500 border border-purple-300/30 text-xs font-bold text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Quick Download PNG</span>
                </a>
                <Link
                  href="/radio/architecture"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-slate-200 transition-colors"
                >
                  <Network className="w-3.5 h-3.5 text-sky-300" />
                  <span>Explore Interactive Nodes</span>
                </Link>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden bg-[#050609] border border-white/10">
              <Image
                src="/downloads/radio-architecture/syncink-radio-architecture.svg"
                alt="SyncInk Radio Production System Architecture Preview"
                width={1680}
                height={1260}
                unoptimized
                className="w-full h-auto block"
              />
            </div>
          </LiquidGlass>

          {/* ========================================================= */}
          {/* ALL DOWNLOAD FORMAT CARDS */}
          {/* ========================================================= */}
          <section className="space-y-4">
            <div className="px-1 space-y-1">
              <div className="text-xs font-mono uppercase tracking-wider text-purple-300">
                Choose Your Format
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                Verified Export Artifacts ({fileManifest.files.length} Files)
              </h2>
            </div>

            <div className="flex flex-wrap justify-center gap-5">
              {fileManifest.files.map((file) => {
                const isCopyable =
                  file.id === "mmd" || file.id === "md" || file.id === "json";
                const copyKey = `card-${file.id}`;
                const copied = copiedId === copyKey;

                return (
                  <LiquidGlass
                    key={file.id}
                    variant="surface"
                    accent="neutral"
                    className="rounded-2xl p-6 flex flex-col justify-between gap-5 w-full md:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)]"
                    data-testid={`download-card-${file.id}`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center">
                            {FORMAT_ICONS[file.id] ?? <FileCode2 className="w-5 h-5 text-slate-300" />}
                          </div>
                          <div>
                            <span className="font-mono text-xs font-bold text-white">
                              .{file.id.toUpperCase()}
                            </span>
                            <div className="font-mono text-[11px] text-slate-400">
                              {file.humanSize}
                            </div>
                          </div>
                        </div>

                        <span className="px-2.5 py-1 rounded-full bg-black/40 border border-white/10 font-mono text-[10px] font-semibold text-slate-300">
                          {file.format}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-white">{file.title}</h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          {file.subtitle}
                        </p>
                      </div>

                      <div className="rounded-lg bg-black/30 border border-white/5 px-3 py-2 text-[11px] text-slate-300">
                        <span className="text-slate-400 font-semibold">Best for: </span>
                        {file.recommendedFor}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <a
                        href={file.href}
                        download={file.filename}
                        className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-white/[0.09] hover:bg-purple-500/30 border border-white/15 hover:border-purple-400/50 text-xs font-bold text-white transition-all"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download {file.format}</span>
                      </a>

                      {isCopyable && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(copyKey, sourceTexts[file.id as PreviewTab])
                          }
                          className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-black/40 hover:bg-white/[0.08] border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
                          aria-label={`Copy ${file.format} source`}
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-300">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </LiquidGlass>
                );
              })}
            </div>
          </section>

          {/* ========================================================= */}
          {/* QUICK SOURCE INSPECTOR & COPY WORKBENCH */}
          {/* ========================================================= */}
          <LiquidGlass variant="panel" accent="neutral" className="rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-emerald-300">
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Direct Text Export Preview</span>
                </div>
                <h2 className="text-lg font-bold text-white">
                  Inspect &amp; Copy Mermaid, Markdown, or JSON
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "mmd", label: "Mermaid (.mmd)" },
                    { id: "md", label: "Markdown (.md)" },
                    { id: "json", label: "Topology (.json)" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewTab(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      previewTab === tab.id
                        ? "bg-purple-500/25 border-purple-400/50 text-white"
                        : "bg-black/30 border-white/10 text-slate-300 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => handleCopy(`tab-${previewTab}`, sourceTexts[previewTab])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-xs font-semibold text-emerald-200 transition-colors"
                >
                  {copiedId === `tab-${previewTab}` ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Full Source</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <pre className="max-h-96 overflow-auto rounded-xl bg-[#050609] border border-white/10 p-4 text-[11px] sm:text-xs font-mono text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
              {sourceTexts[previewTab]}
            </pre>
          </LiquidGlass>
        </main>

        <PublicFooter />
      </div>
    </MotionConfig>
  );
}
