/* Ancient Pathways — Leila & Flappy Interactive Explorer Passport App */
(() => {
  const DATA = window.PASSPORT_DATA;
  const SFX = window.PassportSFX;
  const STAMPS = window.PassportStamps;
  const CERT = window.PassportCertificate;
  const STORAGE_KEY = "ancient_pathways_passport_v1";

  const DEFAULT_STATE = () => ({
    explorerName: "",
    stamps: {},          // { [epId]: "YYYY-MM-DD" }
    bustedMyths: {},     // { [epId]: true }
    completedLabs: {},   // { [epId]: true }
    labChecks: {},       // { [epId]: { [idx]: true } }
    stars: 0,
    activeSeasonFilter: "all",
    activeCardFilter: "all",
    activeTab: "map",
    seenWelcome: false,
    // --- v4 additive fields (optional; legacy saves simply lack them) ---
    questProgress: {},   // { [epId]: { visited: true, lastStep: "explore"|"quiz"|"lab", stepsSeen: { explore: true, ... } } }
    lastQuest: null,     // { civId, step }
    activityDays: [],    // ["YYYY-MM-DD", ...] local days with learning activity (for streak)
  });

  const STEP_ORDER = ["explore", "quiz", "lab"];
  const STEP_NAMES = { explore: "Explore & Bust Myth", quiz: "Stamp Quiz", lab: "STEM Lab" };
  const STATUS_META = {
    done: { icon: "✓", label: "Completed", cls: "st-done" },
    progress: { icon: "▶", label: "In Progress", cls: "st-progress" },
    new: { icon: "○", label: "Not Started", cls: "st-new" },
  };

  // Discovery filters are UI-only (not saved), so saved state stays untouched.
  let questStatusFilter = "all";
  let questSearch = "";
  let vaultStatusFilter = "all";
  let vaultSearch = "";

  let state = loadState();
  let currentCiv = null;
  let currentSubtab = "explore";
  let quizState = null;
  let flyAnimId = null;
  let activeVoiceAudio = null;
  let activeVoiceBtn = null;
  let activeVoiceDefaultHtml = "";

  function stopVoiceClip() {
    if (activeVoiceAudio) {
      try {
        activeVoiceAudio.pause();
        activeVoiceAudio.currentTime = 0;
      } catch (_) {}
      activeVoiceAudio = null;
    }
    if (activeVoiceBtn) {
      activeVoiceBtn.classList.remove("playing");
      if (activeVoiceDefaultHtml) activeVoiceBtn.innerHTML = activeVoiceDefaultHtml;
      activeVoiceBtn = null;
      activeVoiceDefaultHtml = "";
    }
  }

  function playVoiceClip(src, btnEl) {
    if (!src) return;
    if (activeVoiceBtn === btnEl && activeVoiceAudio) {
      stopVoiceClip();
      return;
    }
    stopVoiceClip();
    if (SFX.isMuted()) {
      SFX.toggleMute();
      updateHUD();
    }
    const audio = new Audio(src);
    activeVoiceAudio = audio;
    activeVoiceBtn = btnEl;
    activeVoiceDefaultHtml = btnEl ? btnEl.innerHTML : "";
    if (btnEl) {
      btnEl.classList.add("playing");
      btnEl.innerHTML = "⏸ Stop Voice";
    }
    audio.addEventListener("ended", stopVoiceClip);
    audio.addEventListener("error", stopVoiceClip);
    audio.play().catch(stopVoiceClip);
  }

  function normalizeState(st) {
    // Safe fallbacks for legacy saves or hand-edited data.
    const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
    for (const k of ["stamps", "bustedMyths", "completedLabs", "labChecks", "questProgress"]) {
      if (!isObj(st[k])) st[k] = {};
    }
    if (!Array.isArray(st.activityDays)) st.activityDays = [];
    if (st.lastQuest && (!isObj(st.lastQuest) || !DATA.civilizations.some((c) => c.id === st.lastQuest.civId))) {
      st.lastQuest = null;
    }
    if (st.lastQuest && !STEP_ORDER.includes(st.lastQuest.step)) st.lastQuest.step = "explore";
    return st;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return normalizeState(DEFAULT_STATE());
      const parsed = JSON.parse(raw);
      return normalizeState(Object.assign(DEFAULT_STATE(), parsed && typeof parsed === "object" ? parsed : {}));
    } catch (_) {
      return normalizeState(DEFAULT_STATE());
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function localISO(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function markActivityToday() {
    const t = localISO();
    if (!state.activityDays.includes(t)) {
      state.activityDays.push(t);
      if (state.activityDays.length > 400) state.activityDays = state.activityDays.slice(-400);
    }
  }

  /* ===== QUEST STATUS (Green / Blue / Gray) ===== */
  function civById(id) {
    return DATA.civilizations.find((c) => c.id === id) || null;
  }

  function progressOf(civId) {
    const p = state.questProgress[civId];
    return p && typeof p === "object" ? p : null;
  }

  function hasStarted(civ) {
    if (progressOf(civ.id)) return true;
    if (state.bustedMyths[civ.id] || state.completedLabs[civ.id]) return true;
    const checks = state.labChecks[civ.id];
    return Boolean(checks && typeof checks === "object" && Object.values(checks).some(Boolean));
  }

  function recommendedNextCiv() {
    return DATA.civilizations.find((c) => !state.stamps[c.id]) || null;
  }

  function questStatus(civ) {
    if (state.stamps[civ.id]) return "done";
    if (hasStarted(civ)) return "progress";
    const next = recommendedNextCiv();
    if (next && next.id === civ.id) return "progress";
    return "new";
  }

  function isUpNextOnly(civ) {
    const next = recommendedNextCiv();
    return !state.stamps[civ.id] && !hasStarted(civ) && next && next.id === civ.id;
  }

  function questStep(civ) {
    const p = progressOf(civ.id);
    if (p && STEP_ORDER.includes(p.lastStep)) return p.lastStep;
    if (state.stamps[civ.id]) return "lab";
    if (state.bustedMyths[civ.id]) return "quiz";
    return "explore";
  }

  function stepNumber(step) {
    return STEP_ORDER.indexOf(step) + 1;
  }

  function stepDone(civ, step) {
    if (step === "explore") return Boolean(state.bustedMyths[civ.id] || state.stamps[civ.id]);
    if (step === "quiz") return Boolean(state.stamps[civ.id]);
    if (step === "lab") return Boolean(state.completedLabs[civ.id]);
    return false;
  }

  function recordQuestVisit(civ, step) {
    if (!civ) return;
    const safeStep = STEP_ORDER.includes(step) ? step : "explore";
    const prev = progressOf(civ.id) || {};
    const stepsSeen = prev.stepsSeen && typeof prev.stepsSeen === "object" ? prev.stepsSeen : {};
    stepsSeen[safeStep] = true;
    state.questProgress[civ.id] = Object.assign({}, prev, { visited: true, lastStep: safeStep, stepsSeen });
    state.lastQuest = { civId: civ.id, step: safeStep };
    markActivityToday();
    saveState();
  }

  function statusBadgeHtml(status, extraCls = "", labelOverride = null) {
    const m = STATUS_META[status];
    return `<span class="status-badge ${m.cls} ${extraCls}"><span class="status-icon" aria-hidden="true">${m.icon}</span>${labelOverride || m.label}</span>`;
  }

  function streakDays() {
    const days = new Set([...(state.activityDays || [])]);
    // Stamp dates are stored as UTC ISO dates by earlier versions; accept both.
    Object.values(state.stamps || {}).forEach((d) => {
      if (typeof d === "string") days.add(d);
    });
    const cursor = new Date();
    if (!days.has(localISO(cursor)) && !days.has(cursor.toISOString().slice(0, 10))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    let streak = 0;
    for (let i = 0; i < 400; i++) {
      if (days.has(localISO(cursor)) || days.has(cursor.toISOString().slice(0, 10))) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else break;
    }
    return streak;
  }

  function stampsToday() {
    const local = localISO();
    const utc = todayISO();
    return Object.values(state.stamps || {}).filter((d) => d === local || d === utc).length;
  }

  function continueTarget() {
    const last = state.lastQuest && civById(state.lastQuest.civId);
    if (last && !state.stamps[last.id]) {
      return { civ: last, step: STEP_ORDER.includes(state.lastQuest.step) ? state.lastQuest.step : questStep(last), mode: "resume" };
    }
    // Prefer a started-but-unfinished quest if the last one is already stamped.
    const started = DATA.civilizations.find((c) => !state.stamps[c.id] && hasStarted(c));
    if (started) return { civ: started, step: questStep(started), mode: last ? "resume" : "resume" };
    const next = recommendedNextCiv();
    if (next) return { civ: next, step: questStep(next) === "explore" ? "explore" : questStep(next), mode: hasStarted(next) ? "resume" : "next" };
    if (last) return { civ: last, step: state.lastQuest.step || "explore", mode: "done" };
    return { civ: DATA.civilizations[0], step: "explore", mode: "done" };
  }

  function renderSessionBar() {
    const bar = document.getElementById("session-bar");
    if (!bar) return;
    const t = continueTarget();
    const civ = t.civ;
    const n = stepNumber(t.step);
    const total = DATA.civilizations.length;
    const count = stampCount();
    const kicker = document.getElementById("session-kicker");
    const title = document.getElementById("session-title");
    const stepEl = document.getElementById("session-step");
    const btn = document.getElementById("btn-continue-quest");

    if (count === total) {
      kicker.textContent = "ALL QUESTS COMPLETE!";
      title.textContent = "You're a Master Time-Traveler! 🎉";
      stepEl.textContent = `Revisit ${civ.name} • Step ${n} of 3`;
      btn.textContent = "Revisit Quest →";
    } else if (t.mode === "resume") {
      kicker.textContent = "PICK UP WHERE YOU LEFT OFF";
      title.textContent = `${civ.name} (${civ.era})`;
      stepEl.textContent = `▶ Step ${n} of 3: ${STEP_NAMES[t.step]}`;
      btn.textContent = "Continue Quest →";
    } else {
      kicker.textContent = count === 0 ? "START YOUR FIRST QUEST" : "YOUR NEXT QUEST";
      title.textContent = `${civ.name} (${civ.era})`;
      stepEl.textContent = `▶ Step ${n} of 3: ${STEP_NAMES[t.step]}`;
      btn.textContent = count === 0 ? "Start Quest →" : "Continue Quest →";
    }
    btn.dataset.civ = civ.id;
    btn.dataset.step = t.step;

    const goal = 1;
    const today = Math.min(stampsToday(), goal);
    document.getElementById("session-goal").textContent =
      stampsToday() >= goal ? `✓ Today: ${stampsToday()} of ${goal} quest goal done!` : `Today: ${today} of ${goal} quest goal`;
    const streak = streakDays();
    document.getElementById("session-streak").textContent = `🔥 ${streak} day streak`;
    document.getElementById("session-total").textContent = `${count} of ${total} stamps`;

    document.querySelectorAll("#session-steps .session-step-dot").forEach((dot) => {
      const i = Number(dot.dataset.step);
      const st = STEP_ORDER[i - 1];
      dot.classList.toggle("filled", stepDone(civ, st));
      dot.classList.toggle("current", i === n && !stepDone(civ, st));
    });
  }

  function renderExpStepTrack() {
    const track = document.getElementById("exp-step-track");
    if (!track || !currentCiv) return;
    const civ = currentCiv;
    track.innerHTML = STEP_ORDER.map((st, i) => {
      const done = stepDone(civ, st);
      const cur = st === currentSubtab;
      return `<span class="exp-step-chip${done ? " filled" : ""}${cur ? " current" : ""}"><span class="status-icon" aria-hidden="true">${done ? "✓" : i + 1}</span>Step ${i + 1}: ${STEP_NAMES[st]}</span>`;
    }).join("");
  }

  function getRank(stampCount) {
    let best = DATA.ranks[0];
    for (const r of DATA.ranks) {
      if (stampCount >= r.minStamps) best = r;
    }
    return best;
  }

  function stampCount() {
    return Object.keys(state.stamps).length;
  }

  function addStars(n) {
    state.stars += n;
    saveState();
    updateHUD();
  }

  /* ===== CONFETTI ENGINE ===== */
  function launchConfetti(durationMs = 2200) {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    const colors = ["#f4be4a", "#5ce0d2", "#d94b43", "#2c9f68", "#4fb3ff", "#fffdf5"];
    const pieces = Array.from({ length: 110 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 200,
      w: 8 + Math.random() * 10,
      h: 6 + Math.random() * 8,
      vx: -3 + Math.random() * 6,
      vy: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vr: -0.15 + Math.random() * 0.3,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    const start = performance.now();
    function tick(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const alpha = Math.max(0, 1 - elapsed / durationMs);
      ctx.globalAlpha = alpha;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (elapsed < durationMs) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1;
      }
    }
    requestAnimationFrame(tick);
  }


  /* ===== BACKUP & SYNC (APP1 Sync Code + .json backup) ===== */
  const SYNC_PREFIX = "APP1:";
  const KNOWN_STATE_KEYS = [
    "explorerName", "stamps", "bustedMyths", "completedLabs", "labChecks", "stars",
    "activeSeasonFilter", "activeCardFilter", "activeTab", "seenWelcome",
    "questProgress", "lastQuest", "activityDays",
  ];

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }

  function buildSyncCode() {
    return SYNC_PREFIX + utf8ToBase64(JSON.stringify(state));
  }

  function backupFileName() {
    return `explorer-passport-backup-${localISO()}.json`;
  }

  // Returns { ok: true, data } or { ok: false, message }. Never touches saved progress.
  function parseBackupText(text) {
    const friendly = "Hmm, that doesn't look like an Explorer Passport backup. Check you copied the whole Sync Code (it starts with APP1:) or picked the right .json file. Your progress is safe and unchanged. 🧭";
    let raw = String(text || "").trim();
    if (!raw) return { ok: false, message: "Paste a Sync Code or choose a .json backup first. Your progress is unchanged." };
    if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1).trim();
    let jsonText = raw;
    if (/^APP1:/i.test(raw)) {
      const body = raw.slice(5).replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
      try {
        jsonText = base64ToUtf8(body + "=".repeat((4 - (body.length % 4)) % 4));
      } catch (_) {
        return { ok: false, message: friendly };
      }
    } else if (!raw.startsWith("{")) {
      return { ok: false, message: friendly };
    }
    let data;
    try {
      data = JSON.parse(jsonText);
    } catch (_) {
      return { ok: false, message: friendly };
    }
    // Accept a wrapped file { app, state } as well as the plain state object.
    if (data && typeof data === "object" && !Array.isArray(data) && data.state && typeof data.state === "object" && !Array.isArray(data.state)) {
      data = data.state;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, message: friendly };
    if (!KNOWN_STATE_KEYS.some((k) => Object.prototype.hasOwnProperty.call(data, k))) return { ok: false, message: friendly };
    const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
    if ("explorerName" in data && typeof data.explorerName !== "string") return { ok: false, message: friendly };
    if ("stars" in data && !(typeof data.stars === "number" && Number.isFinite(data.stars) && data.stars >= 0)) return { ok: false, message: friendly };
    for (const k of ["stamps", "bustedMyths", "completedLabs", "labChecks", "questProgress"]) {
      if (k in data && !isObj(data[k])) return { ok: false, message: friendly };
    }
    if ("activityDays" in data && !Array.isArray(data.activityDays)) return { ok: false, message: friendly };
    if ("lastQuest" in data && data.lastQuest !== null && !isObj(data.lastQuest)) return { ok: false, message: friendly };
    if (isObj(data.stamps)) {
      const ids = new Set(DATA.civilizations.map((c) => c.id));
      for (const [id, v] of Object.entries(data.stamps)) {
        if (!ids.has(id) || typeof v !== "string") return { ok: false, message: friendly };
      }
    }
    return { ok: true, data };
  }

  function setSyncStatus(msg, kind) {
    const el = document.getElementById("sync-status");
    el.textContent = msg || "";
    el.classList.toggle("ok", kind === "ok");
    el.classList.toggle("err", kind === "err");
  }

  function refreshSyncOutput() {
    document.getElementById("sync-code-out").value = buildSyncCode();
  }

  function openSyncModal() {
    SFX.playClick();
    refreshSyncOutput();
    document.getElementById("sync-code-in").value = "";
    document.getElementById("sync-file-input").value = "";
    setSyncStatus("", "");
    document.getElementById("sync-modal").hidden = false;
    document.body.style.overflow = "hidden";
    document.getElementById("btn-copy-sync").focus();
  }

  function closeSyncModal() {
    document.getElementById("sync-modal").hidden = true;
    if (document.getElementById("expedition-modal").hidden) document.body.style.overflow = "";
  }

  function applyBackup(data) {
    const restored = normalizeState(Object.assign(DEFAULT_STATE(), data));
    if (typeof restored.stars !== "number") restored.stars = 0;
    if (typeof restored.explorerName !== "string") restored.explorerName = "";
    state = restored;
    saveState();
    questStatusFilter = "all";
    vaultStatusFilter = "all";
    updateHUD();
    renderWorldMap();
    renderStampBook();
    renderHeroCards();
    renderCertificateTab();
    renderSessionBar();
    const tabs = ["map", "stamps", "games", "cards", "certificate"];
    const tab = tabs.includes(state.activeTab) ? state.activeTab : "map";
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".tab-panel").forEach((pn) => pn.classList.toggle("active", pn.id === `tab-${tab}`));
    refreshSyncOutput();
  }

  function restoreFromText(text, sourceLabel) {
    const res = parseBackupText(text);
    if (!res.ok) {
      setSyncStatus(res.message, "err");
      SFX.playWrong();
      return false;
    }
    applyBackup(res.data);
    const n = stampCount();
    setSyncStatus(`✅ Restored from ${sourceLabel}! ${state.explorerName || "Young Explorer"} has ${n} of ${DATA.civilizations.length} stamps and ${state.stars.toLocaleString()} stars.`, "ok");
    SFX.playFanfare();
    launchConfetti(1400);
    return true;
  }

  async function copySyncCode() {
    const out = document.getElementById("sync-code-out");
    const btn = document.getElementById("btn-copy-sync");
    refreshSyncOutput();
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(out.value);
        copied = true;
      }
    } catch (_) {}
    if (!copied) {
      try {
        out.focus();
        out.select();
        out.setSelectionRange(0, out.value.length);
        copied = document.execCommand("copy");
      } catch (_) {}
    }
    if (copied) {
      btn.textContent = "✅ Copied!";
      setSyncStatus("Copied! Paste it into Save & Sync on the other device.", "ok");
      SFX.playChime();
      setTimeout(() => { btn.textContent = "📋 Copy Sync Code"; }, 2200);
    } else {
      setSyncStatus("Couldn't copy automatically — the code is selected, so copy it with Ctrl+C or long-press → Copy.", "err");
    }
  }

  function downloadBackup() {
    try {
      const payload = JSON.stringify(
        { app: "ancient-pathways-passport", schema: "APP1", storageKey: STORAGE_KEY, exportedAt: new Date().toISOString(), state },
        null,
        2
      );
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = backupFileName();
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setSyncStatus(`⬇️ Saved ${backupFileName()} to your downloads.`, "ok");
      SFX.playChime();
    } catch (_) {
      setSyncStatus("Couldn't download the file. Use Copy Sync Code instead.", "err");
    }
  }

  /* ===== HUD & NAVIGATION ===== */
  function updateHUD() {
    const count = stampCount();
    const rank = getRank(count);
    document.getElementById("hud-explorer-name").textContent = state.explorerName || "Young Explorer";
    document.getElementById("hud-rank-title").textContent = rank.title;
    document.getElementById("hud-stamp-count").textContent = `${count} / ${DATA.civilizations.length}`;
    document.getElementById("hud-star-count").textContent = state.stars.toLocaleString();
    document.getElementById("header-progress-fill").style.width = `${(count / DATA.civilizations.length) * 100}%`;
    document.getElementById("sound-icon").textContent = SFX.isMuted() ? "🔇" : "🔊";

    const nextCiv = DATA.civilizations.find((c) => !state.stamps[c.id]) || DATA.civilizations[0];
    document.getElementById("next-stop-label").textContent =
      count === DATA.civilizations.length
        ? "All 15 Civilizations Complete! Visit Your Certificate 🎉"
        : `${nextCiv.name} (${nextCiv.era})`;
    document.getElementById("btn-fly-next").textContent =
      count === DATA.civilizations.length ? "View Certificate 🎓" : "Fly There Now! ✈️";
    renderSessionBar();
  }

  function switchTab(tab) {
    SFX.playClick();
    state.activeTab = tab;
    saveState();
    document.querySelectorAll(".nav-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tab}`);
    });
    if (tab === "stamps") renderStampBook();
    if (tab === "cards") renderHeroCards();
    if (tab === "certificate") renderCertificateTab();
    if (tab === "map") renderWorldMap();
    renderSessionBar();
  }

  /* ===== TAB 1: WORLD ATLAS ===== */
  function renderWorldMap() {
    const pinsLayer = document.getElementById("atlas-pins-layer");
    const strip = document.getElementById("map-civ-strip");
    const filter = state.activeSeasonFilter;

    document.querySelectorAll("#map-season-filters .pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.season === filter);
    });

    const [ox, oy] = DATA.brand.originXY;
    const beacon = document.getElementById("origin-beacon");
    beacon.setAttribute("cx", String(ox * 1000));
    beacon.setAttribute("cy", String(oy * 562.5));
    const originTag = document.getElementById("origin-tag");
    originTag.style.left = `${ox * 100}%`;
    originTag.style.top = `${oy * 100}%`;

    pinsLayer.innerHTML = "";
    strip.innerHTML = "";

    const q = questSearch.trim().toLowerCase();
    const counts = { all: 0, progress: 0, done: 0, new: 0 };
    let shown = 0;

    DATA.civilizations.forEach((civ) => {
      const inSeason = filter === "all" || String(civ.season) === filter;
      const stamped = Boolean(state.stamps[civ.id]);
      const status = questStatus(civ);
      const meta = STATUS_META[status];
      const label = isUpNextOnly(civ) ? "Up Next" : meta.label;
      const matchesSearch = !q || questSearchText(civ).includes(q);
      const matchesStatus = questStatusFilter === "all" || questStatusFilter === status;
      const visible = inSeason && matchesSearch;
      const cardVisible = visible && matchesStatus;

      if (inSeason) {
        counts.all += 1;
        counts[status] += 1;
      }

      const pin = document.createElement("button");
      pin.className = `map-pin status-${status}${stamped ? " stamped" : ""}${visible && matchesStatus ? "" : " dimmed"}`;
      pin.style.left = `${civ.xy[0] * 100}%`;
      pin.style.top = `${civ.xy[1] * 100}%`;
      pin.style.setProperty("--pin-color", civ.color);
      pin.dataset.ep = civ.id;
      pin.dataset.status = status;
      pin.setAttribute("aria-label", `${civ.name}, ${civ.era} (${label})`);
      pin.innerHTML = `${stamped ? "✓" : civ.order}${stamped ? "" : `<span class="pin-status-mark ${meta.cls}" aria-hidden="true">${meta.icon}</span>`}<span class="pin-tooltip">${civ.name} • ${civ.era} • ${meta.icon} ${label}</span>`;
      pin.addEventListener("click", () => flyToAndOpen(civ));
      pinsLayer.appendChild(pin);

      if (!cardVisible) return;
      shown += 1;
      const step = questStep(civ);
      const card = document.createElement("button");
      card.className = `civ-mini-card status-${status}${stamped ? " stamped" : ""}`;
      card.dataset.status = status;
      card.dataset.ep = civ.id;
      card.style.setProperty("--civ-color", civ.color);
      card.setAttribute("aria-label", `${civ.name}, ${civ.era}: ${label}`);
      card.innerHTML = `
        <div class="civ-mini-thumb">
          <img src="${civ.plate}" alt="${civ.name}" loading="lazy">
          <span class="civ-mini-badge">${civ.code} • ${civ.era}</span>
          ${statusBadgeHtml(status, "civ-status-badge", label)}
        </div>
        <div class="civ-mini-body">
          <h3>${civ.name}</h3>
          <p>${civ.guest} • ${civ.region}</p>
          ${status === "progress" && hasStarted(civ) ? `<div class="civ-mini-step">▶ Step ${stepNumber(step)} of 3: ${STEP_NAMES[step]}</div>` : ""}
        </div>
      `;
      card.addEventListener("click", () => flyToAndOpen(civ));
      strip.appendChild(card);
    });

    document.querySelectorAll("#quest-discovery .chip").forEach((chip) => {
      const on = chip.dataset.status === questStatusFilter;
      chip.classList.toggle("active", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
      const c = chip.querySelector(".chip-count");
      if (c) c.textContent = String(counts[chip.dataset.status] ?? 0);
    });
    const empty = document.getElementById("quest-empty");
    if (empty) empty.hidden = shown !== 0;
  }

  function questSearchText(civ) {
    return [
      civ.name, civ.region, civ.era, civ.code, civ.guest, civ.role, `season ${civ.season}`,
      civ.myth && civ.myth.claim, civ.lab && civ.lab.title, ...(civ.vocab || []),
    ].filter(Boolean).join(" ").toLowerCase();
  }

  function flyToAndOpen(civ) {
    SFX.playChime();
    if (flyAnimId) cancelAnimationFrame(flyAnimId);

    const [ox, oy] = DATA.brand.originXY;
    const [tx, ty] = civ.xy;
    const midX = (ox + tx) / 2;
    const dist = Math.hypot(tx - ox, ty - oy);
    const midY = Math.min(oy, ty) - Math.max(0.08, dist * 0.32);

    const arcD = `M ${ox * 1000} ${oy * 562.5} Q ${midX * 1000} ${midY * 562.5} ${tx * 1000} ${ty * 562.5}`;
    const arcPath = document.getElementById("flight-arc-path");
    const arcShadow = document.getElementById("flight-arc-shadow");
    arcPath.setAttribute("d", arcD);
    arcShadow.setAttribute("d", arcD);
    arcPath.setAttribute("stroke", civ.color);
    arcPath.style.opacity = "1";
    arcShadow.style.opacity = "1";

    const flappy = document.getElementById("flying-flappy");
    flappy.style.opacity = "1";

    const duration = 640;
    const start = performance.now();

    function step(now) {
      const raw = Math.min(1, (now - start) / duration);
      const t = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      const u = 1 - t;
      const x = u * u * ox + 2 * u * t * midX + t * t * tx;
      const y = u * u * oy + 2 * u * t * midY + t * t * ty;
      const dx = 2 * u * (midX - ox) + 2 * t * (tx - midX);
      const dy = 2 * u * (midY - oy) + 2 * t * (ty - midY);
      const flip = dx < 0 ? -1 : 1;
      const angle = Math.max(-22, Math.min(22, (dy / (Math.abs(dx) + 0.08)) * 18));

      flappy.style.left = `${x * 100}%`;
      flappy.style.top = `${y * 100}%`;
      flappy.style.transform = `translate(-50%, -50%) scaleX(${flip}) rotate(${angle}deg)`;

      if (raw < 1) {
        flyAnimId = requestAnimationFrame(step);
      } else {
        flyAnimId = null;
        openExpedition(civ, "explore");
        setTimeout(() => {
          flappy.style.opacity = "0";
          arcPath.style.opacity = "0";
          arcShadow.style.opacity = "0";
        }, 350);
      }
    }
    flyAnimId = requestAnimationFrame(step);
  }

  /* ===== EXPEDITION MODAL ===== */
  function openExpedition(civ, subtab = "explore") {
    currentCiv = civ;
    currentSubtab = subtab;
    quizState = { idx: 0, score: 0, answered: false, picked: null, finished: false };

    const modal = document.getElementById("expedition-modal");
    document.getElementById("exp-plate-img").src = civ.plate;
    document.getElementById("exp-plate-img").alt = civ.name;
    document.getElementById("exp-mentor-img").src = civ.portrait;
    document.getElementById("exp-mentor-img").alt = civ.guest;
    document.getElementById("exp-title").textContent = civ.name;
    document.getElementById("exp-region").textContent = `${civ.region} • Mentor: ${civ.guest}`;

    renderExpeditionPills();
    renderExpeditionSubtabs();
    renderExpeditionBody();
    recordQuestVisit(civ, currentSubtab);
    renderExpStepTrack();
    renderSessionBar();

    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeExpedition() {
    stopVoiceClip();
    document.getElementById("expedition-modal").hidden = true;
    document.body.style.overflow = "";
    currentCiv = null;
    renderWorldMap();
    if (state.activeTab === "stamps") renderStampBook();
    if (state.activeTab === "cards") renderHeroCards();
    renderSessionBar();
  }

  function renderExpeditionPills() {
    if (!currentCiv) return;
    const stamped = Boolean(state.stamps[currentCiv.id]);
    document.getElementById("exp-pills").innerHTML = `
      <span class="exp-pill gold">${currentCiv.code}</span>
      <span class="exp-pill">${currentCiv.era}</span>
      <span class="exp-pill">Season ${currentCiv.season}</span>
      ${stamped ? '<span class="exp-pill green">✓ Stamp Earned!</span>' : ""}
    `;
  }

  function renderExpeditionSubtabs() {
    document.querySelectorAll(".exp-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.subtab === currentSubtab);
    });
  }

  function renderExpeditionBody() {
    if (!currentCiv) return;
    renderExpStepTrack();
    const body = document.getElementById("exp-body");
    const civ = currentCiv;

    if (currentSubtab === "explore") {
      const busted = Boolean(state.bustedMyths[civ.id]);
      const statsHtml = civ.stats
        .map((s) => `<div class="stat-row"><span class="stat-figure">${s.figure}</span><span class="stat-label">${s.label}</span></div>`)
        .join("");
      const vocabHtml = civ.vocab.map((v) => `<span class="vocab-chip">${v}</span>`).join("");

      body.innerHTML = `
        ${
          civ.voice && civ.voice.mentor
            ? `<div class="mentor-voice-bar">
                <button id="btn-play-mentor" class="voice-btn" type="button">🎙️ Hear ${civ.guest} Speak!</button>
                <p class="mentor-voice-quote">“${civ.voice.mentorLine || civ.quote}”</p>
              </div>`
            : ""
        }

        <div class="myth-card${busted ? " busted" : ""}" id="exp-myth-card">
          <span class="myth-kicker">${busted ? "REAL ENGINEERING TRUTH" : "HOLLYWOOD SAYS..."}</span>
          <p class="myth-claim">“${civ.myth.claim}”</p>
          ${
            busted
              ? `<div class="myth-stamp-badge stamp-animate">MYTH ${civ.myth.verdict}!</div>
                 <p class="myth-truth">${civ.myth.truth}</p>`
              : `<button id="btn-bust-myth" class="btn-coral-sm" style="font-size:1rem; padding:12px 22px;">💥 Tap to Bust This Myth! (+15 Stars)</button>`
          }
        </div>

        <div class="explore-split">
          <div class="cutaway-card">
            <img src="${civ.cutaway}" alt="How ${civ.name} engineering really worked">
            <div class="cutaway-caption">HOW IT REALLY WORKED • ${civ.name.toUpperCase()}</div>
          </div>
          <div class="stats-stack">
            ${statsHtml}
          </div>
        </div>

        <div class="vocab-chips">${vocabHtml}</div>

        <div class="flappy-note">
          <img src="assets/heroes/flappy.png" alt="Flappy">
          <div class="flappy-note-content">
            <p><strong>Flappy’s Field Note:</strong> “${civ.flappyNote}”</p>
            ${
              civ.voice && civ.voice.flappy
                ? `<button id="btn-play-flappy" class="voice-btn blue" type="button">🔊 Hear Flappy!</button>`
                : ""
            }
          </div>
        </div>

        <div style="margin-top:20px; display:flex; justify-content:flex-end;">
          <button id="btn-go-quiz" class="btn-gold">Take the 3-Question Stamp Quiz →</button>
        </div>
      `;

      const bustBtn = document.getElementById("btn-bust-myth");
      if (bustBtn) {
        bustBtn.addEventListener("click", () => {
          SFX.playStamp();
          if (!state.bustedMyths[civ.id]) {
            state.bustedMyths[civ.id] = true;
            markActivityToday();
            addStars(15);
          }
          renderExpeditionBody();
        });
      }
      const mentorBtn = document.getElementById("btn-play-mentor");
      if (mentorBtn && civ.voice && civ.voice.mentor) {
        mentorBtn.addEventListener("click", () => playVoiceClip(civ.voice.mentor, mentorBtn));
      }
      const flappyBtn = document.getElementById("btn-play-flappy");
      if (flappyBtn && civ.voice && civ.voice.flappy) {
        flappyBtn.addEventListener("click", () => playVoiceClip(civ.voice.flappy, flappyBtn));
      }
      document.getElementById("btn-go-quiz").addEventListener("click", () => {
        SFX.playClick();
        currentSubtab = "quiz";
        recordQuestVisit(civ, "quiz");
        renderExpeditionSubtabs();
        renderExpeditionBody();
      });
      return;
    }

    if (currentSubtab === "quiz") {
      if (quizState.finished) {
        const passed = quizState.score >= 2;
        const alreadyHad = Boolean(state.stamps[civ.id]);
        body.innerHTML = `
          <div class="quiz-summary">
            <div style="font-size:3rem;">${passed ? "🎉" : "🧭"}</div>
            <h3>${passed ? `You Scored ${quizState.score} / 3 — Stamp Earned!` : `You Scored ${quizState.score} / 3 — So Close!`}</h3>
            <p style="font-weight:700; color:var(--ink-muted); max-width:520px; margin:0 auto 18px;">
              ${
                passed
                  ? alreadyHad
                    ? `You aced ${civ.name} again! Your passport seal is shining bright.`
                    : `Congratulations! ${civ.name}'s official seal is now stamped in your book and ${civ.guest}'s Hero Card is unlocked!`
                  : `You only need 2 out of 3 right to earn the ${civ.name} stamp. Peek back at Explore or try again!`
              }
            </p>
            <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
              <button id="btn-retry-quiz" class="btn-teal">${passed ? "Replay Quiz" : "Try Again 🔄"}</button>
              <button id="btn-go-lab" class="btn-gold">Try the STEM Lab 🧪</button>
            </div>
          </div>
        `;
        document.getElementById("btn-retry-quiz").addEventListener("click", () => {
          quizState = { idx: 0, score: 0, answered: false, picked: null, finished: false };
          renderExpeditionBody();
        });
        document.getElementById("btn-go-lab").addEventListener("click", () => {
          currentSubtab = "lab";
          if (currentCiv) recordQuestVisit(currentCiv, "lab");
          renderExpeditionSubtabs();
          renderExpeditionBody();
        });
        return;
      }

      const item = civ.quiz[quizState.idx];
      const choicesHtml = item.choices
        .map((ch, i) => {
          let cls = "quiz-choice-btn";
          if (quizState.answered) {
            if (i === item.correctIndex) cls += " correct";
            else if (i === quizState.picked) cls += " wrong";
          }
          return `<button class="${cls}" data-idx="${i}" ${quizState.answered ? "disabled" : ""}>${String.fromCharCode(65 + i)}. ${ch}</button>`;
        })
        .join("");

      body.innerHTML = `
        <div class="quiz-box">
          <div class="quiz-progress">Question ${quizState.idx + 1} of 3  •  Score: ${quizState.score}  •  Need 2/3 to earn Stamp!</div>
          <h3 class="quiz-question">${item.q}</h3>
          <div class="quiz-choices">${choicesHtml}</div>
          ${
            quizState.answered
              ? `<div class="arena-feedback ${quizState.picked === item.correctIndex ? "good" : "oops"}">
                  ${quizState.picked === item.correctIndex ? "✅ Spot on! " : "💡 Good try! "}${item.explanation}
                </div>
                <div class="quiz-next-wrap">
                  <button id="btn-quiz-next" class="btn-gold">${quizState.idx < 2 ? "Next Question →" : "See Results! ✨"}</button>
                </div>`
              : ""
          }
        </div>
      `;

      body.querySelectorAll(".quiz-choice-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const picked = Number(btn.dataset.idx);
          quizState.answered = true;
          quizState.picked = picked;
          if (picked === item.correctIndex) {
            quizState.score += 1;
            SFX.playCorrect();
          } else {
            SFX.playWrong();
          }
          renderExpeditionBody();
        });
      });

      const nextBtn = document.getElementById("btn-quiz-next");
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          if (quizState.idx < 2) {
            quizState.idx += 1;
            quizState.answered = false;
            quizState.picked = null;
            renderExpeditionBody();
          } else {
            quizState.finished = true;
            if (quizState.score >= 2) {
              const isNew = !state.stamps[civ.id];
              if (isNew) {
                state.stamps[civ.id] = todayISO();
                markActivityToday();
                state.stars += 100;
                saveState();
                updateHUD();
                renderExpeditionPills();
                showCelebration(civ);
              } else {
                SFX.playFanfare();
              }
            }
            renderExpeditionBody();
          }
        });
      }
      return;
    }

    if (currentSubtab === "lab") {
      const checks = state.labChecks[civ.id] || {};
      const done = Boolean(state.completedLabs[civ.id]);
      const matHtml = civ.lab.materials
        .map(
          (m, idx) => `
          <label class="lab-check">
            <input type="checkbox" data-mat="${idx}" ${checks[idx] ? "checked" : ""}>
            <span>${m}</span>
          </label>`
        )
        .join("");
      const stepsHtml = civ.lab.steps.map((s) => `<li>${s}</li>`).join("");

      body.innerHTML = `
        <div class="lab-header">
          <div>
            <h3 style="margin:0; font-family:var(--font-display); font-size:1.4rem; color:var(--navy);">🧪 ${civ.lab.title}</h3>
            <p style="margin:4px 0 0; font-size:0.84rem; font-weight:700; color:var(--gold-dark);">${civ.standards}</p>
          </div>
          <button id="btn-complete-lab" class="${done ? "btn-teal" : "btn-gold"}">
            ${done ? "✓ Lab Completed!" : "I Did This Lab! (+50 Stars)"}
          </button>
        </div>
        <div class="lab-grid">
          <div class="lab-card">
            <h4>Materials Checklist</h4>
            ${matHtml}
          </div>
          <div class="lab-card">
            <h4>Step-by-Step Guide</h4>
            <ol class="lab-steps">${stepsHtml}</ol>
          </div>
        </div>
      `;

      body.querySelectorAll("input[data-mat]").forEach((cb) => {
        cb.addEventListener("change", () => {
          state.labChecks[civ.id] = state.labChecks[civ.id] || {};
          state.labChecks[civ.id][cb.dataset.mat] = cb.checked;
          if (cb.checked) markActivityToday();
          saveState();
          SFX.playClick();
        });
      });

      document.getElementById("btn-complete-lab").addEventListener("click", () => {
        if (!state.completedLabs[civ.id]) {
          state.completedLabs[civ.id] = true;
          markActivityToday();
          addStars(50);
          SFX.playFanfare();
          launchConfetti(1400);
        } else {
          state.completedLabs[civ.id] = false;
          saveState();
          SFX.playClick();
        }
        renderExpeditionBody();
      });
    }
  }

  function showCelebration(civ) {
    SFX.playStamp();
    setTimeout(() => SFX.playFanfare(), 220);
    launchConfetti(2600);
    document.getElementById("cel-stamp-slot").innerHTML = `<div class="stamp-animate">${STAMPS.renderSVG(civ, "cel", false)}</div>`;
    document.getElementById("cel-title").textContent = `${civ.name} Verified!`;
    document.getElementById("cel-subtitle").textContent = `Rank: ${getRank(stampCount()).title} (${stampCount()} / 15 stamps)`;
    document.getElementById("stamp-celebration").hidden = false;
  }

  /* ===== TAB 2: STAMP BOOK ===== */
  function renderStampBook() {
    const container = document.getElementById("passport-book-container");
    document.getElementById("stamp-book-badge").textContent = `${stampCount()} / ${DATA.civilizations.length} Verified`;

    const seasonTitles = {
      1: "Season 1 — Wonders of the Ancient World",
      2: "Season 2 — Empires, Seas & Cities",
      3: "Season 3 — Hidden Genius Across the Globe",
    };

    container.innerHTML = [1, 2, 3]
      .map((s) => {
        const list = DATA.civilizations.filter((c) => c.season === s);
        const earnedInSeason = list.filter((c) => state.stamps[c.id]).length;
        const slotsHtml = list
          .map((civ) => {
            const earnedDate = state.stamps[civ.id];
            if (earnedDate) {
              return `
                <button class="stamp-slot earned" data-ep="${civ.id}" style="--slot-color:${civ.color};">
                  ${STAMPS.renderSVG(civ, "book", true)}
                  <div class="stamp-slot-label">${civ.name}</div>
                  <div class="stamp-slot-date">Stamped ${earnedDate}</div>
                </button>`;
            }
            return `
              <button class="stamp-slot" data-ep="${civ.id}">
                <div class="stamp-slot-locked-icon">🧭</div>
                <div class="stamp-slot-label">${civ.name}</div>
                <div class="stamp-slot-date">${civ.era} • Tap to Explore!</div>
              </button>`;
          })
          .join("");

        return `
          <div class="passport-season-spread">
            <div class="spread-header">
              <h3 class="spread-title">${seasonTitles[s]}</h3>
              <span class="spread-count">${earnedInSeason} / ${list.length} Stamps</span>
            </div>
            <div class="stamp-grid">${slotsHtml}</div>
          </div>`;
      })
      .join("");

    container.querySelectorAll(".stamp-slot").forEach((slot) => {
      slot.addEventListener("click", () => {
        const civ = DATA.civilizations.find((c) => c.id === slot.dataset.ep);
        if (civ) openExpedition(civ, state.stamps[civ.id] ? "explore" : "quiz");
      });
    });
  }

  /* ===== TAB 3: MINI-GAMES ===== */
  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function startMiniGame(kind) {
    SFX.playClick();
    const arena = document.getElementById("game-arena");
    arena.hidden = false;
    arena.scrollIntoView({ behavior: "smooth", block: "nearest" });

    if (kind === "blitz") runMythBlitz(arena);
    if (kind === "timeline") runTimelineSorter(arena);
    if (kind === "engineer") runEngineerMatch(arena);
  }

  function runMythBlitz(arena) {
    const deck = shuffle(DATA.mythBlitz).slice(0, 6);
    let idx = 0;
    let score = 0;
    let streak = 0;
    let answered = null;

    function draw() {
      if (idx >= deck.length) {
        const earned = score * 15;
        addStars(earned);
        SFX.playFanfare();
        if (score >= 4) launchConfetti(1800);
        arena.innerHTML = `
          <div class="quiz-summary">
            <div style="font-size:3rem;">💥</div>
            <h3>Blitz Complete: ${score} / ${deck.length}!</h3>
            <p style="font-weight:700; color:var(--ink-muted);">You earned <strong>+${earned} Explorer Stars</strong> for busting Hollywood myths!</p>
            <div style="display:flex; gap:12px; justify-content:center; margin-top:16px;">
              <button class="btn-gold" id="blitz-replay">Play Again</button>
              <button class="btn-teal" id="arena-close">Pick Another Game</button>
            </div>
          </div>`;
        document.getElementById("blitz-replay").onclick = () => runMythBlitz(arena);
        document.getElementById("arena-close").onclick = () => { arena.hidden = true; };
        return;
      }
      const card = deck[idx];
      arena.innerHTML = `
        <div class="arena-top">
          <h3 class="arena-title">💥 Myth Buster Blitz</h3>
          <div class="arena-stats">
            <span class="arena-pill">Round ${idx + 1}/${deck.length}</span>
            <span class="arena-pill">Score: ${score}</span>
            <span class="arena-pill">Streak: 🔥 ${streak}</span>
          </div>
        </div>
        <div class="blitz-card">
          <div class="blitz-meta">${card.civ} • ${card.era}</div>
          <p class="blitz-statement">“${card.statement}”</p>
          <div class="blitz-btns">
            <button class="btn-myth" id="btn-ans-myth" ${answered !== null ? "disabled" : ""}>🚫 MYTH BUSTED!</button>
            <button class="btn-real" id="btn-ans-real" ${answered !== null ? "disabled" : ""}>✅ REAL HISTORY!</button>
          </div>
          ${
            answered !== null
              ? `<div class="arena-feedback ${answered ? "good" : "oops"}">
                  ${answered ? "Nice catch! " : "Plot twist! "}${card.explanation}
                </div>
                <div style="margin-top:16px;">
                  <button class="btn-gold" id="btn-blitz-next">${idx + 1 < deck.length ? "Next Card →" : "See Final Score"}</button>
                </div>`
              : ""
          }
        </div>
      `;

      const pick = (guessIsMyth) => {
        if (answered !== null) return;
        const ok = guessIsMyth === card.isMyth;
        answered = ok;
        if (ok) {
          score += 1;
          streak += 1;
          SFX.playCorrect();
        } else {
          streak = 0;
          SFX.playWrong();
        }
        draw();
      };
      document.getElementById("btn-ans-myth").onclick = () => pick(true);
      document.getElementById("btn-ans-real").onclick = () => pick(false);
      const nb = document.getElementById("btn-blitz-next");
      if (nb) {
        nb.onclick = () => {
          idx += 1;
          answered = null;
          draw();
        };
      }
    }
    draw();
  }

  function runTimelineSorter(arena) {
    const pool = shuffle(DATA.civilizations);
    const chosen = [];
    for (const c of pool) {
      if (chosen.every((x) => Math.abs(x.year - c.year) >= 120)) chosen.push(c);
      if (chosen.length === 4) break;
    }
    const sortedAnswer = chosen.slice().sort((a, b) => a.year - b.year);
    let order = [];
    let checked = false;

    function draw() {
      const itemsHtml = chosen
        .map((c) => {
          const pos = order.indexOf(c.id);
          let cls = "timeline-item";
          if (pos !== -1 && !checked) cls += " selected";
          if (checked) {
            cls += sortedAnswer[pos] && sortedAnswer[pos].id === c.id ? " correct" : " wrong";
          }
          return `
            <button class="${cls}" data-id="${c.id}">
              ${pos !== -1 ? `<span class="timeline-order-badge">${pos + 1}</span>` : ""}
              <img src="${c.plate}" alt="${c.name}">
              <div style="font-family:var(--font-display); font-weight:700; color:var(--navy);">${c.name}</div>
              <div style="font-size:0.82rem; font-weight:800; color:var(--gold-dark);">${checked ? c.era : "Tap to number"}</div>
            </button>`;
        })
        .join("");

      const allPicked = order.length === 4;
      let feedback = "";
      if (checked) {
        const rightCount = order.filter((id, i) => sortedAnswer[i].id === id).length;
        const seq = sortedAnswer.map((c) => `${c.name} (${c.era})`).join(" → ");
        feedback = `<div class="arena-feedback ${rightCount === 4 ? "good" : "oops"}">
          ${rightCount === 4 ? "🏆 PERFECT TIME JUMP! +60 Stars! " : `You got ${rightCount}/4 in the right slot! +${rightCount * 10} Stars. `}
          Correct order: <strong>${seq}</strong>
        </div>`;
      }

      arena.innerHTML = `
        <div class="arena-top">
          <h3 class="arena-title">⏳ Time-Hop Timeline Sorter</h3>
          <div class="arena-stats"><span class="arena-pill">Oldest (BCE) → Newest (CE)</span></div>
        </div>
        <div class="timeline-grid">${itemsHtml}</div>
        <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
          ${
            !checked
              ? `<button class="btn-teal" id="tl-clear">Clear Order</button>
                 <button class="btn-gold" id="tl-lock" ${allPicked ? "" : "disabled style='opacity:0.5; cursor:not-allowed;'"}>Lock Time Machine! (${order.length}/4)</button>`
              : `<button class="btn-gold" id="tl-replay">Sort 4 New Eras</button>
                 <button class="btn-teal" id="arena-close">Pick Another Game</button>`
          }
        </div>
        ${feedback}
      `;

      if (!checked) {
        arena.querySelectorAll(".timeline-item").forEach((btn) => {
          btn.onclick = () => {
            const id = btn.dataset.id;
            const at = order.indexOf(id);
            if (at !== -1) order.splice(at, 1);
            else if (order.length < 4) order.push(id);
            SFX.playClick();
            draw();
          };
        });
        document.getElementById("tl-clear").onclick = () => { order = []; draw(); };
        const lock = document.getElementById("tl-lock");
        if (allPicked) {
          lock.onclick = () => {
            checked = true;
            const rightCount = order.filter((id, i) => sortedAnswer[i].id === id).length;
            if (rightCount === 4) {
              addStars(60);
              SFX.playFanfare();
              launchConfetti(1800);
            } else {
              addStars(rightCount * 10);
              SFX.playCorrect();
            }
            draw();
          };
        }
      } else {
        document.getElementById("tl-replay").onclick = () => runTimelineSorter(arena);
        document.getElementById("arena-close").onclick = () => { arena.hidden = true; };
      }
    }
    draw();
  }

  function runEngineerMatch(arena) {
    const rounds = shuffle(DATA.civilizations).slice(0, 5);
    let idx = 0;
    let score = 0;
    let picked = null;
    let choices = [];

    function prepRound() {
      const target = rounds[idx];
      const others = shuffle(DATA.civilizations.filter((c) => c.id !== target.id)).slice(0, 3);
      choices = shuffle([target, ...others]);
      picked = null;
    }
    prepRound();

    function draw() {
      if (idx >= rounds.length) {
        const earned = score * 15;
        addStars(earned);
        SFX.playFanfare();
        if (score >= 4) launchConfetti(1800);
        arena.innerHTML = `
          <div class="quiz-summary">
            <div style="font-size:3rem;">🛠️</div>
            <h3>Engineer Match Complete: ${score} / ${rounds.length}!</h3>
            <p style="font-weight:700; color:var(--ink-muted);">You earned <strong>+${earned} Explorer Stars</strong>!</p>
            <div style="display:flex; gap:12px; justify-content:center; margin-top:16px;">
              <button class="btn-gold" id="eng-replay">Play Again</button>
              <button class="btn-teal" id="arena-close">Pick Another Game</button>
            </div>
          </div>`;
        document.getElementById("eng-replay").onclick = () => runEngineerMatch(arena);
        document.getElementById("arena-close").onclick = () => { arena.hidden = true; };
        return;
      }

      const target = rounds[idx];
      const clueStat = target.stats[0];
      const choicesHtml = choices
        .map((c) => {
          let cls = "engineer-choice-btn";
          if (picked !== null) {
            if (c.id === target.id) cls += " correct";
            else if (c.id === picked) cls += " wrong";
          }
          return `
            <button class="${cls}" data-id="${c.id}" ${picked !== null ? "disabled" : ""}>
              <img src="${c.portrait}" alt="${c.guest}">
              <div style="font-family:var(--font-display); font-weight:700; color:var(--navy);">${c.guest}</div>
              <div style="font-size:0.76rem; color:var(--ink-muted); font-weight:700;">${c.name}</div>
            </button>`;
        })
        .join("");

      arena.innerHTML = `
        <div class="arena-top">
          <h3 class="arena-title">🛠️ Who Built It?</h3>
          <div class="arena-stats">
            <span class="arena-pill">Round ${idx + 1}/${rounds.length}</span>
            <span class="arena-pill">Score: ${score}</span>
          </div>
        </div>
        <div class="blitz-card" style="max-width:780px;">
          <div class="blitz-meta">CLUE: ${target.era} • ${target.region}</div>
          <p class="blitz-statement">${clueStat ? `${clueStat.figure} — ${clueStat.label}` : target.lab.title}</p>
          <p style="margin:0; font-style:italic; color:#ffe6a2;">“${target.quote}”</p>
        </div>
        <div class="engineer-choices">${choicesHtml}</div>
        ${
          picked !== null
            ? `<div style="margin-top:18px; text-align:center;">
                <button class="btn-gold" id="eng-next">${idx + 1 < rounds.length ? "Next Clue →" : "See Final Score"}</button>
              </div>`
            : ""
        }
      `;

      arena.querySelectorAll(".engineer-choice-btn").forEach((btn) => {
        btn.onclick = () => {
          picked = btn.dataset.id;
          if (picked === target.id) {
            score += 1;
            SFX.playCorrect();
          } else {
            SFX.playWrong();
          }
          draw();
        };
      });
      const nb = document.getElementById("eng-next");
      if (nb) {
        nb.onclick = () => {
          idx += 1;
          if (idx < rounds.length) prepRound();
          draw();
        };
      }
    }
    draw();
  }

  /* ===== TAB 4: 17-HERO COLLECTOR CARDS ===== */
  function isCardUnlocked(card) {
    return card.epId === null || Boolean(state.stamps[card.epId]);
  }

  function cardStatus(card) {
    if (isCardUnlocked(card)) return "done";
    const civ = card.epId ? civById(card.epId) : null;
    if (civ && questStatus(civ) === "progress") return "progress";
    return "new";
  }

  function cardSearchText(card) {
    const civ = card.epId ? civById(card.epId) : null;
    return [card.name, card.region, card.era, card.role, civ && civ.name, civ && civ.code]
      .filter(Boolean).join(" ").toLowerCase();
  }

  function renderHeroCards() {
    const grid = document.getElementById("hero-cards-grid");
    const filter = state.activeCardFilter;

    document.querySelectorAll("#card-filters .pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.filter === filter);
    });

    const vq = vaultSearch.trim().toLowerCase();
    const vcounts = { all: 0, progress: 0, done: 0, new: 0 };
    const filtered = DATA.heroCards.filter((card) => {
      const unlocked = isCardUnlocked(card);
      if (filter === "unlocked" && !unlocked) return false;
      if (filter === "locked" && unlocked) return false;
      return true;
    }).filter((card) => {
      const status = cardStatus(card);
      vcounts.all += 1;
      vcounts[status] += 1;
      if (vaultStatusFilter !== "all" && vaultStatusFilter !== status) return false;
      if (vq && !cardSearchText(card).includes(vq)) return false;
      return true;
    });

    document.querySelectorAll("#vault-discovery .chip").forEach((chip) => {
      const on = chip.dataset.status === vaultStatusFilter;
      chip.classList.toggle("active", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
      const c = chip.querySelector(".chip-count");
      if (c) c.textContent = String(vcounts[chip.dataset.status] ?? 0);
    });
    const vempty = document.getElementById("vault-empty");
    if (vempty) vempty.hidden = filtered.length !== 0;

    grid.innerHTML = filtered
      .map((card) => {
        const unlocked = isCardUnlocked(card);
        const status = cardStatus(card);
        const vlabel = status === "progress" ? "Up Next" : status === "done" ? "Collected" : "Locked";
        return `
          <div class="collector-card${unlocked ? "" : " locked"} status-${status}" data-card="${card.id}" data-status="${status}" style="--card-color:${card.color};" aria-label="${unlocked ? card.name : "Mystery hero"}: ${vlabel}">
            ${statusBadgeHtml(status, "collector-status-badge", vlabel)}
            <div class="collector-card-art">
              <img src="${card.image}" alt="${unlocked ? card.name : "Locked Hero"}" loading="lazy">
            </div>
            <div class="collector-card-plate">
              <h3>${unlocked ? card.name : "MYSTERY HERO"}</h3>
              <p>${unlocked ? `${card.region} • ${card.era}` : `Earn ${card.region} Stamp`}</p>
            </div>
            <p class="collector-card-fact">${unlocked ? card.signatureFact : "Pass the 3-question quiz to unlock this card!"}</p>
          </div>`;
      })
      .join("");

    grid.querySelectorAll(".collector-card").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `rotateY(${px * 14}deg) rotateX(${-py * 12}deg) translateY(-4px)`;
      });
      el.addEventListener("mouseleave", () => {
        el.style.transform = "";
      });
      el.addEventListener("click", () => {
        const card = DATA.heroCards.find((c) => c.id === el.dataset.card);
        if (!card) return;
        SFX.playClick();
        if (!isCardUnlocked(card)) {
          const civ = DATA.civilizations.find((c) => c.id === card.epId);
          if (civ) openExpedition(civ, "quiz");
          return;
        }
        openCardDetail(card);
      });
    });
  }

  function openCardDetail(card) {
    const box = document.getElementById("card-detail-content");
    box.style.borderColor = card.color;
    box.innerHTML = `
      <div class="card-detail-art">
        <img src="${card.image}" alt="${card.name}">
      </div>
      <h2 style="margin:0; font-family:var(--font-display); font-size:1.8rem; color:var(--navy);">${card.name}</h2>
      <p style="margin:4px 0 8px; font-weight:800; color:var(--gold-dark);">${card.role} • ${card.era}</p>
      <p style="margin:0; font-weight:700; color:var(--ink);">${card.signatureFact}</p>
      <div class="card-detail-quote">“${card.quote}”</div>
      <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
        ${card.voice ? `<button class="voice-btn blue" id="btn-play-card-voice" type="button">🔊 Hear ${card.name} Speak!</button>` : ""}
        <button class="btn-gold" id="btn-close-card-detail">Close Card</button>
      </div>
    `;
    document.getElementById("card-detail-modal").hidden = false;
    const cvBtn = document.getElementById("btn-play-card-voice");
    if (cvBtn && card.voice) {
      cvBtn.onclick = () => playVoiceClip(card.voice, cvBtn);
    }
    document.getElementById("btn-close-card-detail").onclick = () => {
      stopVoiceClip();
      document.getElementById("card-detail-modal").hidden = true;
    };
  }

  /* ===== TAB 5: CERTIFICATE ===== */
  async function renderCertificateTab() {
    const input = document.getElementById("cert-name-input");
    input.value = state.explorerName;
    const count = stampCount();
    const remain = DATA.civilizations.length - count;
    const note = document.getElementById("cert-progress-note");
    note.textContent =
      remain === 0
        ? "🎉 All 15 stamps verified! You unlocked the Master Time-Traveler Certificate!"
        : `Current Rank: ${getRank(count).title} — Collect ${remain} more stamp${remain === 1 ? "" : "s"} to reach Master Time-Traveler!`;

    const canvas = document.getElementById("certificate-canvas");
    await CERT.render(canvas, {
      explorerName: state.explorerName || "Young Explorer",
      rankTitle: getRank(count).title,
      stamps: state.stamps,
      civilizations: DATA.civilizations,
      totalStars: state.stars,
      academy: DATA.brand.academy,
    });
  }

  /* ===== WIRE EVENTS ===== */
  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.getElementById("brand-home").addEventListener("click", () => switchTab("map"));

    document.getElementById("btn-open-sync").addEventListener("click", openSyncModal);
    document.getElementById("btn-close-sync").addEventListener("click", closeSyncModal);
    document.getElementById("btn-done-sync").addEventListener("click", closeSyncModal);
    document.getElementById("sync-modal").addEventListener("click", (e) => {
      if (e.target.id === "sync-modal") closeSyncModal();
    });
    document.getElementById("btn-copy-sync").addEventListener("click", copySyncCode);
    document.getElementById("btn-download-backup").addEventListener("click", downloadBackup);
    document.getElementById("btn-restore-sync").addEventListener("click", () => {
      restoreFromText(document.getElementById("sync-code-in").value, "your Sync Code");
    });
    document.getElementById("sync-file-input").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        restoreFromText(String(reader.result || ""), `“${file.name}”`);
        e.target.value = "";
      };
      reader.onerror = () => setSyncStatus("Couldn't read that file. Your progress is unchanged.", "err");
      reader.readAsText(file);
    });

    document.getElementById("btn-sound-toggle").addEventListener("click", () => {
      SFX.toggleMute();
      updateHUD();
    });

    document.getElementById("btn-edit-name").addEventListener("click", () => {
      document.getElementById("name-modal-input").value = state.explorerName;
      document.getElementById("name-modal").hidden = false;
      document.getElementById("name-modal-input").focus();
    });

    document.getElementById("name-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = document.getElementById("name-modal-input").value.trim();
      state.explorerName = val || "Young Explorer";
      state.seenWelcome = true;
      saveState();
      updateHUD();
      document.getElementById("name-modal").hidden = true;
      SFX.playChime();
      if (state.activeTab === "certificate") renderCertificateTab();
    });

    document.querySelectorAll("#map-season-filters .pill").forEach((p) => {
      p.addEventListener("click", () => {
        state.activeSeasonFilter = p.dataset.season;
        SFX.playClick();
        renderWorldMap();
      });
    });

    document.getElementById("btn-continue-quest").addEventListener("click", () => {
      const btn = document.getElementById("btn-continue-quest");
      const civ = civById(btn.dataset.civ) || continueTarget().civ;
      const step = STEP_ORDER.includes(btn.dataset.step) ? btn.dataset.step : "explore";
      SFX.playChime();
      if (state.activeTab !== "map") switchTab("map");
      openExpedition(civ, step);
    });

    document.querySelectorAll("#quest-discovery .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        questStatusFilter = chip.dataset.status;
        SFX.playClick();
        renderWorldMap();
      });
    });
    document.getElementById("quest-search").addEventListener("input", (e) => {
      questSearch = e.target.value;
      renderWorldMap();
    });
    document.querySelectorAll("#vault-discovery .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        vaultStatusFilter = chip.dataset.status;
        SFX.playClick();
        renderHeroCards();
      });
    });
    document.getElementById("vault-search").addEventListener("input", (e) => {
      vaultSearch = e.target.value;
      renderHeroCards();
    });

    document.getElementById("btn-fly-next").addEventListener("click", () => {
      const nextCiv = DATA.civilizations.find((c) => !state.stamps[c.id]);
      if (nextCiv) flyToAndOpen(nextCiv);
      else switchTab("certificate");
    });

    document.querySelectorAll("#card-filters .pill").forEach((p) => {
      p.addEventListener("click", () => {
        state.activeCardFilter = p.dataset.filter;
        SFX.playClick();
        renderHeroCards();
      });
    });

    document.querySelectorAll(".game-tile").forEach((tile) => {
      tile.addEventListener("click", () => startMiniGame(tile.dataset.game));
    });

    document.getElementById("btn-close-exp").addEventListener("click", closeExpedition);
    document.getElementById("expedition-modal").addEventListener("click", (e) => {
      if (e.target.id === "expedition-modal") closeExpedition();
    });
    document.getElementById("card-detail-modal").addEventListener("click", (e) => {
      if (e.target.id === "card-detail-modal") {
        stopVoiceClip();
        document.getElementById("card-detail-modal").hidden = true;
      }
    });
    document.getElementById("btn-close-cel").addEventListener("click", () => {
      document.getElementById("stamp-celebration").hidden = true;
    });

    document.querySelectorAll(".exp-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        stopVoiceClip();
        SFX.playClick();
        currentSubtab = tab.dataset.subtab;
        if (currentCiv) recordQuestVisit(currentCiv, currentSubtab);
        renderExpeditionSubtabs();
        renderExpeditionBody();
        renderSessionBar();
      });
    });

    // Certificate live typing + download + print
    const certInput = document.getElementById("cert-name-input");
    let certTimer = null;
    certInput.addEventListener("input", () => {
      state.explorerName = certInput.value.slice(0, 32);
      saveState();
      updateHUD();
      clearTimeout(certTimer);
      certTimer = setTimeout(renderCertificateTab, 120);
    });

    document.getElementById("btn-download-cert").addEventListener("click", () => {
      SFX.playChime();
      const canvas = document.getElementById("certificate-canvas");
      try {
        const link = document.createElement("a");
        const slug = (state.explorerName || "Explorer").replace(/[^a-z0-9]+/gi, "_");
        link.download = `Ancient_Pathways_Certificate_${slug}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      } catch (err) {
        alert("To download as PNG, open the app via launch_passport.bat or a web server — or click Print Diploma to save as PDF!");
      }
    });

    document.getElementById("btn-print-cert").addEventListener("click", () => {
      SFX.playClick();
      window.print();
    });

    // Parent / Teacher tools
    document.getElementById("btn-toggle-parent").addEventListener("click", () => {
      const dr = document.getElementById("parent-drawer");
      dr.hidden = !dr.hidden;
    });

    document.getElementById("btn-demo-unlock").addEventListener("click", () => {
      const d = todayISO();
      DATA.civilizations.forEach((c) => {
        state.stamps[c.id] = state.stamps[c.id] || d;
        state.bustedMyths[c.id] = true;
      });
      state.stars = Math.max(state.stars, 2250);
      saveState();
      updateHUD();
      renderWorldMap();
      renderStampBook();
      renderHeroCards();
      renderCertificateTab();
      SFX.playFanfare();
      launchConfetti(2600);
    });

    document.getElementById("btn-reset-progress").addEventListener("click", () => {
      document.getElementById("confirm-modal").hidden = false;
    });
    document.getElementById("btn-cancel-reset").addEventListener("click", () => {
      document.getElementById("confirm-modal").hidden = true;
    });
    document.getElementById("btn-confirm-reset").addEventListener("click", () => {
      state = DEFAULT_STATE();
      saveState();
      document.getElementById("confirm-modal").hidden = true;
      updateHUD();
      renderWorldMap();
      renderStampBook();
      renderHeroCards();
      renderCertificateTab();
      renderSessionBar();
      SFX.playClick();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!document.getElementById("expedition-modal").hidden) closeExpedition();
        document.getElementById("card-detail-modal").hidden = true;
        document.getElementById("stamp-celebration").hidden = true;
        document.getElementById("confirm-modal").hidden = true;
        if (!document.getElementById("sync-modal").hidden) closeSyncModal();
      }
    });
  }

  function init() {
    bindEvents();
    updateHUD();
    renderWorldMap();
    renderStampBook();
    renderHeroCards();
    renderCertificateTab();
    renderSessionBar();
    if (state.activeTab && state.activeTab !== "map") {
      switchTab(state.activeTab);
    }

    if ("serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
