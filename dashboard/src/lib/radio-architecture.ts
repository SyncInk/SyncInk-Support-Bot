export type ArchitectureLayerId =
  | "edge"
  | "core"
  | "playback"
  | "web"
  | "spotify"
  | "persistence";

export type FlowTraceId =
  | "all"
  | "voice"
  | "dashboard"
  | "audia"
  | "spotify"
  | "database";

export interface ArchitectureLayer {
  id: ArchitectureLayerId;
  title: string;
  subtitle: string;
  accentHex: string;
  borderHex: string;
  bgHex: string;
  pillText: string;
  box: { x: number; y: number; w: number; h: number };
}

export interface ArchitectureNode {
  id: string;
  layer: ArchitectureLayerId;
  title: string;
  modulePath: string;
  summary: string;
  devTakeaway: string;
  tags: string[];
  flows: FlowTraceId[];
  box: { x: number; y: number; w: number; h: number };
}

export interface ArchitectureEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  flows: FlowTraceId[];
  dashed?: boolean;
}

export interface FlowTraceMeta {
  id: FlowTraceId;
  label: string;
  shortDesc: string;
}

export interface ArchitecturePatternCard {
  id: string;
  num: string;
  title: string;
  moduleRef: string;
  problem: string;
  howItWorks: string;
  devTip: string;
}

export const CLOSED_SOURCE_NOTICE = {
  badge: "Closed-Source Architecture Reference",
  headline: "Not Open Source — Built to Help Discord Developers",
  body: "SyncInk Radio's private source code, credentials, and deployment configuration are not open source. However, this verified architectural diagram and engineering breakdown are published openly so Discord bot developers can study how real-world audio streaming, Audia AI autoplay, dual PostgreSQL/SQLite persistence, Spotify PKCE, and edge-tunneled dashboards fit together cleanly.",
  licenseSummary:
    "Architecture diagrams & documentation are shared for educational reference. Proprietary bot source code remains closed-source.",
};

export const ARCHITECTURE_VIEWBOX = { width: 1680, height: 1260 };

export const FLOW_TRACES: FlowTraceMeta[] = [
  {
    id: "all",
    label: "Full System",
    shortDesc: "All 6 layers, runtime bridges, APIs, and persistence stores",
  },
  {
    id: "voice",
    label: "Voice & /play Pipeline",
    shortDesc: "Slash/prefix command → stream resolution → FFmpeg/Opus/DAVE voice output",
  },
  {
    id: "dashboard",
    label: "1Hz Dashboard & WS",
    shortDesc: "Browser → Cloudflare Worker → Tunnel :8888 → Unified Web Server & WebSockets",
  },
  {
    id: "audia",
    label: "Audia AI AutoPlay",
    shortDesc: "Listening memory → Gemini/OpenAI/Heuristic clusters → Language & Genre lock",
  },
  {
    id: "spotify",
    label: "Spotify PKCE → Play",
    shortDesc: "OAuth2 PKCE + encrypted vault → metadata normalization → playable track queue",
  },
  {
    id: "database",
    label: "Dual Postgres / SQLite",
    shortDesc: "Single query syntax ($1, $2) running seamlessly on PostgreSQL or Termux SQLite",
  },
];

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    id: "edge",
    title: "01 · Edge Ingress, Tunnel & Keepalive",
    subtitle: "Cloudflare edge sub-path proxy → Termux/Linux localhost:8888",
    accentHex: "#38bdf8",
    borderHex: "rgba(56, 189, 248, 0.34)",
    bgHex: "rgba(14, 165, 233, 0.06)",
    pillText: "Edge Network",
    box: { x: 40, y: 126, w: 1600, h: 152 },
  },
  {
    id: "core",
    title: "02 · Discord Bot Core & Voice Transport",
    subtitle: "discord.py >= 2.7.0 Gateway, slash/prefix cogs & DAVE E2EE voice",
    accentHex: "#60a5fa",
    borderHex: "rgba(96, 165, 250, 0.34)",
    bgHex: "rgba(59, 130, 246, 0.06)",
    pillText: "Discord Gateway",
    box: { x: 40, y: 306, w: 1600, h: 170 },
  },
  {
    id: "playback",
    title: "03 · Audio Playback, Metadata & Audia AI Discovery",
    subtitle: "Per-guild queues, 50+ global radio feeds, smart cleaners & 3-tier AI recommendations",
    accentHex: "#f59e0b",
    borderHex: "rgba(245, 158, 11, 0.36)",
    bgHex: "rgba(245, 158, 11, 0.06)",
    pillText: "Audio & AI",
    box: { x: 40, y: 504, w: 1600, h: 172 },
  },
  {
    id: "web",
    title: "04 · Unified Web Dashboard & 1Hz WebSockets (:8888)",
    subtitle: "Single aiohttp.web app mounted at both / and /dashboard/radio/*",
    accentHex: "#fb7185",
    borderHex: "rgba(251, 113, 133, 0.34)",
    bgHex: "rgba(244, 63, 94, 0.06)",
    pillText: "aiohttp :8888",
    box: { x: 40, y: 704, w: 960, h: 256 },
  },
  {
    id: "spotify",
    title: "05 · Spotify PKCE & Resolver Pipeline",
    subtitle: "User OAuth PKCE vault, Client Credentials & embed fallback",
    accentHex: "#34d399",
    borderHex: "rgba(52, 211, 153, 0.34)",
    bgHex: "rgba(16, 185, 129, 0.06)",
    pillText: "Spotify Bridge",
    box: { x: 1024, y: 704, w: 616, h: 256 },
  },
  {
    id: "persistence",
    title: "06 · Dual Persistence, Migrations & Platform Core",
    subtitle: "Seamless PostgreSQL (asyncpg) / SQLite store, REST app emojis, i18n & background tasks",
    accentHex: "#a78bfa",
    borderHex: "rgba(167, 139, 250, 0.36)",
    bgHex: "rgba(139, 92, 246, 0.07)",
    pillText: "Storage & Core",
    box: { x: 40, y: 988, w: 1600, h: 168 },
  },
];

export const ARCHITECTURE_NODES: ArchitectureNode[] = [
  // Layer 1: Edge
  {
    id: "actors",
    layer: "edge",
    title: "Listeners & Web Users",
    modulePath: "Discord Voice + Browser",
    summary:
      "Server members invoking slash/prefix commands in Discord or opening https://syncink.site/dashboard/radio.",
    devTakeaway:
      "Treat Discord interactions and web dashboard mutations as two equal clients driving one shared GuildMusicQueue state.",
    tags: ["Slash Commands", "Web Browser"],
    flows: ["voice", "dashboard", "audia", "spotify"],
    box: { x: 64, y: 178, w: 340, h: 82 },
  },
  {
    id: "cf_worker",
    layer: "edge",
    title: "Cloudflare Edge Router",
    modulePath: "radio-router Worker",
    summary:
      "Intercepts syncink.site/dashboard/radio* at Cloudflare's edge before Vercel sees it and forwards cleanly to radio.syncink.site.",
    devTakeaway:
      "Use an Edge Worker route to stitch a self-hosted bot dashboard seamlessly onto your main Next.js custom domain.",
    tags: ["Workers Route", "Zero Vercel Timeout"],
    flows: ["dashboard", "spotify"],
    box: { x: 444, y: 178, w: 360, h: 82 },
  },
  {
    id: "cf_tunnel",
    layer: "edge",
    title: "Cloudflare Tunnel Daemon",
    modulePath: "cloudflared → localhost:8888",
    summary:
      "Maintains an encrypted outbound QUIC/HTTP2 tunnel from the host device to Cloudflare with WebSocket + TLS termination included.",
    devTakeaway:
      "No router port-forwarding or public VPS IP is required; remote-managed tunnel ingress handles HTTP and WS upgrades.",
    tags: ["TLS + WS", "Zero Open Ports"],
    flows: ["dashboard", "spotify"],
    box: { x: 844, y: 178, w: 360, h: 82 },
  },
  {
    id: "host_runner",
    layer: "edge",
    title: "Keepalive Host Runner",
    modulePath: "start.sh (Termux / Linux)",
    summary:
      "Acquires termux-wake-lock, checks Git updates, ensures FFmpeg/Opus/PyNaCl deps, and auto-restarts main.py on exit.",
    devTakeaway:
      "Always pair Android/Linux bot processes with wake-lock + an exponential/timed restart loop around the Python entrypoint.",
    tags: ["Wake-Lock", "Auto-Restart"],
    flows: ["voice", "dashboard"],
    box: { x: 1244, y: 178, w: 372, h: 82 },
  },

  // Layer 2: Discord Bot Core
  {
    id: "bot_entry",
    layer: "core",
    title: "Bot Entrypoint & Loop",
    modulePath: "main.py (SyncInkRadioBot)",
    summary:
      "Initializes DAVE + Opus protocols, connects the DB adapter, boots the embedded aiohttp server on :8888, loads cogs, and syncs slash trees.",
    devTakeaway:
      "Starting aiohttp inside setup_hook() lets the Discord Gateway and HTTP/WebSocket dashboard share one asyncio event loop safely.",
    tags: ["setup_hook()", "Single Loop"],
    flows: ["voice", "dashboard", "database", "audia"],
    box: { x: 64, y: 364, w: 286, h: 92 },
  },
  {
    id: "music_cog",
    layer: "core",
    title: "Music, Radio & Audia Cog",
    modulePath: "cogs/music.py",
    summary:
      "Hybrid slash/prefix commands (/play, /radio, /audia, /dj, /queue, /lyrics) and interactive Components V2 player buttons.",
    devTakeaway:
      "Use Discord Components V2 + persistent View handlers backed by central service methods so web controls and button clicks stay identical.",
    tags: ["/play /radio", "/audia /dj"],
    flows: ["voice", "audia", "spotify"],
    box: { x: 378, y: 364, w: 294, h: 92 },
  },
  {
    id: "spotify_cog",
    layer: "core",
    title: "Spotify Slash Cog",
    modulePath: "cogs/spotify.py",
    summary:
      "Handles /spotify link status, saved playlist imports, liked tracks, and personalized OAuth account sessions directly inside Discord.",
    devTakeaway:
      "Keep OAuth state ephemeral with 15-minute TTL and store encrypted user refresh tokens per Discord user ID.",
    tags: ["OAuth Status", "Saved Playlists"],
    flows: ["spotify", "database"],
    box: { x: 700, y: 364, w: 286, h: 92 },
  },
  {
    id: "support_cogs",
    layer: "core",
    title: "Help & Self-Healing Updater",
    modulePath: "cogs/help.py + updater.py",
    summary:
      "Dynamic interactive command manual and admin-only dependency/runtime updater (?fixmusic) for Termux & Linux nodes.",
    devTakeaway:
      "Include an owner diagnostics/repair command to verify FFmpeg, Opus, and extractor packages without SSHing into mobile hosts.",
    tags: ["Command Center", "Diagnostics"],
    flows: ["voice"],
    box: { x: 1014, y: 364, w: 286, h: 92 },
  },
  {
    id: "voice_proto",
    layer: "core",
    title: "Voice & DAVE E2EE Engine",
    modulePath: "davey_shim.py + libopus + FFmpeg",
    summary:
      "Loads native libopus C library, PyNaCl, Discord DAVE E2EE (davey), and cross-platform FFmpeg 48kHz Opus streaming.",
    devTakeaway:
      "Discord now requires DAVE end-to-end voice encryption support; explicitly verify opus + davey loading at boot before connecting voice.",
    tags: ["48kHz Opus", "DAVE E2EE"],
    flows: ["voice"],
    box: { x: 1328, y: 364, w: 288, h: 92 },
  },

  // Layer 3: Playback & Discovery
  {
    id: "music_service",
    layer: "playback",
    title: "Audio & Queue Orchestrator",
    modulePath: "services/music_service.py",
    summary:
      "Manages per-guild GuildMusicQueue, yt-dlp audio extraction, loop/shuffle modes, background prefetching, volume scaling & listening history.",
    devTakeaway:
      "Prefetch the next audio stream URL shortly before the current song ends so queue transitions stay gapless.",
    tags: ["Per-Guild Queue", "yt-dlp"],
    flows: ["voice", "dashboard", "audia", "spotify", "database"],
    box: { x: 64, y: 564, w: 294, h: 92 },
  },
  {
    id: "radio_service",
    layer: "playback",
    title: "Global Radio Station Engine",
    modulePath: "services/radio_service.py",
    summary:
      "Queries resilient radio-browser.info mirrors and serves curated 50+ station catalogs filterable by country codes and flags.",
    devTakeaway:
      "Always wrap third-party radio directories with mirror fallback arrays and FFmpeg reconnect flags for live streams.",
    tags: ["RadioBrowser", "50+ Feeds"],
    flows: ["voice", "dashboard"],
    box: { x: 386, y: 564, w: 286, h: 92 },
  },
  {
    id: "autoplay_service",
    layer: "playback",
    title: "Audia AI Taste-Vector Engine",
    modulePath: "services/autoplay_service.py",
    summary:
      "Learns from full listens, early skips & deletions. Recommends via Tier 1 Gemini, Tier 2 OpenAI/OpenRouter, or Tier 3 local affinity clusters.",
    devTakeaway:
      "Never depend 100% on an external LLM—enforce language/genre filters + a local 250-track heuristic fallback for zero-downtime AutoPlay.",
    tags: ["3-Tier AI", "Language Lock"],
    flows: ["audia", "voice", "database"],
    box: { x: 700, y: 564, w: 306, h: 92 },
  },
  {
    id: "track_cleaner",
    layer: "playback",
    title: "Smart Metadata Cleaner",
    modulePath: "services/track_cleaner.py",
    summary:
      "Strips YouTube uploaders, actor tags, movie suffixes, pipe segments, and noise brackets into accurate Song Title + Primary Artist.",
    devTakeaway:
      "Cleaning messy YouTube titles before hitting Lyrics/Artwork APIs raises match accuracy dramatically for Bollywood & regional tracks.",
    tags: ["Regex NLP", "Title/Artist"],
    flows: ["audia", "voice", "dashboard"],
    box: { x: 1034, y: 564, w: 274, h: 92 },
  },
  {
    id: "enrichment_services",
    layer: "playback",
    title: "Lyrics, Artwork & TTL Cache",
    modulePath: "lyrics + artwork + cache_service.py",
    summary:
      "Fetches synced LRC lyrics, upgrades rectangular video thumbs to square album covers, extracts UI color palettes via Pillow, and caches results.",
    devTakeaway:
      "Upgrade 16:9 YouTube thumbnails asynchronously so the voice player renders immediately without stalling playback.",
    tags: ["Synced LRC", "Color Palette"],
    flows: ["voice", "dashboard"],
    box: { x: 1336, y: 564, w: 280, h: 92 },
  },

  // Layer 4 Left: Web Dashboard
  {
    id: "web_server",
    layer: "web",
    title: "Unified AsyncIO Web Server",
    modulePath: "services/web/server.py",
    summary:
      "Registers every HTTP, WS, and static route at both root (/) and /dashboard/radio/... via _route() with JSON error middleware.",
    devTakeaway:
      "Mounting routes under both root and reverse-proxy subpaths prevents 404 mismatches across direct URLs and Edge Workers.",
    tags: ["Dual Path Mount", "JSON Middleware"],
    flows: ["dashboard", "spotify"],
    box: { x: 64, y: 766, w: 286, h: 80 },
  },
  {
    id: "web_frontend",
    layer: "web",
    title: "Web Player Frontend SPA",
    modulePath: "static/index.html + app.js",
    summary:
      "Cyber Violet live control surface with guild switcher, animated cover art, lyrics drawer, Audia AI settings, playlists, and radio finder.",
    devTakeaway:
      "Derive frontend API/WS base paths dynamically from window.location.pathname so sub-path deployments need zero build-time edits.",
    tags: ["Tailwind + Lucide", "Dynamic Base"],
    flows: ["dashboard"],
    box: { x: 374, y: 766, w: 294, h: 80 },
  },
  {
    id: "web_auth",
    layer: "web",
    title: "Discord OAuth2 & RBAC Auth",
    modulePath: "services/web/auth.py",
    summary:
      "Handles Discord OAuth2 code exchange, persistent user sessions, and server DJ/admin permission validation.",
    devTakeaway:
      "Always compute OAuth redirect_uri from request host/subpath rules in production so Cloudflare Workers don't break callbacks.",
    tags: ["Discord v10", "Guild RBAC"],
    flows: ["dashboard", "database"],
    box: { x: 692, y: 766, w: 284, h: 80 },
  },
  {
    id: "web_api",
    layer: "web",
    title: "REST API Controller",
    modulePath: "services/web/api.py",
    summary:
      "Exposes endpoints for play/pause/skip/volume/loop, queue edits, favorites, playlists, listening history, and analytics charts.",
    devTakeaway:
      "Keep REST mutations lightweight by mutating the in-memory GuildMusicQueue and emitting an immediate WS snapshot.",
    tags: ["Controls & Library", "Analytics"],
    flows: ["dashboard", "audia", "database"],
    box: { x: 64, y: 864, w: 444, h: 78 },
  },
  {
    id: "web_ws",
    layer: "web",
    title: "1Hz WebSocket Sync Manager",
    modulePath: "services/web/websocket.py",
    summary:
      "Broadcasts frame-accurate 1-second playback_tick events per subscribed guild whenever clients are connected.",
    devTakeaway:
      "Pause the 1Hz ticker automatically when _active_sockets is empty so idle servers burn zero background CPU.",
    tags: ["1Hz Tick", "Zero Idle CPU"],
    flows: ["dashboard", "voice"],
    box: { x: 532, y: 864, w: 444, h: 78 },
  },

  // Layer 4 Right: Spotify PKCE
  {
    id: "spotify_auth",
    layer: "spotify",
    title: "Spotify PKCE & Token Vault",
    modulePath: "spotify/auth.py + crypto.py",
    summary:
      "Runs User OAuth 2.0 + PKCE under /dashboard/radio/callback with CSRF validation and encrypted DB token storage.",
    devTakeaway:
      "Encrypt third-party OAuth refresh tokens at rest before writing them to PostgreSQL or SQLite.",
    tags: ["OAuth2 PKCE", "Encrypted Vault"],
    flows: ["spotify", "dashboard", "database"],
    box: { x: 1048, y: 766, w: 266, h: 80 },
  },
  {
    id: "spotify_client",
    layer: "spotify",
    title: "Spotify Web API Client",
    modulePath: "services/spotify/client.py",
    summary:
      "App Client Credentials flow with async token lock, pre-expiry refresh, and jittered 429 rate-limit backoff.",
    devTakeaway:
      "Guard token refreshes behind an asyncio.Lock() so concurrent track requests don't stampede Spotify's token endpoint.",
    tags: ["Async Lock", "429 Backoff"],
    flows: ["spotify"],
    box: { x: 1336, y: 766, w: 280, h: 80 },
  },
  {
    id: "spotify_resolver",
    layer: "spotify",
    title: "Spotify Metadata & Embed Resolver",
    modulePath: "services/spotify/resolver.py",
    summary:
      "Parses track/album/playlist/artist URLs & URIs into NormalizedTrack models with zero-key embed fallback, then maps to playable audio.",
    devTakeaway:
      "Never stream Spotify DRM directly—extract official track + artist metadata and resolve playable audio via MusicService.",
    tags: ["URL/URI Parser", "Embed Fallback"],
    flows: ["spotify", "voice"],
    box: { x: 1048, y: 864, w: 568, h: 78 },
  },

  // Layer 5: Persistence & Platform Core
  {
    id: "db_adapter",
    layer: "persistence",
    title: "Dual PostgreSQL / SQLite Adapter & Migrations",
    modulePath: "database.py + migrations/001..006",
    summary:
      "Connects asyncpg pool when DATABASE_URL is set, otherwise initializes SQLite automatically and rewrites $1,$2 placeholders → ?1,?2.",
    devTakeaway:
      "Converting PostgreSQL $N placeholders to SQLite numbered ?N (instead of bare ?) supports reused params like ($1 = 0 OR id = $1).",
    tags: ["asyncpg / SQLite3", "$N → ?N Adapter", "6 Migrations"],
    flows: ["database", "dashboard", "audia", "spotify"],
    box: { x: 64, y: 1048, w: 760, h: 88 },
  },
  {
    id: "platform_utils",
    layer: "persistence",
    title: "Settings Cache, App Emojis, i18n & Background Tasks",
    modulePath: "settings_service.py + utils/emoji_manager.py + i18n.py + tasks.py",
    summary:
      "30s TTL cached guild preferences, Discord API v10 Application Emoji auto-uploader, JSON localization, and safe background task registry.",
    devTakeaway:
      "Syncing custom PNG/GIF icons as Application Emojis at startup guarantees crisp custom buttons in any server without Nitro.",
    tags: ["Guild Cache", "App Emojis", "en_US i18n"],
    flows: ["voice", "dashboard", "database"],
    box: { x: 856, y: 1048, w: 760, h: 88 },
  },
];

export const ARCHITECTURE_EDGES: ArchitectureEdge[] = [
  // Edge -> Core & Web
  {
    id: "e-actors-music",
    from: "actors",
    to: "music_cog",
    label: "Slash / Prefix Commands",
    flows: ["voice", "audia"],
  },
  {
    id: "e-actors-worker",
    from: "actors",
    to: "cf_worker",
    label: "HTTPS / WS Dashboard",
    flows: ["dashboard", "spotify"],
  },
  {
    id: "e-worker-tunnel",
    from: "cf_worker",
    to: "cf_tunnel",
    label: "radio.syncink.site Proxy",
    flows: ["dashboard", "spotify"],
  },
  {
    id: "e-tunnel-web",
    from: "cf_tunnel",
    to: "web_server",
    label: "http://localhost:8888",
    flows: ["dashboard", "spotify"],
  },
  {
    id: "e-runner-entry",
    from: "host_runner",
    to: "bot_entry",
    label: "Keepalive Boot",
    flows: ["voice", "dashboard"],
    dashed: true,
  },

  // Core internal & Playback
  {
    id: "e-entry-web",
    from: "bot_entry",
    to: "web_server",
    label: "setup_hook() → :8888",
    flows: ["dashboard", "voice"],
  },
  {
    id: "e-entry-db",
    from: "bot_entry",
    to: "db_adapter",
    label: "db.connect() + Migrations",
    flows: ["database"],
  },
  {
    id: "e-entry-utils",
    from: "bot_entry",
    to: "platform_utils",
    label: "App Emojis & Locales",
    flows: ["voice"],
  },
  {
    id: "e-mcog-msvc",
    from: "music_cog",
    to: "music_service",
    label: "Queue & Playback Control",
    flows: ["voice", "audia"],
  },
  {
    id: "e-mcog-rsvc",
    from: "music_cog",
    to: "radio_service",
    label: "Live Station Search",
    flows: ["voice"],
  },
  {
    id: "e-mcog-auto",
    from: "music_cog",
    to: "autoplay_service",
    label: "Taste & Audia Settings",
    flows: ["audia"],
  },
  {
    id: "e-msvc-voice",
    from: "music_service",
    to: "voice_proto",
    label: "48kHz PCM → Opus / DAVE",
    flows: ["voice"],
  },
  {
    id: "e-msvc-clean",
    from: "music_service",
    to: "track_cleaner",
    label: "Normalize Metadata",
    flows: ["voice", "audia"],
  },
  {
    id: "e-msvc-enrich",
    from: "music_service",
    to: "enrichment_services",
    label: "Cover Art + LRC Lyrics",
    flows: ["voice", "dashboard"],
  },
  {
    id: "e-msvc-auto",
    from: "music_service",
    to: "autoplay_service",
    label: "Queue Idle → Prefetch Next",
    flows: ["audia", "voice"],
  },
  {
    id: "e-scog-spres",
    from: "spotify_cog",
    to: "spotify_resolver",
    label: "Parse Track / Playlist URL",
    flows: ["spotify"],
  },
  {
    id: "e-scog-spauth",
    from: "spotify_cog",
    to: "spotify_auth",
    label: "Link / Refresh User OAuth",
    flows: ["spotify"],
  },
  {
    id: "e-spres-spcli",
    from: "spotify_resolver",
    to: "spotify_client",
    label: "API / Embed Metadata",
    flows: ["spotify"],
  },
  {
    id: "e-spres-msvc",
    from: "spotify_resolver",
    to: "music_service",
    label: "NormalizedTrack → Audio",
    flows: ["spotify", "voice"],
  },

  // Web & Persistence links
  {
    id: "e-websrv-fe",
    from: "web_server",
    to: "web_frontend",
    label: "Serve Static UI",
    flows: ["dashboard"],
  },
  {
    id: "e-websrv-api",
    from: "web_server",
    to: "web_api",
    label: "REST /api/* & Subpath",
    flows: ["dashboard"],
  },
  {
    id: "e-websrv-ws",
    from: "web_server",
    to: "web_ws",
    label: "Upgrade /ws",
    flows: ["dashboard"],
  },
  {
    id: "e-websrv-auth",
    from: "web_server",
    to: "web_auth",
    label: "Discord OAuth2",
    flows: ["dashboard"],
  },
  {
    id: "e-websrv-spauth",
    from: "web_server",
    to: "spotify_auth",
    label: "/callback PKCE",
    flows: ["spotify"],
  },
  {
    id: "e-ws-msvc",
    from: "web_ws",
    to: "music_service",
    label: "1Hz Playback Snapshot",
    flows: ["dashboard", "voice"],
  },
  {
    id: "e-api-msvc",
    from: "web_api",
    to: "music_service",
    label: "Web Controls & Queue",
    flows: ["dashboard"],
  },
  {
    id: "e-api-db",
    from: "web_api",
    to: "db_adapter",
    label: "History, Favorites & Stats",
    flows: ["database", "dashboard"],
  },
  {
    id: "e-auto-db",
    from: "autoplay_service",
    to: "db_adapter",
    label: "User Taste Vectors",
    flows: ["audia", "database"],
  },
  {
    id: "e-spauth-db",
    from: "spotify_auth",
    to: "db_adapter",
    label: "Encrypted OAuth Tokens",
    flows: ["spotify", "database"],
  },
  {
    id: "e-utils-db",
    from: "platform_utils",
    to: "db_adapter",
    label: "Guild Settings CRUD",
    flows: ["database"],
  },
];

export const ENGINEERING_PATTERNS: ArchitecturePatternCard[] = [
  {
    id: "single-loop",
    num: "01",
    title: "Discord Gateway + Unified Web Server on One AsyncIO Loop",
    moduleRef: "main.py → services/web/server.py",
    problem:
      "Running a bot dashboard in a separate server process forces slow HTTP polling or complex IPC queues just to read live guild voice state.",
    howItWorks:
      "SyncInk Radio boots aiohttp.web directly inside Discord's setup_hook() on port 8888. Both REST routes (/api/*) and the 1Hz WebSocket loop read and mutate GuildMusicQueue in memory with sub-millisecond overhead.",
    devTip:
      "Always mount your web runner asynchronously inside setup_hook() and attach a JSON error middleware so unhandled Python tracebacks never leak HTML to SPA clients.",
  },
  {
    id: "dual-db",
    num: "02",
    title: "Dual PostgreSQL & Termux SQLite Adapter ($N → ?N)",
    moduleRef: "database.py → migrations/001..006",
    problem:
      "Developers want PostgreSQL (asyncpg) in cloud hosting but zero-setup SQLite when running locally or on Termux — yet converting Postgres $1, $2 placeholders into bare ? breaks SQL queries that reuse $1 twice.",
    howItWorks:
      "When DATABASE_URL is absent, database.py initializes SQLite in ./data/syncink_radio.db and converts Postgres $N placeholders into SQLite numbered parameters (?N) via regex, keeping identical SQL across Postgres and SQLite.",
    devTip:
      "Use numbered ?1, ?2 placeholders in Python sqlite3 instead of bare ? so queries like WHERE (?1 = 0 OR discord_user_id = ?1) execute identically on both engines.",
  },
  {
    id: "edge-subpath",
    num: "03",
    title: "Sub-Path Reverse Proxy & Edge Tunneling",
    moduleRef: "cf_worker + cloudflared + services/web/server.py",
    problem:
      "Hosting the main marketing website on Vercel while hosting a stateful music bot via Cloudflare Tunnel causes 404s or OAuth redirect mismatches if routes expect root /.",
    howItWorks:
      "A Cloudflare Worker intercepts syncink.site/dashboard/radio* and forwards to radio.syncink.site via cloudflared. Meanwhile UnifiedWebServer._route() mounts every endpoint at both / and /dashboard/radio/* simultaneously.",
    devTip:
      "Match OAuth redirect_uri dynamically to the reverse-proxied public path (/dashboard/radio/api/auth/discord/callback) so users stay on your branded apex domain.",
  },
  {
    id: "audia-tiers",
    num: "04",
    title: "3-Tier Audia AI Discovery with Strict Language & Genre Locks",
    moduleRef: "services/autoplay_service.py + services/track_cleaner.py",
    problem:
      "Naive AI song recommenders drift across languages (e.g. English indie drifting into Bollywood or vice versa) or stall completely if an LLM API rate-limits.",
    howItWorks:
      "Audia tracks completed plays, early skips, and queue removals per user. It queries Tier 1 Gemini, falls back to Tier 2 OpenAI/OpenRouter, and ultimately falls back to a local 250+ track heuristic engine—all guarded by hard genre/language filters.",
    devTip:
      "Clean noisy YouTube video titles ('Official 4K Lyrical Video | Actor') before querying Lyrics or Artwork APIs, and prefetch the next playable URL in the background.",
  },
  {
    id: "voice-dave",
    num: "05",
    title: "DAVE E2EE Voice Pipeline & Rest Application Emojis",
    moduleRef: "utils/davey_shim.py + utils/emoji_manager.py",
    problem:
      "Mobile/Linux environments often fail silently on native Opus/DAVE voice handshakes, and hardcoded guild emojis render as broken :emoji_name: strings in outside servers.",
    howItWorks:
      "At startup, main.py verifies davey (Discord DAVE E2EE) + native libopus before accepting voice joins, while EmojiManager synchronizes PNG/GIF assets directly as Application Emojis via Discord API v10 REST.",
    devTip:
      "Application-level emojis work in every server your bot joins, including Components V2 player cards—never depend on single-guild custom emoji IDs.",
  },
];
