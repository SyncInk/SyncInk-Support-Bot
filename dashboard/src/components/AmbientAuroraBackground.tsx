"use client";

import React from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/**
 * Ambient Aurora Background:
 * Renders slow-drifting blurred mesh blobs sampled directly from SyncInk's logo OKLCH hues
 * (`#643bea`, `#ab83f4`, `#422b7f`, `#dccaf9`) over the `#060812` base substrate,
 * paired with GPU scroll parallax, fine fractal grain (3.5%), and edge vignette.
 */
export function AmbientAuroraBackground() {
  const reducedMotion = useReducedMotion();
  const { scrollY } = useScroll();

  // Gentle vertical scroll parallax on GPU `transform` only
  const layerAY = useTransform(scrollY, [0, 2400], [0, -140]);
  const layerBY = useTransform(scrollY, [0, 2400], [0, 110]);
  const layerCY = useTransform(scrollY, [0, 2400], [0, -85]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#060812]"
    >
      {/* Top-left dominant violet aurora lobe (#643bea) */}
      <motion.div
        style={reducedMotion ? undefined : { y: layerAY }}
        className="absolute -top-[18%] -left-[12%] w-[64vw] max-w-[920px] aspect-square will-change-transform"
      >
        <div
          className={`w-full h-full rounded-full blur-[110px] opacity-[0.34] ${
            reducedMotion ? "" : "aurora-blob-a"
          }`}
          style={{
            background:
              "radial-gradient(circle at 42% 42%, rgba(100, 59, 234, 0.92) 0%, rgba(66, 43, 127, 0.52) 48%, transparent 74%)",
          }}
        />
      </motion.div>

      {/* Upper-right secondary lavender accent lobe (#ab83f4) */}
      <motion.div
        style={reducedMotion ? undefined : { y: layerBY }}
        className="absolute top-[4%] -right-[14%] w-[56vw] max-w-[820px] aspect-square will-change-transform"
      >
        <div
          className={`w-full h-full rounded-full blur-[120px] opacity-[0.26] ${
            reducedMotion ? "" : "aurora-blob-b"
          }`}
          style={{
            background:
              "radial-gradient(circle at 50% 45%, rgba(171, 131, 244, 0.85) 0%, rgba(100, 59, 234, 0.36) 52%, transparent 76%)",
          }}
        />
      </motion.div>

      {/* Mid-page luminous highlight bloom (#dccaf9 -> #422b7f) for glass refraction contrast */}
      <motion.div
        style={reducedMotion ? undefined : { y: layerCY }}
        className="absolute top-[42%] left-[22%] w-[52vw] max-w-[760px] aspect-[1.25/1] will-change-transform"
      >
        <div
          className={`w-full h-full rounded-full blur-[130px] opacity-[0.22] ${
            reducedMotion ? "" : "aurora-blob-c"
          }`}
          style={{
            background:
              "radial-gradient(circle at 50% 50%, rgba(220, 202, 249, 0.56) 0%, rgba(86, 40, 209, 0.38) 44%, transparent 76%)",
          }}
        />
      </motion.div>

      {/* Deep royal shadow glow anchored near lower fold (#160943 -> #643bea) */}
      <motion.div
        style={reducedMotion ? undefined : { y: layerAY }}
        className="absolute -bottom-[24%] left-[8%] w-[70vw] max-w-[980px] aspect-[1.4/1] will-change-transform"
      >
        <div
          className={`w-full h-full rounded-full blur-[125px] opacity-[0.28] ${
            reducedMotion ? "" : "aurora-blob-d"
          }`}
          style={{
            background:
              "radial-gradient(circle at 50% 50%, rgba(66, 43, 127, 0.85) 0%, rgba(22, 9, 67, 0.58) 54%, transparent 78%)",
          }}
        />
      </motion.div>

      {/* Fine optical film grain (3.5% opacity) eliminating dark gradient banding */}
      <div className="aurora-grain-overlay absolute inset-0" />

      {/* Subtle optical edge vignette preserving high WCAG contrast across chrome */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 84% 78% at 50% 42%, transparent 44%, rgba(6, 8, 18, 0.72) 100%)",
        }}
      />
    </div>
  );
}
