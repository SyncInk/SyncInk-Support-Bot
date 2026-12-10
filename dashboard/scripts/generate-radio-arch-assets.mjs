import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const scriptDir = import.meta.dirname;
const dashboardRoot = path.resolve(scriptDir, "..");
const libDir = path.join(dashboardRoot, "src", "lib");
const outDir = path.join(dashboardRoot, "public", "downloads", "radio-architecture");
const scratchDir =
  "C:/Users/DEEPTARAG/.gemini/antigravity/brain/88679a23-e37b-4831-9f7b-a4ff21cb3cd5/scratch";

/**
 * Transpiles and evaluates a local TypeScript module under `src/lib` in memory.
 */
function loadTsModule(tsFilePath, cache = new Map()) {
  const absPath = path.resolve(tsFilePath);
  if (cache.has(absPath)) return cache.get(absPath);

  const source = fs.readFileSync(absPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: absPath,
  });

  const mod = { exports: {} };
  cache.set(absPath, mod.exports);

  const localRequire = (specifier) => {
    if (specifier.startsWith(".")) {
      const candidate = path.resolve(path.dirname(absPath), `${specifier}.ts`);
      if (fs.existsSync(candidate)) {
        return loadTsModule(candidate, cache);
      }
    }
    return require(specifier);
  };

  const wrapper = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  wrapper(mod.exports, localRequire, mod, absPath, path.dirname(absPath));
  cache.set(absPath, mod.exports);
  return mod.exports;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function findChrome() {
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error("Neither Chrome nor Edge executable found for PNG rasterization.");
}

function readPngDimensions(pngPath) {
  const buf = fs.readFileSync(pngPath);
  // PNG IHDR chunk starts at byte 16 (width uint32 BE, height uint32 BE)
  if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") {
    throw new Error(`Invalid PNG generated at ${pngPath}`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function main() {
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(scratchDir, { recursive: true });

  const archData = loadTsModule(path.join(libDir, "radio-architecture.ts"));
  const exportLib = loadTsModule(path.join(libDir, "radio-architecture-export.ts"));

  const svgContent = exportLib.buildArchitectureSvg();
  const mmdContent = exportLib.buildArchitectureMermaid();
  const mdContent = exportLib.buildArchitectureMarkdownGuide();
  const jsonContent = exportLib.buildArchitectureJsonSpec();

  const svgPath = path.join(outDir, "syncink-radio-architecture.svg");
  const mmdPath = path.join(outDir, "syncink-radio-architecture.mmd");
  const mdPath = path.join(outDir, "syncink-radio-architecture.md");
  const jsonPath = path.join(outDir, "syncink-radio-architecture.json");
  const pngPath = path.join(outDir, "syncink-radio-architecture.png");

  fs.writeFileSync(svgPath, svgContent, "utf8");
  fs.writeFileSync(mmdPath, mmdContent, "utf8");
  fs.writeFileSync(mdPath, mdContent, "utf8");
  fs.writeFileSync(jsonPath, jsonContent, "utf8");

  const { width, height } = archData.ARCHITECTURE_VIEWBOX;
  const htmlWrapperPath = path.join(scratchDir, "render-radio-arch.html");
  const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${width}px;
      height: ${height}px;
      background: #050609;
      overflow: hidden;
    }
    svg {
      display: block;
      width: ${width}px;
      height: ${height}px;
    }
  </style>
</head>
<body>${svgContent}</body>
</html>`;
  fs.writeFileSync(htmlWrapperPath, htmlDoc, "utf8");

  const browserExe = findChrome();
  const userDataDir = path.join(scratchDir, "chrome-raster-profile");
  fs.mkdirSync(userDataDir, { recursive: true });

  execFileSync(
    browserExe,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-sandbox",
      `--user-data-dir=${userDataDir}`,
      "--force-device-scale-factor=2",
      `--window-size=${width},${height}`,
      `--screenshot=${pngPath}`,
      pathToFileURL(htmlWrapperPath).href,
    ],
    { stdio: "inherit" }
  );

  const pngDims = readPngDimensions(pngPath);

  const files = [
    {
      id: "png",
      format: "PNG",
      title: "Ultra-HD Architecture Image",
      subtitle: `${pngDims.width} x ${pngDims.height} px lossless raster diagram`,
      filename: "syncink-radio-architecture.png",
      href: "/downloads/radio-architecture/syncink-radio-architecture.png",
      bytes: fs.statSync(pngPath).size,
      humanSize: formatBytes(fs.statSync(pngPath).size),
      recommendedFor: "Slides, Discord dev docs, offline study, high-DPI zoom",
    },
    {
      id: "svg",
      format: "SVG",
      title: "Infinite-Zoom Vector Blueprint",
      subtitle: `${width} x ${height} scalable vector paths & typography`,
      filename: "syncink-radio-architecture.svg",
      href: "/downloads/radio-architecture/syncink-radio-architecture.svg",
      bytes: fs.statSync(svgPath).size,
      humanSize: formatBytes(fs.statSync(svgPath).size),
      recommendedFor: "Figma imports, print posters, crisp vector inspection",
    },
    {
      id: "mmd",
      format: "MMD",
      title: "Mermaid Flow Diagram Source",
      subtitle: "Editable subgraph & signal-edge topology script",
      filename: "syncink-radio-architecture.mmd",
      href: "/downloads/radio-architecture/syncink-radio-architecture.mmd",
      bytes: fs.statSync(mmdPath).size,
      humanSize: formatBytes(fs.statSync(mmdPath).size),
      recommendedFor: "Customizing diagrams in Mermaid Live or Notion",
    },
    {
      id: "md",
      format: "MD",
      title: "Developer Architecture Guide",
      subtitle: "Complete module roles, takeaways & engineering patterns",
      filename: "syncink-radio-architecture.md",
      href: "/downloads/radio-architecture/syncink-radio-architecture.md",
      bytes: fs.statSync(mdPath).size,
      humanSize: formatBytes(fs.statSync(mdPath).size),
      recommendedFor: "Offline handbook for Discord.py & WebSocket architecture",
    },
    {
      id: "json",
      format: "JSON",
      title: "Structured Topology Spec",
      subtitle: "Machine-readable layers, 21 nodes, 28 edges & flows",
      filename: "syncink-radio-architecture.json",
      href: "/downloads/radio-architecture/syncink-radio-architecture.json",
      bytes: fs.statSync(jsonPath).size,
      humanSize: formatBytes(fs.statSync(jsonPath).size),
      recommendedFor: "Tooling, graph visualization, or automated documentation",
    },
  ];

  const manifestPath = path.join(libDir, "radio-architecture-files.json");
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        pngDimensions: pngDims,
        viewBox: archData.ARCHITECTURE_VIEWBOX,
        files,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  console.log("Generated SyncInk Radio architecture assets:");
  for (const f of files) {
    console.log(` - ${f.filename} (${f.humanSize})`);
  }
  console.log(`PNG pixel dimensions: ${pngDims.width}x${pngDims.height}`);
}

main();
