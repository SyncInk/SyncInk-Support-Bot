# SyncInk Radio — System Architecture & Developer Blueprint

> **Notice:** Not Open Source — Built to Help Discord Developers  
> SyncInk Radio's private source code, credentials, and deployment configuration are not open source. However, this verified architectural diagram and engineering breakdown are published openly so Discord bot developers can study how real-world audio streaming, Audia AI autoplay, dual PostgreSQL/SQLite persistence, Spotify PKCE, and edge-tunneled dashboards fit together cleanly.

- **Interactive Explorer:** https://syncink.site/radio/architecture  
- **Download Center:** https://syncink.site/radio/architecture/download  
- **Bot Console:** https://syncink.site/dashboard/radio  

---

## Core Architectural Flows

- **Full System:** All 6 layers, runtime bridges, APIs, and persistence stores
- **Voice & /play Pipeline:** Slash/prefix command → stream resolution → FFmpeg/Opus/DAVE voice output
- **1Hz Dashboard & WS:** Browser → Cloudflare Worker → Tunnel :8888 → Unified Web Server & WebSockets
- **Audia AI AutoPlay:** Listening memory → Gemini/OpenAI/Heuristic clusters → Language & Genre lock
- **Spotify PKCE → Play:** OAuth2 PKCE + encrypted vault → metadata normalization → playable track queue
- **Dual Postgres / SQLite:** Single query syntax ($1, $2) running seamlessly on PostgreSQL or Termux SQLite

---

## How It Really Works (Key Engineering Patterns)

### 01. Discord Gateway + Unified Web Server on One AsyncIO Loop
- **Modules:** `main.py → services/web/server.py`
- **Problem:** Running a bot dashboard in a separate server process forces slow HTTP polling or complex IPC queues just to read live guild voice state.
- **How SyncInk Radio Solves It:** SyncInk Radio boots aiohttp.web directly inside Discord's setup_hook() on port 8888. Both REST routes (/api/*) and the 1Hz WebSocket loop read and mutate GuildMusicQueue in memory with sub-millisecond overhead.
- **Developer Tip:** Always mount your web runner asynchronously inside setup_hook() and attach a JSON error middleware so unhandled Python tracebacks never leak HTML to SPA clients.

### 02. Dual PostgreSQL & Termux SQLite Adapter ($N → ?N)
- **Modules:** `database.py → migrations/001..006`
- **Problem:** Developers want PostgreSQL (asyncpg) in cloud hosting but zero-setup SQLite when running locally or on Termux — yet converting Postgres $1, $2 placeholders into bare ? breaks SQL queries that reuse $1 twice.
- **How SyncInk Radio Solves It:** When DATABASE_URL is absent, database.py initializes SQLite in ./data/syncink_radio.db and converts Postgres $N placeholders into SQLite numbered parameters (?N) via regex, keeping identical SQL across Postgres and SQLite.
- **Developer Tip:** Use numbered ?1, ?2 placeholders in Python sqlite3 instead of bare ? so queries like WHERE (?1 = 0 OR discord_user_id = ?1) execute identically on both engines.

### 03. Sub-Path Reverse Proxy & Edge Tunneling
- **Modules:** `cf_worker + cloudflared + services/web/server.py`
- **Problem:** Hosting the main marketing website on Vercel while hosting a stateful music bot via Cloudflare Tunnel causes 404s or OAuth redirect mismatches if routes expect root /.
- **How SyncInk Radio Solves It:** A Cloudflare Worker intercepts syncink.site/dashboard/radio* and forwards to radio.syncink.site via cloudflared. Meanwhile UnifiedWebServer._route() mounts every endpoint at both / and /dashboard/radio/* simultaneously.
- **Developer Tip:** Match OAuth redirect_uri dynamically to the reverse-proxied public path (/dashboard/radio/api/auth/discord/callback) so users stay on your branded apex domain.

### 04. 3-Tier Audia AI Discovery with Strict Language & Genre Locks
- **Modules:** `services/autoplay_service.py + services/track_cleaner.py`
- **Problem:** Naive AI song recommenders drift across languages (e.g. English indie drifting into Bollywood or vice versa) or stall completely if an LLM API rate-limits.
- **How SyncInk Radio Solves It:** Audia tracks completed plays, early skips, and queue removals per user. It queries Tier 1 Gemini, falls back to Tier 2 OpenAI/OpenRouter, and ultimately falls back to a local 250+ track heuristic engine—all guarded by hard genre/language filters.
- **Developer Tip:** Clean noisy YouTube video titles ('Official 4K Lyrical Video | Actor') before querying Lyrics or Artwork APIs, and prefetch the next playable URL in the background.

### 05. DAVE E2EE Voice Pipeline & Rest Application Emojis
- **Modules:** `utils/davey_shim.py + utils/emoji_manager.py`
- **Problem:** Mobile/Linux environments often fail silently on native Opus/DAVE voice handshakes, and hardcoded guild emojis render as broken :emoji_name: strings in outside servers.
- **How SyncInk Radio Solves It:** At startup, main.py verifies davey (Discord DAVE E2EE) + native libopus before accepting voice joins, while EmojiManager synchronizes PNG/GIF assets directly as Application Emojis via Discord API v10 REST.
- **Developer Tip:** Application-level emojis work in every server your bot joins, including Components V2 player cards—never depend on single-guild custom emoji IDs.


---

## Complete Module Breakdown by Layer

## 01 · Edge Ingress, Tunnel & Keepalive
Cloudflare edge sub-path proxy → Termux/Linux localhost:8888

### Listeners & Web Users (`Discord Voice + Browser`)
- **Role:** Server members invoking slash/prefix commands in Discord or opening https://syncink.site/dashboard/radio.
- **Discord Dev Takeaway:** Treat Discord interactions and web dashboard mutations as two equal clients driving one shared GuildMusicQueue state.

### Cloudflare Edge Router (`radio-router Worker`)
- **Role:** Intercepts syncink.site/dashboard/radio* at Cloudflare's edge before Vercel sees it and forwards cleanly to radio.syncink.site.
- **Discord Dev Takeaway:** Use an Edge Worker route to stitch a self-hosted bot dashboard seamlessly onto your main Next.js custom domain.

### Cloudflare Tunnel Daemon (`cloudflared → localhost:8888`)
- **Role:** Maintains an encrypted outbound QUIC/HTTP2 tunnel from the host device to Cloudflare with WebSocket + TLS termination included.
- **Discord Dev Takeaway:** No router port-forwarding or public VPS IP is required; remote-managed tunnel ingress handles HTTP and WS upgrades.

### Keepalive Host Runner (`start.sh (Termux / Linux)`)
- **Role:** Acquires termux-wake-lock, checks Git updates, ensures FFmpeg/Opus/PyNaCl deps, and auto-restarts main.py on exit.
- **Discord Dev Takeaway:** Always pair Android/Linux bot processes with wake-lock + an exponential/timed restart loop around the Python entrypoint.

---

## 02 · Discord Bot Core & Voice Transport
discord.py >= 2.7.0 Gateway, slash/prefix cogs & DAVE E2EE voice

### Bot Entrypoint & Loop (`main.py (SyncInkRadioBot)`)
- **Role:** Initializes DAVE + Opus protocols, connects the DB adapter, boots the embedded aiohttp server on :8888, loads cogs, and syncs slash trees.
- **Discord Dev Takeaway:** Starting aiohttp inside setup_hook() lets the Discord Gateway and HTTP/WebSocket dashboard share one asyncio event loop safely.

### Music, Radio & Audia Cog (`cogs/music.py`)
- **Role:** Hybrid slash/prefix commands (/play, /radio, /audia, /dj, /queue, /lyrics) and interactive Components V2 player buttons.
- **Discord Dev Takeaway:** Use Discord Components V2 + persistent View handlers backed by central service methods so web controls and button clicks stay identical.

### Spotify Slash Cog (`cogs/spotify.py`)
- **Role:** Handles /spotify link status, saved playlist imports, liked tracks, and personalized OAuth account sessions directly inside Discord.
- **Discord Dev Takeaway:** Keep OAuth state ephemeral with 15-minute TTL and store encrypted user refresh tokens per Discord user ID.

### Help & Self-Healing Updater (`cogs/help.py + updater.py`)
- **Role:** Dynamic interactive command manual and admin-only dependency/runtime updater (?fixmusic) for Termux & Linux nodes.
- **Discord Dev Takeaway:** Include an owner diagnostics/repair command to verify FFmpeg, Opus, and extractor packages without SSHing into mobile hosts.

### Voice & DAVE E2EE Engine (`davey_shim.py + libopus + FFmpeg`)
- **Role:** Loads native libopus C library, PyNaCl, Discord DAVE E2EE (davey), and cross-platform FFmpeg 48kHz Opus streaming.
- **Discord Dev Takeaway:** Discord now requires DAVE end-to-end voice encryption support; explicitly verify opus + davey loading at boot before connecting voice.

---

## 03 · Audio Playback, Metadata & Audia AI Discovery
Per-guild queues, 50+ global radio feeds, smart cleaners & 3-tier AI recommendations

### Audio & Queue Orchestrator (`services/music_service.py`)
- **Role:** Manages per-guild GuildMusicQueue, yt-dlp audio extraction, loop/shuffle modes, background prefetching, volume scaling & listening history.
- **Discord Dev Takeaway:** Prefetch the next audio stream URL shortly before the current song ends so queue transitions stay gapless.

### Global Radio Station Engine (`services/radio_service.py`)
- **Role:** Queries resilient radio-browser.info mirrors and serves curated 50+ station catalogs filterable by country codes and flags.
- **Discord Dev Takeaway:** Always wrap third-party radio directories with mirror fallback arrays and FFmpeg reconnect flags for live streams.

### Audia AI Taste-Vector Engine (`services/autoplay_service.py`)
- **Role:** Learns from full listens, early skips & deletions. Recommends via Tier 1 Gemini, Tier 2 OpenAI/OpenRouter, or Tier 3 local affinity clusters.
- **Discord Dev Takeaway:** Never depend 100% on an external LLM—enforce language/genre filters + a local 250-track heuristic fallback for zero-downtime AutoPlay.

### Smart Metadata Cleaner (`services/track_cleaner.py`)
- **Role:** Strips YouTube uploaders, actor tags, movie suffixes, pipe segments, and noise brackets into accurate Song Title + Primary Artist.
- **Discord Dev Takeaway:** Cleaning messy YouTube titles before hitting Lyrics/Artwork APIs raises match accuracy dramatically for Bollywood & regional tracks.

### Lyrics, Artwork & TTL Cache (`lyrics + artwork + cache_service.py`)
- **Role:** Fetches synced LRC lyrics, upgrades rectangular video thumbs to square album covers, extracts UI color palettes via Pillow, and caches results.
- **Discord Dev Takeaway:** Upgrade 16:9 YouTube thumbnails asynchronously so the voice player renders immediately without stalling playback.

---

## 04 · Unified Web Dashboard & 1Hz WebSockets (:8888)
Single aiohttp.web app mounted at both / and /dashboard/radio/*

### Unified AsyncIO Web Server (`services/web/server.py`)
- **Role:** Registers every HTTP, WS, and static route at both root (/) and /dashboard/radio/... via _route() with JSON error middleware.
- **Discord Dev Takeaway:** Mounting routes under both root and reverse-proxy subpaths prevents 404 mismatches across direct URLs and Edge Workers.

### Web Player Frontend SPA (`static/index.html + app.js`)
- **Role:** Cyber Violet live control surface with guild switcher, animated cover art, lyrics drawer, Audia AI settings, playlists, and radio finder.
- **Discord Dev Takeaway:** Derive frontend API/WS base paths dynamically from window.location.pathname so sub-path deployments need zero build-time edits.

### Discord OAuth2 & RBAC Auth (`services/web/auth.py`)
- **Role:** Handles Discord OAuth2 code exchange, persistent user sessions, and server DJ/admin permission validation.
- **Discord Dev Takeaway:** Always compute OAuth redirect_uri from request host/subpath rules in production so Cloudflare Workers don't break callbacks.

### REST API Controller (`services/web/api.py`)
- **Role:** Exposes endpoints for play/pause/skip/volume/loop, queue edits, favorites, playlists, listening history, and analytics charts.
- **Discord Dev Takeaway:** Keep REST mutations lightweight by mutating the in-memory GuildMusicQueue and emitting an immediate WS snapshot.

### 1Hz WebSocket Sync Manager (`services/web/websocket.py`)
- **Role:** Broadcasts frame-accurate 1-second playback_tick events per subscribed guild whenever clients are connected.
- **Discord Dev Takeaway:** Pause the 1Hz ticker automatically when _active_sockets is empty so idle servers burn zero background CPU.

---

## 05 · Spotify PKCE & Resolver Pipeline
User OAuth PKCE vault, Client Credentials & embed fallback

### Spotify PKCE & Token Vault (`spotify/auth.py + crypto.py`)
- **Role:** Runs User OAuth 2.0 + PKCE under /dashboard/radio/callback with CSRF validation and encrypted DB token storage.
- **Discord Dev Takeaway:** Encrypt third-party OAuth refresh tokens at rest before writing them to PostgreSQL or SQLite.

### Spotify Web API Client (`services/spotify/client.py`)
- **Role:** App Client Credentials flow with async token lock, pre-expiry refresh, and jittered 429 rate-limit backoff.
- **Discord Dev Takeaway:** Guard token refreshes behind an asyncio.Lock() so concurrent track requests don't stampede Spotify's token endpoint.

### Spotify Metadata & Embed Resolver (`services/spotify/resolver.py`)
- **Role:** Parses track/album/playlist/artist URLs & URIs into NormalizedTrack models with zero-key embed fallback, then maps to playable audio.
- **Discord Dev Takeaway:** Never stream Spotify DRM directly—extract official track + artist metadata and resolve playable audio via MusicService.

---

## 06 · Dual Persistence, Migrations & Platform Core
Seamless PostgreSQL (asyncpg) / SQLite store, REST app emojis, i18n & background tasks

### Dual PostgreSQL / SQLite Adapter & Migrations (`database.py + migrations/001..006`)
- **Role:** Connects asyncpg pool when DATABASE_URL is set, otherwise initializes SQLite automatically and rewrites $1,$2 placeholders → ?1,?2.
- **Discord Dev Takeaway:** Converting PostgreSQL $N placeholders to SQLite numbered ?N (instead of bare ?) supports reused params like ($1 = 0 OR id = $1).

### Settings Cache, App Emojis, i18n & Background Tasks (`settings_service.py + utils/emoji_manager.py + i18n.py + tasks.py`)
- **Role:** 30s TTL cached guild preferences, Discord API v10 Application Emoji auto-uploader, JSON localization, and safe background task registry.
- **Discord Dev Takeaway:** Syncing custom PNG/GIF icons as Application Emojis at startup guarantees crisp custom buttons in any server without Nitro.

