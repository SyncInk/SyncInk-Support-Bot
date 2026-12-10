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
} from "./radio-architecture";

export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Computes a clean cubic Bezier path connecting the closest anchors between two architecture nodes.
 */
export function computeEdgePath(from: RectBox, to: RectBox): {
  d: string;
  labelX: number;
  labelY: number;
} {
  const fx = from.x + from.w / 2;
  const fy = from.y + from.h / 2;
  const tx = to.x + to.w / 2;
  const ty = to.y + to.h / 2;

  const dy = ty - fy;
  const dx = tx - fx;

  let startX = fx;
  let startY = fy;
  let endX = tx;
  let endY = ty;
  let c1x = fx;
  let c1y = fy;
  let c2x = tx;
  let c2y = ty;

  if (Math.abs(dy) >= Math.abs(dx) * 0.45) {
    // Vertical flow
    const goingDown = dy >= 0;
    startY = goingDown ? from.y + from.h : from.y;
    endY = goingDown ? to.y : to.y + to.h;
    const midY = (startY + endY) / 2;
    const pull = Math.max(28, Math.abs(endY - startY) * 0.45);
    c1x = startX;
    c1y = goingDown ? startY + pull : startY - pull;
    c2x = endX;
    c2y = goingDown ? endY - pull : endY + pull;
    void midY;
  } else {
    // Horizontal flow
    const goingRight = dx >= 0;
    startX = goingRight ? from.x + from.w : from.x;
    endX = goingRight ? to.x : to.x + to.w;
    const pull = Math.max(24, Math.abs(endX - startX) * 0.45);
    c1x = goingRight ? startX + pull : startX - pull;
    c1y = startY;
    c2x = goingRight ? endX - pull : endX + pull;
    c2y = endY;
  }

  const labelX = 0.125 * startX + 0.375 * c1x + 0.375 * c2x + 0.125 * endX;
  const labelY = 0.125 * startY + 0.375 * c1y + 0.375 * c2y + 0.125 * endY;

  return {
    d: `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`,
    labelX,
    labelY,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars: number, maxLines = 2): string[] {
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

export function buildArchitectureSvg(): string {
  const { width, height } = ARCHITECTURE_VIEWBOX;
  const layerMap = new Map<string, ArchitectureLayer>(
    ARCHITECTURE_LAYERS.map((l) => [l.id, l])
  );
  const nodeMap = new Map<string, ArchitectureNode>(
    ARCHITECTURE_NODES.map((n) => [n.id, n])
  );

  const defs = `
  <defs>
    <pattern id="obsidianGrid" width="44" height="44" patternUnits="userSpaceOnUse">
      <path d="M 44 0 L 0 0 0 44" fill="none" stroke="#ffffff" stroke-opacity="0.035" stroke-width="1"/>
    </pattern>
    <radialGradient id="topGlow" cx="50%" cy="12%" r="65%">
      <stop offset="0%" stop-color="#7c3aed" stop-opacity="0.16"/>
      <stop offset="55%" stop-color="#38bdf8" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#050609" stop-opacity="0"/>
    </radialGradient>
    <marker id="arrowHead" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#94a3b8" fill-opacity="0.8"/>
    </marker>
    ${ARCHITECTURE_LAYERS.map(
      (l) => `
    <marker id="arrow-${l.id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${l.accentHex}" fill-opacity="0.9"/>
    </marker>`
    ).join("")}
  </defs>`;

  const layerSvg = ARCHITECTURE_LAYERS.map((layer) => {
    const { x, y, w, h } = layer.box;
    return `
  <g id="layer-${layer.id}">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${layer.bgHex}" stroke="${layer.borderHex}" stroke-width="1.25"/>
    <text x="${x + 22}" y="${y + 28}" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="14" font-weight="700" fill="${layer.accentHex}">${escapeXml(layer.title)}</text>
    <text x="${x + 22}" y="${y + 46}" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="11.5" fill="#94a3b8">${escapeXml(layer.subtitle)}</text>
    <rect x="${x + w - 122}" y="${y + 14}" width="102" height="22" rx="11" fill="#0b0e17" stroke="${layer.borderHex}" stroke-width="1"/>
    <text x="${x + w - 71}" y="${y + 29}" text-anchor="middle" font-family="JetBrains Mono, Consolas, monospace" font-size="10" font-weight="600" fill="${layer.accentHex}">${escapeXml(layer.pillText)}</text>
  </g>`;
  }).join("");

  const edgeSvg = ARCHITECTURE_EDGES.map((edge: ArchitectureEdge) => {
    const fromNode = nodeMap.get(edge.from);
    const toNode = nodeMap.get(edge.to);
    if (!fromNode || !toNode) return "";
    const layer = layerMap.get(fromNode.layer);
    const stroke = layer ? layer.accentHex : "#94a3b8";
    const { d } = computeEdgePath(fromNode.box, toNode.box);
    return `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="0.48" stroke-width="1.65" ${
      edge.dashed ? 'stroke-dasharray="5 4"' : ""
    } marker-end="url(#arrow-${fromNode.layer})"/>`;
  }).join("\n  ");

  const nodeSvg = ARCHITECTURE_NODES.map((node) => {
    const layer = layerMap.get(node.layer);
    const accent = layer?.accentHex ?? "#a78bfa";
    const { x, y, w, h } = node.box;
    const maxChars = Math.max(28, Math.floor((w - 28) / 6.3));
    const lines = wrapLines(node.summary, maxChars, 2);

    return `
  <g id="node-${node.id}">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#0b0e17" fill-opacity="0.96" stroke="rgba(255,255,255,0.14)" stroke-width="1.1"/>
    <rect x="${x}" y="${y + 12}" width="3.5" height="${h - 24}" rx="1.75" fill="${accent}"/>
    <text x="${x + 15}" y="${y + 22}" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="13.2" font-weight="700" fill="#f8fafc">${escapeXml(node.title)}</text>
    <text x="${x + 15}" y="${y + 38}" font-family="JetBrains Mono, Consolas, monospace" font-size="10.2" font-weight="500" fill="${accent}">${escapeXml(node.modulePath)}</text>
    ${lines
      .map(
        (line, idx) =>
          `<text x="${x + 15}" y="${y + 55 + idx * 14}" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="10.5" fill="#cbd5e1">${escapeXml(line)}</text>`
      )
      .join("")}
  </g>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  ${defs}
  <rect width="${width}" height="${height}" fill="#050609"/>
  <rect width="${width}" height="${height}" fill="url(#obsidianGrid)"/>
  <rect width="${width}" height="${height}" fill="url(#topGlow)"/>

  <!-- Header -->
  <g id="header">
    <rect x="40" y="24" width="1600" height="84" rx="18" fill="#0b0e17" fill-opacity="0.92" stroke="rgba(255,255,255,0.14)" stroke-width="1.2"/>
    <text x="66" y="57" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="22" font-weight="800" fill="#ffffff">SyncInk Radio — Verified Production System Architecture</text>
    <text x="66" y="82" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="13" fill="#94a3b8">Discord.py Voice Pipeline · Audia AI Discovery · Unified AsyncIO Dashboard (:8888) · Spotify PKCE · Dual Postgres/SQLite</text>
    <rect x="1286" y="42" width="330" height="46" rx="12" fill="rgba(245,158,11,0.10)" stroke="rgba(245,158,11,0.38)" stroke-width="1.1"/>
    <text x="1451" y="61" text-anchor="middle" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#fcd34d">CLOSED-SOURCE REFERENCE</text>
    <text x="1451" y="77" text-anchor="middle" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="10.5" fill="#fde68a">Shared to help Discord bot developers</text>
  </g>

  ${layerSvg}
  <g id="connections">
  ${edgeSvg}
  </g>
  ${nodeSvg}

  <!-- Bottom Notice -->
  <g id="footer-notice">
    <rect x="40" y="1174" width="1600" height="62" rx="14" fill="#0b0e17" fill-opacity="0.94" stroke="rgba(167,139,250,0.30)" stroke-width="1.1"/>
    <text x="64" y="1200" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="12" font-weight="700" fill="#e2e8f0">${escapeXml(CLOSED_SOURCE_NOTICE.headline)}</text>
    <text x="64" y="1220" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="11" fill="#94a3b8">SyncInk Radio is proprietary and not open source. This diagram documents structural module boundaries &amp; protocols for Discord developers.  •  syncink.site/radio/architecture</text>
  </g>
</svg>
`;
}

export function buildArchitectureMermaid(): string {
  const layerLines = ARCHITECTURE_LAYERS.map((layer) => {
    const nodes = ARCHITECTURE_NODES.filter((n) => n.layer === layer.id);
    const nodeLines = nodes
      .map(
        (n) =>
          `    ${n.id}["${n.title.replace(/"/g, "'")}\\n(${n.modulePath.replace(/"/g, "'")})"]`
      )
      .join("\n");
    return `  subgraph ${layer.id}["${layer.title.replace(/"/g, "'")}"]\n${nodeLines}\n  end`;
  }).join("\n\n");

  const edgeLines = ARCHITECTURE_EDGES.map((e) => {
    const arrow = e.dashed ? "-.->" : "-->";
    return `  ${e.from} ${arrow}|"${e.label.replace(/"/g, "'")}"| ${e.to}`;
  }).join("\n");

  return `%% SyncInk Radio — Verified System Architecture (Closed-Source Developer Reference)
%% Interactive Viewer: https://syncink.site/radio/architecture
%% Download Center:    https://syncink.site/radio/architecture/download

flowchart TB
${layerLines}

${edgeLines}
`;
}

export function buildArchitectureMarkdownGuide(): string {
  const layerSections = ARCHITECTURE_LAYERS.map((layer) => {
    const nodes = ARCHITECTURE_NODES.filter((n) => n.layer === layer.id);
    const items = nodes
      .map(
        (n) =>
          `### ${n.title} (\`${n.modulePath}\`)\n- **Role:** ${n.summary}\n- **Discord Dev Takeaway:** ${n.devTakeaway}\n`
      )
      .join("\n");
    return `## ${layer.title}\n${layer.subtitle}\n\n${items}`;
  }).join("\n---\n\n");

  const patterns = ENGINEERING_PATTERNS.map(
    (p) =>
      `### ${p.num}. ${p.title}\n- **Modules:** \`${p.moduleRef}\`\n- **Problem:** ${p.problem}\n- **How SyncInk Radio Solves It:** ${p.howItWorks}\n- **Developer Tip:** ${p.devTip}\n`
  ).join("\n");

  return `# SyncInk Radio — System Architecture & Developer Blueprint

> **Notice:** ${CLOSED_SOURCE_NOTICE.headline}  
> ${CLOSED_SOURCE_NOTICE.body}

- **Interactive Explorer:** https://syncink.site/radio/architecture  
- **Download Center:** https://syncink.site/radio/architecture/download  
- **Bot Console:** https://syncink.site/dashboard/radio  

---

## Core Architectural Flows

${FLOW_TRACES.map((f) => `- **${f.label}:** ${f.shortDesc}`).join("\n")}

---

## How It Really Works (Key Engineering Patterns)

${patterns}

---

## Complete Module Breakdown by Layer

${layerSections}
`;
}

export function buildArchitectureJsonSpec(): string {
  return JSON.stringify(
    {
      name: "SyncInk Radio System Architecture",
      openSource: false,
      notice: CLOSED_SOURCE_NOTICE,
      urls: {
        view: "https://syncink.site/radio/architecture",
        download: "https://syncink.site/radio/architecture/download",
        dashboard: "https://syncink.site/dashboard/radio",
      },
      flows: FLOW_TRACES,
      layers: ARCHITECTURE_LAYERS.map((l) => ({
        id: l.id,
        title: l.title,
        subtitle: l.subtitle,
        accentHex: l.accentHex,
      })),
      nodes: ARCHITECTURE_NODES.map((n) => ({
        id: n.id,
        layer: n.layer,
        title: n.title,
        modulePath: n.modulePath,
        summary: n.summary,
        devTakeaway: n.devTakeaway,
        tags: n.tags,
        flows: n.flows,
      })),
      edges: ARCHITECTURE_EDGES,
      engineeringPatterns: ENGINEERING_PATTERNS,
    },
    null,
    2
  );
}
