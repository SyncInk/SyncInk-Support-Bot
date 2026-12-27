/* ============================================================
   A Little Surprise — surprise2027 experience (v2, readable source)
   Vanilla JS, no build step, no framework. Works within the CSP in
   dashboard/next.config.mjs (self + YouTube + Spotify + Google Fonts).
   All personal content below is preserved exactly from the original.
   ============================================================ */
"use strict";

/* ---------------- content (preserved exactly) ---------------- */
const C = {
  recipient: { name: "JinaA", milestoneAge: 18, birthdayDateLabel: "The 23rd · Turning 18", editionLabel: "Chapter 18 · For JinaA on the 23rd" },
  restricted: {
    kicker: "Private Keepsake",
    heading: "Looks like this little surprise isn't meant to be opened here. ♡",
    supportingText: "Some things are meant to be discovered in just the right place.",
  },
  countdown: {
    targetIso: "2027-02-23T00:00:00+05:30",
    kicker: "A Quiet Keepsake",
    heading: "Something special is waiting for you. ♡",
    subheading: "Some moments are worth waiting for.",
    footerNote: "Come back when the final second fades.",
  },
  envelope: {
    kicker: "Chapter 18 · The 23rd",
    mainText: "A little something, made just for you.",
    supportingText: "Because someone as special as you deserves something special—especially on your 18th.",
    buttonLabel: "Open your surprise ♡",
    waxSealInitial: "18",
    cardText: "For JinaA · Eighteen & Radiant",
  },
  interlude: { label: "The 23rd", title: "Chapter 18", subtitle: "A new chapter begins softly." },
  hero: {
    heading: "Happy Birthday, JinaA ♡",
    subheading: "Today, the world celebrates eighteen years of someone who makes mine endlessly warmer, softer, and more beautiful.",
    celebrateLabel: "Scatter a little celebration",
    celebratedLabel: "Celebrate eighteen with me",
    scrollHint: "Scroll gently to begin",
  },
  gallery: {
    kicker: "01 · Growing Up",
    heading: "Little moments, endless memories.",
    subheading: "From tiny early frames to right now—scroll gently through every chapter, or tap any frame up close.",
    memories: [
      ["24db08a6.webp", null, "50% 36%", "01 · Early Years", "Out cold, and still dressed for the occasion.", "square", -2.1],
      ["565365c0.webp", null, "50% 24%", "02 · Early Years", "Serious face. Shirt three sizes too big.", "portrait", 1.6],
      ["c2403143.webp", null, "50% 28%", "03 · Toddler", "Pool day. Priority: the string.", "portrait", -1.5],
      ["fa4fe62f.webp", null, "50% 32%", "04 · Toddler", "Full grin, full grip.", "portrait", 2],
      ["3ff659b3.webp", null, "50% 26%", "05 · Growing Up", "That ponytail had its own personality.", "portrait", -1.8],
      ["a2bb626f.webp", null, "50% 28%", "06 · Growing Up", "The bag was winning this one.", "square", 1.4],
      ["a21e8117.webp", null, "50% 20%", "07 · Childhood", "Posing like an award is coming.", "portrait", -1.6],
      ["8a87f5d5.webp", null, "50% 34%", "08 · Childhood", "Sunglasses on. No questions allowed.", "square", 1.9],
      ["3a291765-poster.webp", "3a291765.mp4", "50% 24%", "09 · Motion Clip", "Peace sign first, good morning later.", "portrait", -1.4],
      ["369da104.webp", null, "50% 42%", "10 · Candid", "Deep in thought. Probably about snacks.", "landscape", 1.5],
      ["cd0e8273-poster.webp", "cd0e8273.mp4", "50% 22%", "11 · Motion Clip", "Wait for the nose scrunch.", "portrait", -1.7],
      ["b80bcf2f.webp", null, "50% 26%", "12 · Candid", "Holding back a laugh. Failing.", "portrait", 1.6],
      ["66eeede2.webp", null, "50% 24%", "13 · Portraits", "Not impressed. Still looks great.", "portrait", -1.5],
      ["c926f996.webp", null, "50% 34%", "14 · Company", "You look calm. The cat has other plans.", "portrait", 1.8],
      ["d3009c2c.webp", null, "50% 22%", "15 · Warm Light", "Backseat, sparkles, zero effort.", "portrait", -1.6],
      ["fab82e4c.webp", null, "50% 36%", "16 · Quiet Afternoon", "The cat's asleep. You're up to something.", "portrait", 1.4],
      ["af223f86.webp", null, "50% 24%", "17 · Chapter 18", "Dressed up and fully aware of it.", "portrait", -1.3],
      ["0a24202e.webp", null, "50% 42%", "18 · Now", "Squished in, dark room. Still my favorite one.", "portrait", 1.2],
    ].map(([img, video, pos, title, caption, aspect, tilt], i) => ({
      id: "memory-" + String(i + 1).padStart(2, "0"),
      img: "/surprise2027/images/memories/" + img,
      video: video ? "/surprise2027/images/memories/" + video : null,
      pos, title, caption, aspect, tilt,
    })),
  },
  milestone: {
    kicker: "02 · Milestone",
    heading: "Eighteen, and unfolding.",
    subheading: "Turning eighteen is not about leaving everything behind—it is about carrying the gentlest parts of who you have always been into an open sky.",
    closingBlessing: "May eighteen meet you with kindness, quiet courage, and rooms where you never have to shrink your light.",
    pillars: [
      { index: "I", era: "Every year before today", title: "The grace you grew into", reflection: "Every small resilience, every quiet kindness, and every thoughtful habit brought you to this morning. Nothing good about you happened by accident." },
      { index: "II", era: "Right here at 18", title: "The person you are today", reflection: "Warm without trying, observant in ways most people miss, and radiant when you laugh—you already carry a rare steadiness at eighteen." },
      { index: "III", era: "Everything ahead", title: "The chapter just beginning", reflection: "New mornings, dreams taking real shape, unhurried happiness, and seasons where you feel seen and deeply loved for exactly who you are." },
    ],
  },
  love: {
    kicker: "03 · The receipts",
    heading: "Things I'd defend in court",
    subheading: "Six facts. No notes. Tap a card.",
    revealAllLabel: "Reveal all", hideAllLabel: "Hide all",
    cards: [
      ["01", "That smile", "Illegal how fast it fixes my mood.", "Dumb argument, bad mood, long day. Then you smile and I forget what I was mad about. Every time. Very inconvenient."],
      ["02", "Your heart", "Annoyingly kind. Zero notes.", "You're just a good person and it's kind of ridiculous. You don't make a big deal about it either, which somehow makes it worse."],
      ["03", "Making boring stuff fun", "A random Tuesday with you beats big plans.", "Nothing happening with you beats a lot of things actually happening. I still don't know how you do it."],
      ["04", "Your weird little habits", "I notice all of them. No, I won't list them.", "I notice all of them. I'm not writing them down here so you can't deny it later. Please don't stop."],
      ["05", "Your energy", "Walk in, fix the vibe. Honestly rude.", "It's not even loud. The room just gets a little better when you show up. Annoying how reliable that is."],
      ["06", "Just being you", "Never needed an upgrade.", "You don't have to be 'on' around me. Tired, goofy, quiet, whatever. It's all good. Glad you're you. 🤍"],
    ].map(([number, theme, teaser, message]) => ({ number, theme, teaser, message })),
  },
  letter: {
    kicker: "04 · From My Heart",
    heading: "Something I wanted you to know...",
    unfoldLabel: "Unfold the letter",
    salutation: "Dearest JinaA,",
    paragraphs: [
      "Turning eighteen is one of those rare mornings you only meet once, and I wanted to leave you something quiet to come back to long after the 23rd has passed.",
      "It is easy to celebrate the big milestones, the candles, and the photographs. Yet what I admire most about you lives in the spaces between them: the warmth you carry without effort, the patience in how you listen, and the unmistakable calm of simply sharing time with you.",
      "Watching you step into this new chapter feels genuinely special. You have a quiet way of making ordinary days feel softer, brighter, and worth remembering—and I hope you never underestimate how deeply you are appreciated just for being yourself.",
      "For eighteen, I wish you slow joyful mornings, work and dreams that light you up from within, friendships that feel like home, and every ounce of tenderness you so naturally give away.",
    ],
    closing: "Happy 18th Birthday, JinaA.",
    signature: "Always yours",
    postscript: "Our song is still playing softly in the corner—scroll on to the turntable and your 18th birthday wish.",
  },
  music: {
    kicker: "05 · Our Song",
    title: "Every Breath You Take",
    artist: "The Police",
    note: "Playing softly across your whole keepsake. Control playback or volume right here—or anytime from the mini player below.",
    youtubeVideoId: "OMOGaugKpzs",
    spotifyTrackId: "1JSTJqkT5qHq8MDJnJbRE1",
  },
  cake: {
    kicker: "06 · Make a Wish",
    heading: "Make a wish, JinaA.",
    hint: "Tap each candle flame to blow it out—or send all five up together for your 18th year.",
    postWishMessage: "I hope this year brings you all the happiness you deserve.",
    candleCount: 5,
  },
  finale: {
    kicker: "Under the Birthday Sky · Chapter 18",
    quote: "And if I could give you one thing today, it would be the ability to see yourself through my eyes, just for a moment.",
    heading: "Happy Birthday, JinaA. ♡",
    closing: "With all my love.",
    milestoneNote: "Eighteen on the 23rd · Always worth remembering",
    replayLabel: "Experience it again",
  },
};
const MEDIA_BYTES = 2167095; // actual size of images/memories/* in the repo
const TARGET_MS = Date.parse(C.countdown.targetIso);

/* ---------------- tiny helpers ---------------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const lowEnd = () => (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3;
const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion() ? Math.min(ms, 60) : ms));
const app = $("#app");

const state = {
  view: "checking",           // checking|countdown|outside|device|geoerror|envelope|experience|preview
  status: null,               // last /api/surprise/status payload
  serverOffset: 0,            // serverNow - Date.now()
  analyzer: false,
  analyzerOpen: false,
  simulating: null,           // visitor-state simulation label
  startedAt: Date.now(),
  chapter: 0,
  celebrated: false,
};
const CHAPTERS = [
  ["hero", "Birthday"], ["memories", "Memories"], ["milestone", "Chapter 18"],
  ["love", "Things I Love"], ["letter", "The Letter"], ["song", "Our Song"],
  ["wish", "Make a Wish"], ["finale", "Night Sky"],
];

/* ============================================================
   Canvas FX — one system: ambient hearts/stars + confetti bursts.
   Pauses when the tab is hidden; DPR capped; fewer particles on
   low-end devices; fully off under prefers-reduced-motion.
   ============================================================ */
const FX = (() => {
  const canvas = $("#fx"), ctx = canvas.getContext("2d");
  let W = 0, H = 0, raf = 0, running = false, night = false;
  const ambient = [], bursts = [];
  const COLORS = ["#F2B8CF", "#E9E1FA", "#987AAB", "#F8DCE8", "#E8CEAA", "#D8A39D", "#FFFFFF"];
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function seed() {
    ambient.length = 0;
    const n = reducedMotion() ? 0 : lowEnd() ? 16 : 34;
    for (let i = 0; i < n; i++) ambient.push({
      x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.6,
      vy: -(0.08 + Math.random() * 0.3), sway: Math.random() * Math.PI * 2,
      heart: Math.random() < 0.32, tw: Math.random() * Math.PI * 2,
      c: COLORS[i % COLORS.length],
    });
  }
  function heart(x, y, s, color, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-5, -2, -2.5, -6, 0, -3);
    ctx.bezierCurveTo(2.5, -6, 5, -2, 0, 3);
    ctx.fill(); ctx.restore();
  }
  let shooting = null, lastShoot = 0;
  function frame(t) {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    for (const p of ambient) {
      p.y += p.vy; p.sway += 0.008; p.tw += 0.03;
      if (p.y < -14) { p.y = H + 14; p.x = Math.random() * W; }
      const x = p.x + Math.sin(p.sway) * 16;
      const a = night ? 0.35 + Math.abs(Math.sin(p.tw)) * 0.6 : 0.28 + Math.abs(Math.sin(p.tw)) * 0.3;
      if (p.heart && !night) heart(x, p.y, p.r * 1.15, p.c, a);
      else { ctx.globalAlpha = a; ctx.fillStyle = night ? "#FFF3D6" : p.c; ctx.beginPath(); ctx.arc(x, p.y, p.r, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (night && !reducedMotion() && t - lastShoot > 7000 && Math.random() < 0.004) {
      shooting = { x: Math.random() * W * 0.7 + W * 0.2, y: Math.random() * H * 0.3, vx: -7 - Math.random() * 4, vy: 4.5, life: 1 };
      lastShoot = t;
    }
    if (shooting) {
      const s = shooting; s.x += s.vx; s.y += s.vy; s.life -= 0.016;
      const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 14, s.y - s.vy * 14);
      grad.addColorStop(0, "rgba(255,248,220," + Math.max(s.life, 0) + ")");
      grad.addColorStop(1, "rgba(255,248,220,0)");
      ctx.strokeStyle = grad; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 14, s.y - s.vy * 14); ctx.stroke();
      if (s.life <= 0) shooting = null;
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const p = bursts[i];
      p.vy += 0.16; p.vx *= 0.985; p.vy *= 0.992; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.008;
      if (p.life <= 0 || p.y > H + 30) { bursts.splice(i, 1); continue; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, p.life * 1.6);
      if (p.heart) heart(0, 0, p.size * 0.55, p.c, Math.min(1, p.life * 1.6));
      else { ctx.fillStyle = p.c; ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || reducedMotion()) return;
    running = true; raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); }
  resize(); seed(); start();
  window.addEventListener("resize", () => { resize(); seed(); }, { passive: true });
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
  return {
    burst(xRatio = 0.5, yRatio = 0.42, hearts = false, count) {
      if (reducedMotion()) return;
      const n = count || (lowEnd() ? 46 : 90);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = 2.5 + Math.random() * 8.5;
        bursts.push({
          x: W * xRatio, y: H * yRatio, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4.5,
          rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.34,
          size: 6 + Math.random() * 8, life: 1, heart: hearts && Math.random() < 0.3,
          c: COLORS[i % COLORS.length],
        });
      }
      start();
    },
    setNight(v) { night = v; document.body.classList.toggle("night", v); },
  };
})();

/* ============================================================
   Music — one truthful state shared by turntable, Spotify tab
   and mini player. YouTube is the source (no missing local file);
   Spotify is a secondary tab that pauses YouTube and says so.
   Starts only on a user gesture, fades in, obvious mute.
   ============================================================ */
const Music = (() => {
  const m = {
    source: "youtube",        // youtube | spotify
    status: "idle",           // idle|loading|playing|paused|error
    volume: 55, muted: false, yt: null, ytReady: false, fadeTimer: 0, startedOnce: false,
  };
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn(m));
  function setStatus(s) { m.status = s; emit(); }
  function loadYouTube() {
    if (m.yt || $("#yt-api")) return;
    const holder = document.createElement("div");
    holder.id = "yt-holder"; holder.setAttribute("aria-hidden", "true");
    holder.innerHTML = '<div id="yt-player"></div>';
    document.body.appendChild(holder);
    const tag = document.createElement("script");
    tag.id = "yt-api"; tag.src = "https://www.youtube.com/iframe_api";
    tag.onerror = () => setStatus("error");
    document.head.appendChild(tag);
    window.onYouTubeIframeAPIReady = () => {
      m.yt = new window.YT.Player("yt-player", {
        width: "200", height: "113", videoId: C.music.youtubeVideoId,
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, playsinline: 1, rel: 0, loop: 1, playlist: C.music.youtubeVideoId, origin: window.location.origin },
        events: {
          onReady: () => { m.ytReady = true; applyVolume(); if (m.pendingPlay) play(); else emit(); },
          onStateChange: (e) => {
            if (e.data === 1) setStatus("playing");
            else if (e.data === 2 && m.status === "playing") setStatus("paused");
            else if (e.data === 3) setStatus("loading");
          },
          onError: () => setStatus("error"),
        },
      });
    };
  }
  function applyVolume() {
    if (!m.ytReady || !m.yt) return;
    try { m.yt.setVolume(m.muted ? 0 : m.volume); m.muted ? m.yt.mute() : m.yt.unMute(); } catch (e) { /* player not ready */ }
  }
  function fadeIn() {
    if (!m.ytReady || !m.yt) return;
    clearInterval(m.fadeTimer);
    let v = 0;
    try { m.yt.setVolume(0); if (!m.muted) m.yt.unMute(); } catch (e) { /* noop */ }
    m.fadeTimer = setInterval(() => {
      v += 5;
      if (v >= m.volume) { clearInterval(m.fadeTimer); applyVolume(); return; }
      try { m.yt.setVolume(m.muted ? 0 : v); } catch (e) { clearInterval(m.fadeTimer); }
    }, 70);
  }
  function play() {
    if (m.source === "spotify") { m.source = "youtube"; }
    loadYouTube();
    m.pendingPlay = true;
    if (!m.ytReady) { setStatus("loading"); return; }
    m.pendingPlay = false;
    try {
      m.yt.playVideo();
      if (!m.startedOnce) { m.startedOnce = true; fadeIn(); } else applyVolume();
      setStatus("loading");
      setTimeout(() => { if (m.status === "loading") { try { if (m.yt.getPlayerState() === 1) setStatus("playing"); } catch (e) { /* noop */ } } }, 1600);
    } catch (e) { setStatus("error"); }
  }
  function pause() {
    m.pendingPlay = false;
    clearInterval(m.fadeTimer);
    if (m.ytReady && m.yt) { try { m.yt.pauseVideo(); } catch (e) { /* noop */ } }
    setStatus("paused");
  }
  return {
    state: m,
    on(fn) { listeners.add(fn); fn(m); return () => listeners.delete(fn); },
    play, pause,
    toggle() { (m.status === "playing" || m.status === "loading") ? pause() : play(); },
    setVolume(v) { m.volume = Math.max(0, Math.min(100, v)); if (v > 0) m.muted = false; applyVolume(); emit(); },
    toggleMute() { m.muted = !m.muted; applyVolume(); emit(); },
    switchSource(src) {
      if (src === m.source) return;
      m.source = src;
      if (src === "spotify") { pause(); setStatus("paused"); }
      emit();
    },
    label() {
      if (m.source === "spotify") return "On Spotify — press play there, or switch back to the turntable";
      return {
        idle: "Tap play when you're ready",
        loading: "Starting our song…",
        playing: "Playing softly ♡",
        paused: "Paused — tap to play again",
        error: "Couldn't reach the song here — try the Spotify tab",
      }[m.status];
    },
  };
})();

/* ---------------- server API ---------------- */
async function api(path, options) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(path, Object.assign({ cache: "no-store", signal: ctrl.signal }, options || {}));
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } finally { clearTimeout(t); }
}
async function fetchStatus(coords) {
  const r = coords
    ? await api("/api/surprise/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(coords) })
    : await api("/api/surprise/status");
  if (r.data && r.data.time) {
    state.status = r.data;
    state.serverOffset = r.data.time.serverNowMs - Date.now();
    if (r.data.analyzerAuthorized) state.analyzer = true;
  }
  return r;
}
const serverNow = () => Date.now() + state.serverOffset;
function decideView() {
  const s = state.status;
  if (!s) return "geoerror";
  if (state.analyzer) return "envelope";
  if (!s.allowed) {
    if (s.reason === "geo-unavailable") return s.canVerifyDeviceLocation ? "device" : "geoerror";
    return s.canVerifyDeviceLocation ? "device" : "outside";
  }
  return s.time.unlocked ? "envelope" : "countdown";
}

/* ============================================================
   Gate screens
   ============================================================ */
const CHECK_STEPS = [
  ["Establishing secure connection", "Preparing a secure session and verifying HTTPS transport."],
  ["Checking browser environment", "Verifying runtime compatibility, display timing, and permissions policy."],
  ["Running security checks", "Checking font integrity, request headers, and uncached access state."],
  ["Verifying access location", "Checking whether this location is eligible for access."],
  ["Validating access session", "Synchronizing authoritative IST server clock and session permissions."],
  ["Finalizing access", "Preparing your experience."],
];
function gateShell(inner) {
  return '<section class="gate"><div class="gate-card">' + inner + "</div></section>" +
    '<button class="owner-access" id="owner-access" type="button">Owner Access</button>';
}
function renderChecking() {
  state.view = "checking";
  app.innerHTML = gateShell(
    '<span class="gate-heart" aria-hidden="true">♡</span>' +
    '<p class="kicker">SyncInk Security Check</p>' +
    '<h1 id="check-title">Establishing secure connection</h1>' +
    '<div class="check-steps" role="list">' +
    CHECK_STEPS.map(([t, d], i) =>
      '<div class="check-step" data-step="' + i + '" role="listitem"><span class="check-dot" aria-hidden="true"></span>' +
      "<div><b>" + esc(t) + "</b><span>" + esc(d) + "</span></div></div>").join("") +
    "</div>" +
    '<div class="check-bar" aria-hidden="true"><i id="check-fill"></i></div>' +
    '<p class="honest">Your location is checked only to open this surprise in the right place — it isn\'t stored.</p>'
  );
  bindOwnerAccess();
}
async function runGate() {
  renderChecking();
  const started = Date.now();
  const statusPromise = fetchStatus().catch(() => null);
  for (let i = 0; i < CHECK_STEPS.length; i++) {
    const el = $('.check-step[data-step="' + i + '"]');
    if (el) el.classList.add("active");
    const title = $("#check-title"); if (title) title.textContent = CHECK_STEPS[i][0];
    const fill = $("#check-fill"); if (fill) fill.style.width = ((i + 1) / CHECK_STEPS.length * 100) + "%";
    await wait(i === 3 ? 420 : 240);
    if (el) { el.classList.remove("active"); el.classList.add("done"); $(".check-dot", el).textContent = "✓"; }
  }
  await statusPromise;
  const elapsed = Date.now() - started;
  if (elapsed < 1100) await wait(1100 - elapsed);
  showView(decideView());
}
function countdownParts() {
  let ms = Math.max(0, TARGET_MS - serverNow());
  const d = Math.floor(ms / 864e5); ms -= d * 864e5;
  const h = Math.floor(ms / 36e5); ms -= h * 36e5;
  const m = Math.floor(ms / 6e4); const s = Math.floor((ms - m * 6e4) / 1e3);
  return [d, h, m, s];
}
let countdownTimer = 0;
function renderCountdown() {
  state.view = "countdown";
  const labels = ["Days", "Hours", "Minutes", "Seconds"];
  app.innerHTML = gateShell(
    '<span class="gate-heart" aria-hidden="true">♡</span>' +
    '<p class="kicker">' + esc(C.countdown.kicker) + "</p>" +
    "<h1>" + esc(C.countdown.heading) + "</h1>" +
    "<p>" + esc(C.countdown.subheading) + "</p>" +
    '<div class="count-grid" role="timer" aria-label="Time until the surprise unlocks">' +
    labels.map((l, i) => '<div class="count-cell" data-cell="' + i + '"><b>00</b><span>' + l + "</span></div>").join("") +
    "</div>" +
    '<p class="unlock-line">Unlocks 23 Feb 2027 · 12:00 AM IST</p>' +
    '<p class="honest">While you wait — ' + esc(C.countdown.footerNote) + "</p>"
  );
  bindOwnerAccess();
  const tick = () => {
    const parts = countdownParts();
    parts.forEach((v, i) => {
      const cell = $('.count-cell[data-cell="' + i + '"]');
      if (!cell) return;
      const b = $("b", cell), txt = String(v).padStart(2, "0");
      if (b.textContent !== txt) {
        b.textContent = txt;
        cell.classList.remove("tick"); void cell.offsetWidth; cell.classList.add("tick");
      }
    });
    if (TARGET_MS - serverNow() <= 0) {
      clearInterval(countdownTimer);
      fetchStatus().then(() => showView(decideView())).catch(() => showView("envelope"));
    }
  };
  tick();
  clearInterval(countdownTimer);
  countdownTimer = setInterval(tick, 1000);
}
function renderOutside() {
  state.view = "outside";
  app.innerHTML = gateShell(
    '<span class="gate-heart" aria-hidden="true">♡</span>' +
    '<p class="kicker">' + esc(C.restricted.kicker) + "</p>" +
    "<h1>" + esc(C.restricted.heading) + "</h1>" +
    "<p>" + esc(C.restricted.supportingText) + "</p>" +
    '<div class="gate-actions"><button class="btn ghost" id="retry-gate" type="button">Check again</button></div>'
  );
  bindOwnerAccess();
  $("#retry-gate").addEventListener("click", runGate);
}
function renderDevice(errorText) {
  state.view = "device";
  app.innerHTML = gateShell(
    '<span class="gate-heart" aria-hidden="true">♡</span>' +
    '<p class="kicker">Private Keepsake</p>' +
    "<h1>Confirm you are in the right place. ♡</h1>" +
    "<p>Some mobile networks route through another city. Share your approximate device location to confirm you are inside Guwahati — it is checked once to open the surprise and isn't stored.</p>" +
    '<div class="gate-actions">' +
    '<button class="btn" id="device-verify" type="button">Use my device location</button>' +
    '<button class="btn ghost" id="retry-gate" type="button">Check location again</button></div>' +
    '<p class="gate-error" id="device-error" role="alert">' + esc(errorText || "") + "</p>"
  );
  bindOwnerAccess();
  $("#retry-gate").addEventListener("click", runGate);
  $("#device-verify").addEventListener("click", async (ev) => {
    const btn = ev.currentTarget, err = $("#device-error");
    btn.disabled = true; btn.textContent = "Checking your location…"; err.textContent = "";
    try {
      const pos = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) reject(new Error("unsupported"));
        else navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
      });
      await fetchStatus({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      showView(decideView());
    } catch (e) {
      btn.disabled = false; btn.textContent = "Use my device location";
      err.textContent = e && e.code === 1
        ? "Location permission was declined. Please choose Allow when prompted and tap Verify again — or open this link in Chrome/Safari if no prompt appeared."
        : "We could not confirm your location yet. Please ensure your network connection is steady and try checking again.";
    }
  });
}
function renderGeoError() {
  state.view = "geoerror";
  app.innerHTML = gateShell(
    '<span class="gate-heart" aria-hidden="true">♡</span>' +
    '<p class="kicker">Private Keepsake</p>' +
    "<h1>We could not confirm your location yet.</h1>" +
    "<p>Checking whether this keepsake can open right now. Please ensure your network connection is steady and try checking again.</p>" +
    '<div class="gate-actions">' +
    '<button class="btn" id="retry-gate" type="button">Try again</button>' +
    '<button class="btn ghost" id="device-anyway" type="button">Use my device location</button></div>'
  );
  bindOwnerAccess();
  $("#retry-gate").addEventListener("click", runGate);
  $("#device-anyway").addEventListener("click", () => renderDevice());
}

/* ============================================================
   Envelope + experience
   ============================================================ */
function renderEnvelope() {
  state.view = "envelope";
  document.documentElement.classList.remove("snap");
  FX.setNight(false);
  app.innerHTML =
    '<section class="gate"><div class="gate-card envelope-wrap">' +
    '<p class="kicker">' + esc(C.envelope.kicker) + "</p>" +
    "<h1>" + esc(C.envelope.mainText) + "</h1>" +
    "<p>" + esc(C.envelope.supportingText) + "</p>" +
    '<div class="envelope" id="envelope" aria-hidden="true">' +
    '<div class="env-letter">' + esc(C.envelope.cardText) + "</div>" +
    '<div class="env-body"></div><div class="env-flap"></div>' +
    '<div class="env-seal">' + esc(C.envelope.waxSealInitial) + "</div></div>" +
    '<button class="btn" id="open-envelope" type="button">' + esc(C.envelope.buttonLabel) + "</button>" +
    '<p class="honest">' + esc(C.interlude.label) + " · " + esc(C.interlude.title) + " — " + esc(C.interlude.subtitle) + "</p>" +
    "</div></section>";
  let opened = false;
  const finish = () => { if (!opened) { opened = true; renderExperience(); } };
  $("#open-envelope").addEventListener("click", async (ev) => {
    ev.currentTarget.disabled = true;
    Music.play(); // user gesture: song fades in from here
    const env = $("#envelope");
    env.classList.add("opening");
    const skip = document.createElement("button");
    skip.className = "skip-link"; skip.type = "button"; skip.textContent = "Skip ▸";
    skip.addEventListener("click", () => { skip.remove(); finish(); });
    document.body.appendChild(skip);
    await wait(650);
    FX.burst(0.5, 0.42, true);
    await wait(1150);
    skip.remove();
    finish();
  });
}
function kinetic(text) {
  return text.split(" ").map((w, i) =>
    '<span class="w"><span style="--i:' + i + '">' + esc(w) + "</span></span>").join(" ");
}
function chapterHead(kicker, heading, sub) {
  return '<p class="kicker reveal">' + esc(kicker) + "</p>" +
    '<h2 class="reveal d1">' + esc(heading) + "</h2>" +
    (sub ? '<p class="sub reveal d2">' + esc(sub) + "</p>" : "");
}
function renderExperience() {
  state.view = "experience";
  document.documentElement.classList.add("snap");
  window.scrollTo(0, 0);
  const mem = C.gallery.memories;
  app.innerHTML =
    /* hero */
    '<section class="chapter" id="ch-hero" data-chapter="0">' +
    '<span class="hero-badge reveal">♡ ' + esc(C.recipient.birthdayDateLabel) + "</span>" +
    '<h2 class="kinetic" aria-label="' + esc(C.hero.heading) + '">' + kinetic(C.hero.heading) + "</h2>" +
    '<p class="sub reveal d2">' + esc(C.hero.subheading) + "</p>" +
    '<div class="hero-actions reveal d3">' +
    '<button class="btn" id="celebrate" type="button">✦ ' + esc(state.celebrated ? C.hero.celebratedLabel : C.hero.celebrateLabel) + "</button>" +
    '<button class="scroll-cue" data-goto="1" type="button"><i aria-hidden="true"></i>' + esc(C.hero.scrollHint) + "</button>" +
    "</div></section>" +
    /* memories */
    '<section class="chapter" id="ch-memories" data-chapter="1">' +
    chapterHead(C.gallery.kicker, C.gallery.heading, C.gallery.subheading) +
    '<div class="gallery" id="gallery" aria-label="Memory gallery, scroll sideways">' +
    mem.map((mm, i) =>
      '<button type="button" class="polaroid ' + (mm.aspect === "landscape" ? "land" : mm.aspect) + '" style="--tilt:' + mm.tilt + 'deg" data-memory="' + i + '" aria-label="Open memory: ' + esc(mm.title) + ". " + esc(mm.caption) + '">' +
      '<span class="ph"><img src="' + mm.img + '" alt="' + esc(mm.title + " — " + mm.caption) + '" loading="lazy" decoding="async" style="object-position:' + mm.pos + '">' +
      (mm.video ? '<span class="play-badge" aria-hidden="true">▶</span>' : "") + "</span>" +
      "<figcaption><span class=\"t\">" + esc(mm.title) + '</span><span class="c" style="display:block">' + esc(mm.caption) + "</span></figcaption></button>"
    ).join("") + "</div>" +
    '<div class="gallery-nav reveal"><button class="round-btn" id="gal-prev" type="button" aria-label="Previous memories">←</button>' +
    '<button class="round-btn" id="gal-next" type="button" aria-label="Next memories">→</button>' +
    '<span class="honest" style="margin:0">18 frames · tap any frame up close</span></div>' +
    "</section>" +
    /* milestone */
    '<section class="chapter" id="ch-milestone" data-chapter="2">' +
    chapterHead(C.milestone.kicker, C.milestone.heading, C.milestone.subheading) +
    '<div class="card-grid">' +
    C.milestone.pillars.map((p, i) =>
      '<button type="button" class="milestone reveal d' + (i + 1) + '" aria-expanded="false">' +
      '<span class="idx" aria-hidden="true">' + p.index + "</span>" +
      '<span class="era" style="display:block">' + esc(p.era) + "</span>" +
      "<h3>" + esc(p.title) + "</h3>" +
      '<span class="more"><span><span class="reflection" style="display:block">' + esc(p.reflection) + "</span></span></span>" +
      '<span class="hint">Tap to unfold <i aria-hidden="true">⌄</i></span></button>'
    ).join("") + "</div>" +
    '<p class="blessing reveal">' + esc(C.milestone.closingBlessing) + "</p></section>" +
    /* love receipts */
    '<section class="chapter" id="ch-love" data-chapter="3">' +
    chapterHead(C.love.kicker, C.love.heading, C.love.subheading) +
    '<div class="hero-actions reveal"><button class="btn ghost small" id="reveal-all" type="button">' + esc(C.love.revealAllLabel) + "</button></div>" +
    '<div class="flip-grid">' +
    C.love.cards.map((card, i) =>
      '<button type="button" class="flip reveal" style="transition-delay:' + (i * 70) + 'ms" aria-pressed="false" aria-label="Receipt ' + card.number + ": " + esc(card.theme) + '. Tap to flip.">' +
      '<span class="face front"><span class="num">Receipt ' + card.number + "</span><h3>" + esc(card.theme) + "</h3><p>" + esc(card.teaser) + '</p><span class="foot">tap ♡</span></span>' +
      '<span class="face back"><span class="num">verified · ' + card.number + "</span><h3>" + esc(card.theme) + "</h3><p>" + esc(card.message) + '</p><span class="foot">flip back</span></span></button>'
    ).join("") + "</div></section>" +
    /* letter */
    '<section class="chapter" id="ch-letter" data-chapter="4">' +
    chapterHead(C.letter.kicker, C.letter.heading) +
    '<div class="letter-shell folded reveal" id="letter-shell">' +
    '<div><p class="salutation">' + esc(C.letter.salutation) + "</p>" +
    '<p class="honest" style="margin:10px 0 22px">A folded letter, waiting for you.</p>' +
    '<button class="btn" id="unfold" type="button">' + esc(C.letter.unfoldLabel) + "</button></div></div>" +
    '<div class="letter-actions" id="letter-actions" hidden>' +
    '<button class="btn ghost small" id="letter-show-all" type="button">Show full letter at once</button></div>' +
    "</section>" +
    /* song */
    '<section class="chapter" id="ch-song" data-chapter="5">' +
    chapterHead(C.music.kicker, C.music.title + " — " + C.music.artist) +
    '<div class="music-card reveal"><div class="turntable" aria-hidden="true">' +
    '<div class="vinyl" id="vinyl"><div class="vinyl-label">♡</div></div>' +
    '<div class="tonearm" id="tonearm"><span class="arm"></span><span class="head"></span><span class="pivot"></span></div></div>' +
    '<div class="music-meta"><h3>' + esc(C.music.title) + '</h3><p class="artist">' + esc(C.music.artist) + "</p>" +
    "<p>" + esc(C.music.note) + "</p>" +
    '<div class="eq" id="eq" aria-hidden="true">' + "<i></i>".repeat(7) + "</div>" +
    '<p class="music-state" id="music-state" role="status"></p>' +
    '<div class="music-controls">' +
    '<button class="play-main" id="music-play" type="button" aria-label="Play our song">▶</button>' +
    '<span class="volume"><button class="round-btn" id="music-mute" type="button" aria-label="Mute">🔊</button>' +
    '<input type="range" id="music-volume" min="0" max="100" value="55" aria-label="Volume"></span></div>' +
    '<div class="tabs" role="tablist" aria-label="Song source">' +
    '<button type="button" role="tab" id="tab-turntable" aria-selected="true">Turntable</button>' +
    '<button type="button" role="tab" id="tab-spotify" aria-selected="false">Spotify</button></div>' +
    '<div class="spotify-wrap" id="spotify-wrap" hidden><div class="skeleton" id="spotify-skeleton">Loading Spotify…</div></div>' +
    "</div></div></section>" +
    /* cake */
    '<section class="chapter" id="ch-wish" data-chapter="6">' +
    chapterHead(C.cake.kicker, C.cake.heading, C.cake.hint) +
    '<div class="cake-stage reveal"><div class="cake">' +
    '<div class="topper" aria-hidden="true">18</div>' +
    '<div class="candles">' +
    Array.from({ length: C.cake.candleCount }, (_, i) =>
      '<button type="button" class="candle" data-candle="' + i + '" aria-pressed="false" aria-label="Candle ' + (i + 1) + ', lit. Tap to blow out.">' +
      '<span class="smoke" aria-hidden="true"></span><span class="flame" aria-hidden="true"></span>' +
      '<span class="wick" aria-hidden="true"></span><span class="stick" aria-hidden="true"></span></button>'
    ).join("") + "</div>" +
    '<div class="tier t1"></div><div class="tier t2"></div><div class="tier t3"></div><div class="plate"></div></div>' +
    '<div class="cake-controls">' +
    '<button class="btn" id="blow-all" type="button">Blow them all out 🎂</button>' +
    '<button class="btn ghost" id="mic-blow" type="button">🎤 Blow into the mic</button>' +
    '<button class="btn ghost" id="relight" type="button" hidden>Relight the candles</button></div>' +
    '<p class="wish-feedback" id="wish-feedback" role="status" aria-live="polite"></p>' +
    '<p class="mic-note" id="mic-note"></p></div></section>' +
    /* finale */
    '<section class="chapter finale" id="ch-finale" data-chapter="7">' +
    '<p class="kicker reveal" style="color:#F2B8CF">' + esc(C.finale.kicker) + "</p>" +
    '<p class="finale-quote reveal d1">“' + esc(C.finale.quote) + '”</p>' +
    '<h2 class="kinetic" aria-label="' + esc(C.finale.heading) + '">' + kinetic(C.finale.heading) + "</h2>" +
    '<p class="finale-closing reveal d2">' + esc(C.finale.closing) + "</p>" +
    '<p class="sub reveal d2">' + esc(C.finale.milestoneNote) + "</p>" +
    '<div class="hero-actions reveal d3"><button class="btn" id="replay" type="button">↺ ' + esc(C.finale.replayLabel) + "</button></div>" +
    "</section>" +
    railHtml() + miniHtml();
  bindExperience();
  observeChapters();
  updateMini();
}
function railHtml() {
  return '<nav class="rail" aria-label="Chapters">' + CHAPTERS.map(([id, label], i) =>
    '<button type="button" data-goto="' + i + '" aria-label="Go to ' + label + '"><span class="rail-label">' + label + '</span><span class="dot"></span></button>'
  ).join("") + "</nav>";
}
function miniHtml() {
  return '<div class="mini" id="mini">' +
    '<button class="mini-play" id="mini-play" type="button" aria-label="Play our song">▶</button>' +
    '<span class="mini-disc" id="mini-disc" aria-hidden="true"></span>' +
    '<span class="mini-text"><b>' + esc(C.music.title) + " — " + esc(C.music.artist) + '</b><span id="mini-state"></span></span>' +
    '<button class="mini-mute" id="mini-mute" type="button" aria-label="Mute">🔊</button></div>';
}
function gotoChapter(i) {
  const el = $('[data-chapter="' + i + '"]');
  if (el) el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
}
let chapterObserver = null;
function observeChapters() {
  if (chapterObserver) chapterObserver.disconnect();
  const revealObs = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); revealObs.unobserve(e.target); }
  }), { threshold: 0.18 });
  $$(".reveal").forEach((el) => revealObs.observe(el));
  chapterObserver = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      state.chapter = Number(e.target.dataset.chapter);
      $$(".rail button").forEach((b, i) => b.classList.toggle("active", i === state.chapter));
      FX.setNight(state.chapter === 7);
    });
  }, { threshold: 0.45 });
  $$(".chapter").forEach((el) => chapterObserver.observe(el));
}

function updateMini() {
  const m = Music.state;
  const playing = m.status === "playing";
  const miniState = $("#mini-state"), miniPlay = $("#mini-play"), disc = $("#mini-disc");
  if (miniState) miniState.textContent = Music.label();
  if (miniPlay) {
    miniPlay.textContent = playing || m.status === "loading" ? "❚❚" : "▶";
    miniPlay.setAttribute("aria-label", playing ? "Pause our song" : "Play our song");
  }
  if (disc) disc.classList.toggle("spinning", playing && !reducedMotion());
  const vinyl = $("#vinyl"), arm = $("#tonearm"), eq = $("#eq"), st = $("#music-state"), playBtn = $("#music-play");
  if (vinyl) vinyl.classList.toggle("spinning", playing && !reducedMotion());
  if (arm) arm.classList.toggle("on", playing || m.status === "loading");
  if (eq) eq.classList.toggle("playing", playing);
  if (st) st.textContent = Music.label();
  if (playBtn) {
    playBtn.textContent = playing || m.status === "loading" ? "❚❚" : "▶";
    playBtn.setAttribute("aria-label", playing ? "Pause our song" : "Play our song");
  }
  const muteIcon = m.muted || m.volume === 0 ? "🔇" : "🔊";
  const mm = $("#mini-mute"), mu = $("#music-mute");
  if (mm) { mm.textContent = muteIcon; mm.setAttribute("aria-label", m.muted ? "Unmute" : "Mute"); }
  if (mu) { mu.textContent = muteIcon; mu.setAttribute("aria-label", m.muted ? "Unmute" : "Mute"); }
}
Music.on(updateMini);

function bindExperience() {
  $$("[data-goto]").forEach((b) => b.addEventListener("click", () => gotoChapter(Number(b.dataset.goto))));
  const celebrate = $("#celebrate");
  if (celebrate) celebrate.addEventListener("click", (ev) => {
    const r = ev.currentTarget.getBoundingClientRect();
    FX.burst((r.left + r.width / 2) / window.innerWidth, (r.top + r.height / 2) / window.innerHeight, true);
    state.celebrated = true;
    celebrate.textContent = "✦ " + C.hero.celebratedLabel;
  });
  /* gallery: drag + arrows + lightbox */
  const gal = $("#gallery");
  if (gal) {
    let down = false, startX = 0, startScroll = 0, moved = false;
    gal.addEventListener("pointerdown", (e) => { down = true; moved = false; startX = e.clientX; startScroll = gal.scrollLeft; });
    gal.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) { moved = true; gal.classList.add("dragging"); }
      gal.scrollLeft = startScroll - dx;
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) =>
      gal.addEventListener(t, () => { down = false; gal.classList.remove("dragging"); }));
    gal.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    $("#gal-prev").addEventListener("click", () => gal.scrollBy({ left: -340, behavior: reducedMotion() ? "auto" : "smooth" }));
    $("#gal-next").addEventListener("click", () => gal.scrollBy({ left: 340, behavior: reducedMotion() ? "auto" : "smooth" }));
    $$(".polaroid", gal).forEach((p) => p.addEventListener("click", () => openLightbox(Number(p.dataset.memory))));
  }
  /* milestone expand */
  $$(".milestone").forEach((card) => card.addEventListener("click", () => {
    const open = card.getAttribute("aria-expanded") === "true";
    card.setAttribute("aria-expanded", String(!open));
    $(".hint", card).firstChild.textContent = open ? "Tap to unfold " : "Tap to fold ";
  }));
  /* flip cards */
  const flips = $$(".flip");
  flips.forEach((f) => f.addEventListener("click", () => {
    f.classList.toggle("flipped");
    f.setAttribute("aria-pressed", String(f.classList.contains("flipped")));
    syncRevealAll();
  }));
  const revealAll = $("#reveal-all");
  function syncRevealAll() {
    if (!revealAll) return;
    const all = flips.every((f) => f.classList.contains("flipped"));
    revealAll.textContent = all ? C.love.hideAllLabel : C.love.revealAllLabel;
  }
  if (revealAll) revealAll.addEventListener("click", () => {
    const all = flips.every((f) => f.classList.contains("flipped"));
    flips.forEach((f, i) => setTimeout(() => {
      f.classList.toggle("flipped", !all);
      f.setAttribute("aria-pressed", String(!all));
      if (i === flips.length - 1) syncRevealAll();
    }, reducedMotion() ? 0 : i * 110));
  });
  /* letter */
  const unfold = $("#unfold");
  if (unfold) unfold.addEventListener("click", () => {
    const shell = $("#letter-shell");
    shell.classList.remove("folded"); shell.classList.add("unfolding");
    shell.innerHTML =
      '<p class="salutation">' + esc(C.letter.salutation) + "</p>" +
      C.letter.paragraphs.map((p) => '<p class="para">' + esc(p) + "</p>").join("") +
      '<p class="para closing">' + esc(C.letter.closing) + "</p>" +
      '<p class="para signature">' + esc(C.letter.signature) + "</p>" +
      '<p class="para ps">P.S. ' + esc(C.letter.postscript) + "</p>";
    $("#letter-actions").hidden = false;
    const paras = $$(".para", shell);
    paras.forEach((p, i) => setTimeout(() => p.classList.add("show"), reducedMotion() ? 0 : 350 + i * 850));
    $("#letter-show-all").addEventListener("click", () => paras.forEach((p) => p.classList.add("show")));
  });
  /* music controls */
  const playBtn = $("#music-play");
  if (playBtn) playBtn.addEventListener("click", () => {
    if (Music.state.source === "spotify") { switchTab("turntable"); Music.play(); }
    else Music.toggle();
  });
  const muteBtn = $("#music-mute");
  if (muteBtn) muteBtn.addEventListener("click", () => Music.toggleMute());
  const vol = $("#music-volume");
  if (vol) vol.addEventListener("input", () => Music.setVolume(Number(vol.value)));
  function switchTab(which) {
    const isSpotify = which === "spotify";
    $("#tab-turntable").setAttribute("aria-selected", String(!isSpotify));
    $("#tab-spotify").setAttribute("aria-selected", String(isSpotify));
    const wrap = $("#spotify-wrap");
    wrap.hidden = !isSpotify;
    Music.switchSource(isSpotify ? "spotify" : "youtube");
    if (isSpotify && !$("#spotify-frame", wrap)) {
      const frame = document.createElement("iframe");
      frame.id = "spotify-frame";
      frame.title = C.music.title + " — " + C.music.artist + " on Spotify";
      frame.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
      frame.loading = "lazy";
      frame.src = "https://open.spotify.com/embed/track/" + C.music.spotifyTrackId + "?utm_source=generator&theme=0";
      frame.addEventListener("load", () => { const sk = $("#spotify-skeleton"); if (sk) sk.remove(); });
      wrap.appendChild(frame);
    }
  }
  const tabT = $("#tab-turntable"), tabS = $("#tab-spotify");
  if (tabT) tabT.addEventListener("click", () => switchTab("turntable"));
  if (tabS) tabS.addEventListener("click", () => switchTab("spotify"));
  /* mini player */
  const miniPlay = $("#mini-play");
  if (miniPlay) miniPlay.addEventListener("click", () => {
    if (Music.state.source === "spotify") gotoChapter(5);
    else Music.toggle();
  });
  const miniMute = $("#mini-mute");
  if (miniMute) miniMute.addEventListener("click", () => Music.toggleMute());
  bindCake();
  const replay = $("#replay");
  if (replay) replay.addEventListener("click", () => {
    Music.pause();
    state.celebrated = false;
    FX.setNight(false);
    renderEnvelope();
    const mini = $("#mini"); if (mini) mini.classList.remove("hidden");
  });
}

/* ---------------- cake ---------------- */
let micStream = null, micRaf = 0;
function stopMic() {
  cancelAnimationFrame(micRaf);
  if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
}
function bindCake() {
  const candles = $$(".candle");
  const feedback = $("#wish-feedback"), relight = $("#relight"), micNote = $("#mic-note");
  function litCount() { return candles.filter((c) => !c.classList.contains("out")).length; }
  function refresh() {
    const lit = litCount();
    relight.hidden = lit === candles.length;
    if (lit === 0) {
      feedback.textContent = "✨ Wish sent. " + C.cake.postWishMessage;
      FX.burst(0.5, 0.4, true);
      stopMic();
      micNote.textContent = "";
    } else if (lit < candles.length) {
      feedback.textContent = lit + (lit === 1 ? " candle" : " candles") + " still glowing…";
    } else feedback.textContent = "";
  }
  function blow(candle) {
    if (candle.classList.contains("out")) return;
    candle.classList.add("out");
    candle.setAttribute("aria-pressed", "true");
    candle.setAttribute("aria-label", candle.getAttribute("aria-label").replace("lit. Tap to blow out.", "out."));
    refresh();
  }
  candles.forEach((c) => c.addEventListener("click", () => blow(c)));
  $("#blow-all").addEventListener("click", () => {
    candles.forEach((c, i) => setTimeout(() => blow(c), reducedMotion() ? 0 : i * 160));
  });
  relight.addEventListener("click", () => {
    candles.forEach((c) => {
      c.classList.remove("out");
      c.setAttribute("aria-pressed", "false");
      c.setAttribute("aria-label", c.getAttribute("aria-label").replace("out.", "lit. Tap to blow out."));
    });
    refresh();
  });
  $("#mic-blow").addEventListener("click", async () => {
    if (micStream) { stopMic(); micNote.textContent = ""; return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      micNote.textContent = "Microphone isn't available in this browser — tap the flames instead ♡";
      return;
    }
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      micNote.textContent = "Microphone permission was declined — no problem, tap the flames or blow them all out together ♡";
      return;
    }
    micNote.textContent = "Listening… blow gently toward your microphone 🎤 (tap the mic button again to stop)";
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    const src = ctx.createMediaStreamSource(micStream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    let loudFrames = 0, lastBlow = 0;
    const loop = (t) => {
      if (!micStream) { ctx.close().catch(() => {}); return; }
      analyser.getByteFrequencyData(data);
      let low = 0;
      for (let i = 2; i < 40; i++) low += data[i];
      low /= 38;
      if (low > 95) loudFrames++; else loudFrames = Math.max(0, loudFrames - 1);
      if (loudFrames > 7 && t - lastBlow > 420) {
        const lit = candles.filter((c) => !c.classList.contains("out"));
        if (lit.length) blow(lit[Math.floor(Math.random() * lit.length)]);
        loudFrames = 0; lastBlow = t;
        if (!litCount()) { ctx.close().catch(() => {}); return; }
      }
      micRaf = requestAnimationFrame(loop);
    };
    micRaf = requestAnimationFrame(loop);
  });
}

/* ---------------- lightbox ---------------- */
let lbIndex = 0, lbReturnFocus = null;
function openLightbox(i) {
  lbIndex = i;
  lbReturnFocus = document.activeElement;
  let lb = $("#lightbox");
  if (!lb) {
    lb = document.createElement("div");
    lb.id = "lightbox"; lb.className = "lightbox";
    lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "Memory viewer");
    document.body.appendChild(lb);
  }
  renderLightbox();
  lb.hidden = false;
  document.body.style.overflow = "hidden";
  $(".lb-close", lb).focus();
}
function renderLightbox() {
  const lb = $("#lightbox"), mm = C.gallery.memories[lbIndex];
  lb.innerHTML =
    '<button class="lb-btn lb-close" type="button" aria-label="Close memory viewer">✕</button>' +
    '<div class="lb-stage"><div class="lb-blur" style="background-image:url(' + mm.img + ')"></div>' +
    (mm.video
      ? '<video class="lb-media" src="' + mm.video + '" poster="' + mm.img + '" controls playsinline preload="metadata" aria-label="' + esc(mm.title + " — " + mm.caption) + '"></video>'
      : '<img class="lb-media" src="' + mm.img + '" alt="' + esc(mm.title + " — " + mm.caption) + '">') +
    "</div>" +
    '<div class="lb-bar"><button class="lb-btn" id="lb-prev" type="button" aria-label="Previous memory">←</button>' +
    '<div class="cap"><b>' + esc(mm.title) + " · " + (lbIndex + 1) + " / " + C.gallery.memories.length + "</b><span>" + esc(mm.caption) + "</span></div>" +
    '<button class="lb-btn" id="lb-next" type="button" aria-label="Next memory">→</button></div>';
  $(".lb-close", lb).addEventListener("click", closeLightbox);
  $("#lb-prev", lb).addEventListener("click", () => stepLightbox(-1));
  $("#lb-next", lb).addEventListener("click", () => stepLightbox(1));
  lb.onclick = (e) => { if (e.target === lb || e.target.classList.contains("lb-stage")) closeLightbox(); };
  let touchX = null;
  lb.ontouchstart = (e) => { touchX = e.touches[0].clientX; };
  lb.ontouchend = (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 48) stepLightbox(dx < 0 ? 1 : -1);
    touchX = null;
  };
}
function stepLightbox(d) {
  lbIndex = (lbIndex + d + C.gallery.memories.length) % C.gallery.memories.length;
  renderLightbox();
}
function closeLightbox() {
  const lb = $("#lightbox");
  if (lb) { lb.hidden = true; lb.innerHTML = ""; }
  document.body.style.overflow = "";
  if (lbReturnFocus) lbReturnFocus.focus();
}

/* ============================================================
   Owner access + analyzer panel
   ============================================================ */
function bindOwnerAccess() {
  const btn = $("#owner-access");
  if (btn) btn.addEventListener("click", openOwnerModal);
}
function openOwnerModal() {
  closeOwnerModal();
  const back = document.createElement("div");
  back.className = "modal-back"; back.id = "owner-modal";
  back.innerHTML =
    '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="owner-title">' +
    '<h2 id="owner-title">Owner / Analyzer Access</h2>' +
    "<p>Enter the analyzer key to preview the full surprise experience. If you're signed in as the site owner, analyzer mode turns on by itself — no key needed.</p>" +
    '<form id="owner-form"><label for="owner-key">Analyzer key</label>' +
    '<input id="owner-key" type="password" autocomplete="off" placeholder="Analyzer key">' +
    '<p class="form-error" id="owner-error" role="alert"></p>' +
    '<div class="row"><button class="btn small" type="submit" id="owner-submit">Unlock preview</button>' +
    '<button class="btn ghost small" type="button" id="owner-cancel">Cancel</button></div></form></div>';
  document.body.appendChild(back);
  const input = $("#owner-key", back);
  input.focus();
  $("#owner-cancel", back).addEventListener("click", closeOwnerModal);
  back.addEventListener("click", (e) => { if (e.target === back) closeOwnerModal(); });
  $("#owner-form", back).addEventListener("submit", async (e) => {
    e.preventDefault();
    const key = input.value.trim(), err = $("#owner-error", back), submit = $("#owner-submit", back);
    if (!key) { err.textContent = "Enter the analyzer key first."; return; }
    submit.disabled = true; submit.textContent = "Checking…"; err.textContent = "";
    try {
      const r = await api("/api/surprise/analyze", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }),
      });
      if (r.ok && r.data.analyzerAuthorized) {
        state.analyzer = true;
        closeOwnerModal();
        renderAnalyzerChrome();
        if (state.view !== "experience") renderEnvelope();
      } else {
        err.textContent = r.status === 503
          ? "Analyzer access isn't configured with a key — sign in as the site owner and it unlocks automatically."
          : r.status === 429
            ? "Too many attempts. Try again later."
            : "Invalid analyzer key.";
        submit.disabled = false; submit.textContent = "Unlock preview";
      }
    } catch (ex) {
      err.textContent = "Couldn't reach the server. Check your connection and try again.";
      submit.disabled = false; submit.textContent = "Unlock preview";
    }
  });
}
function closeOwnerModal() { const m = $("#owner-modal"); if (m) m.remove(); }

let fpsValue = 0, fpsRaf = 0;
function startFpsMeter() {
  cancelAnimationFrame(fpsRaf);
  let frames = 0, last = performance.now();
  const loop = (t) => {
    frames++;
    if (t - last >= 600) {
      fpsValue = Math.round(frames * 1000 / (t - last));
      frames = 0; last = t;
      const el = $("#diag-fps"); if (el) el.textContent = fpsValue + " fps";
      const up = $("#diag-uptime");
      if (up) up.textContent = Math.floor((Date.now() - state.startedAt) / 1000) + "s";
    }
    fpsRaf = requestAnimationFrame(loop);
  };
  fpsRaf = requestAnimationFrame(loop);
}
function renderAnalyzerChrome() {
  $$(".analyzer-pill,.analyzer,.sim-chip").forEach((el) => el.remove());
  cancelAnimationFrame(fpsRaf);
  if (!state.analyzer) return;
  if (!state.analyzerOpen) {
    const pill = document.createElement("button");
    pill.className = "analyzer-pill"; pill.type = "button";
    pill.innerHTML = "<i></i>Analyzer";
    pill.setAttribute("aria-label", "Open analyzer panel");
    pill.addEventListener("click", () => { state.analyzerOpen = true; renderAnalyzerChrome(); });
    document.body.appendChild(pill);
  } else {
    const s = state.status || {};
    const geo = s.geo || {};
    const geoText = [geo.city, geo.region, geo.countryCode].filter(Boolean).join(", ") || "—";
    const panel = document.createElement("aside");
    panel.className = "analyzer";
    panel.setAttribute("aria-label", "Analyzer panel");
    panel.innerHTML =
      '<div class="analyzer-head"><b>Analyzer</b><span class="spacer"></span>' +
      '<button class="icon-btn" id="an-collapse" type="button" aria-label="Collapse analyzer panel">⌄</button></div>' +
      '<div class="analyzer-body">' +
      "<h4>Diagnostics</h4><div class=\"diag\">" +
      "<span>Viewport</span><b>" + window.innerWidth + "×" + window.innerHeight + "</b>" +
      '<span>FPS</span><b id="diag-fps">—</b>' +
      '<span>Session uptime</span><b id="diag-uptime">0s</b>' +
      "<span>IP area</span><b>" + esc(geoText) + "</b>" +
      "<span>Distance to Guwahati</span><b>" + (typeof s.distanceKm === "number" ? s.distanceKm + " km" : "—") + "</b>" +
      "<span>Unlock</span><b>23 Feb 2027 · 12:00 AM IST</b>" +
      "<span>Media</span><b>" + C.gallery.memories.length + " memories · 2 clips · ~" + (MEDIA_BYTES / 1048576).toFixed(1) + " MB</b>" +
      "<span>View</span><b>" + esc(state.simulating || state.view) + "</b></div>" +
      "<h4>Simulate visitor state</h4><div class=\"sim-grid\">" +
      [["gate", "Security Gate"], ["countdown", "Countdown"], ["outside", "Outside"], ["device", "Device"], ["geoerror", "Geo Error"]]
        .map(([v, l]) => '<button type="button" data-sim="' + v + '">' + l + "</button>").join("") +
      "</div>" +
      '<button class="wide" id="an-preview" type="button">Preview big reveal (5s countdown)</button>' +
      '<button class="wide" id="an-envelope" type="button">Back to envelope</button>' +
      "</div>" +
      '<div class="analyzer-foot">' +
      '<button class="reset" id="an-reset" type="button">Reset session</button>' +
      '<button class="exit" id="an-exit" type="button">Exit analyzer</button></div>';
    document.body.appendChild(panel);
    startFpsMeter();
    $("#an-collapse", panel).addEventListener("click", () => { state.analyzerOpen = false; renderAnalyzerChrome(); });
    $$("[data-sim]", panel).forEach((b) => b.addEventListener("click", () => simulate(b.dataset.sim)));
    $("#an-preview", panel).addEventListener("click", previewReveal);
    $("#an-envelope", panel).addEventListener("click", () => { state.simulating = null; renderEnvelope(); renderAnalyzerChrome(); });
    $("#an-reset", panel).addEventListener("click", resetSession);
    $("#an-exit", panel).addEventListener("click", exitAnalyzer);
  }
  if (state.simulating) {
    const chip = document.createElement("div");
    chip.className = "sim-chip";
    chip.innerHTML = "<span>Simulating: " + esc(state.simulating) + '</span><button type="button" id="sim-back">Back to preview</button>';
    document.body.appendChild(chip);
    $("#sim-back", chip).addEventListener("click", () => { state.simulating = null; renderEnvelope(); renderAnalyzerChrome(); });
  }
}
function simulate(view) {
  state.simulating = view;
  if (view === "gate") runGateSimulation();
  else showView(view, true);
  renderAnalyzerChrome();
}
async function runGateSimulation() {
  renderChecking();
  renderAnalyzerChrome();
  for (let i = 0; i < CHECK_STEPS.length; i++) {
    const el = $('.check-step[data-step="' + i + '"]');
    if (el) { el.classList.add("done"); $(".check-dot", el).textContent = "✓"; }
    const fill = $("#check-fill"); if (fill) fill.style.width = ((i + 1) / CHECK_STEPS.length * 100) + "%";
    await wait(200);
  }
}
async function previewReveal() {
  state.simulating = null;
  const overlay = document.createElement("div");
  overlay.className = "preview-count";
  overlay.innerHTML = "<div><p>The big reveal</p><b id=\"preview-num\">5</b></div>";
  document.body.appendChild(overlay);
  renderAnalyzerChrome();
  for (let n = 5; n >= 1; n--) {
    const el = $("#preview-num", overlay);
    if (el) { el.textContent = n; el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }
    await wait(1000);
  }
  overlay.remove();
  FX.burst(0.5, 0.4, true);
  renderEnvelope();
  renderAnalyzerChrome();
}
async function resetSession() {
  try { await api("/api/surprise/analyze", { method: "DELETE" }); } catch (e) { /* offline */ }
  state.analyzer = false; state.analyzerOpen = false; state.simulating = null;
  Music.pause();
  renderAnalyzerChrome();
  runGate();
}
async function exitAnalyzer() {
  try { await api("/api/surprise/analyze", { method: "DELETE" }); } catch (e) { /* offline */ }
  state.analyzer = false; state.analyzerOpen = false; state.simulating = null;
  Music.pause();
  renderAnalyzerChrome();
  runGate();
}

/* ---------------- view routing + chrome ---------------- */
function showView(view, isSimulation) {
  clearInterval(countdownTimer);
  stopMic();
  if (!isSimulation) state.simulating = null;
  if (view === "countdown") renderCountdown();
  else if (view === "outside") renderOutside();
  else if (view === "device") renderDevice();
  else if (view === "geoerror") renderGeoError();
  else renderEnvelope();
  renderAnalyzerChrome();
}
let lastScrollY = 0;
window.addEventListener("scroll", () => {
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const bar = $("#progress");
  if (bar) bar.style.width = (max > 0 ? Math.min(100, y / max * 100) : 0) + "%";
  const mini = $("#mini");
  if (mini && state.view === "experience") {
    // tuck the mini player away while scrolling down through content,
    // bring it back on scroll up or near chapter ends
    mini.classList.toggle("hidden", y > lastScrollY + 4 && y > 240);
  }
  lastScrollY = y;
}, { passive: true });
window.addEventListener("pointermove", (e) => {
  if (reducedMotion() || state.view !== "experience") return;
  const dx = (e.clientX / window.innerWidth - 0.5) * 14;
  const dy = (e.clientY / window.innerHeight - 0.5) * 10;
  const aurora = $(".aurora");
  if (aurora) aurora.style.translate = dx + "px " + dy + "px";
}, { passive: true });
document.addEventListener("keydown", (e) => {
  const lb = $("#lightbox");
  if (lb && !lb.hidden) {
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowRight") stepLightbox(1);
    else if (e.key === "ArrowLeft") stepLightbox(-1);
    return;
  }
  if (e.key === "Escape") { closeOwnerModal(); return; }
  if (state.view !== "experience") return;
  if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); gotoChapter(Math.min(7, state.chapter + 1)); }
  else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); gotoChapter(Math.max(0, state.chapter - 1)); }
});
window.addEventListener("resize", () => { if (state.analyzerOpen) renderAnalyzerChrome(); }, { passive: true });

/* ---------------- boot ---------------- */
document.title = "A Little Surprise ♡"; // stays discreet, even in analyzer preview
runGate();
