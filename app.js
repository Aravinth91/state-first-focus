"use strict";

/* =========================================================
   Constants
   ========================================================= */
const STORAGE_KEY = "state_first_focus_data_v1";
const ACTIVE_KEY = "state_first_focus_active_v1";
const SCHEMA_VERSION = 2;

const MODES = {
  deep_work: {
    label: "Deep Work",
    minutes: 45,
    desc: "High energy and readiness. Ideal for architecture, coding, or deep writing."
  },
  sprint: {
    label: "Low-Friction Sprint",
    minutes: 15,
    desc: "Medium energy or resistance. Shrink the task and build momentum."
  },
  reset: {
    label: "Reset Protocol",
    minutes: 5,
    desc: "Low battery. Step back, hydrate, breathe, or do one tiny 5-minute starter."
  }
};

const TAG_LABELS = {
  clean_flow: "Clean Flow",
  slack_chat: "Slack / Chat",
  phone: "Phone",
  fatigue: "Fatigue",
  unclear_task: "Unclear Task",
  mind_wandering: "Mind Wandering"
};

const DEFAULT_ANCHORS = [
  "Talking with my spouse / partner",
  "Talking with my parent",
  "Talking with my children",
  "Brushing my teeth",
  "Eating a meal"
];

const LESSONS = [
  {
    id: "wandering",
    title: "Your mind wanders about half the time",
    body:
      "In a large experience-sampling study, people's minds were wandering in roughly 47% of the moments they were asked, and they reported feeling less happy while wandering. Wandering is the brain's default setting, not a personal failure. The goal isn't to stop it; it's to notice it sooner.",
    source: "Killingsworth & Gilbert, Science (2010)",
    tryLabel: "Practice with Daily Anchors",
    tryTarget: "practice"
  },
  {
    id: "rep",
    title: "The rep is the return",
    body:
      "Focused attention moves in a cycle: focus, the mind wanders, you notice, you bring it back. Brain-imaging work maps distinct activity to each phase. The moment you notice and return is the exercise, like lifting a weight. So each drift you catch is a win, not a failure. Return gently; scolding yourself is just one more distraction.",
    source: "Hasenkamp et al., NeuroImage (2012)",
    tryLabel: "Practice with Daily Anchors",
    tryTarget: "practice"
  },
  {
    id: "presence",
    title: "Attention is how care shows up",
    body:
      "The people around you can feel whether you're really there. One study found that even a phone lying on the table during a conversation lowered how close and connected people felt. Treat time with family as concentration practice: rest your awareness on the person, and when it drifts, lovingly bring it back to them.",
    source: "Przybylski & Weinstein, J. Social & Personal Relationships (2013)",
    tryLabel: "Set up your anchors",
    tryTarget: "practice"
  },
  {
    id: "spotlight",
    title: "Attention is a spotlight, not a floodlight",
    body:
      "Working memory holds only a handful of items at once (about four). 'Multitasking' is really rapid switching. Giving the spotlight one clear, concrete target, like your micro-step, makes it much easier to hold.",
    source: "Cowan, Behavioral and Brain Sciences (2001)",
    tryLabel: "Start a focus session",
    tryTarget: "checkin"
  },
  {
    id: "residue",
    title: "Switching leaves residue",
    body:
      "After you switch tasks, part of your attention stays stuck on the previous one ('attention residue'), especially if it was unfinished. Before you start, close open loops or jot down where you left off so your mind can let go.",
    source: "Leroy, Organizational Behavior and Human Decision Processes (2009)",
    tryLabel: "Start a focus session",
    tryTarget: "checkin"
  },
  {
    id: "energy",
    title: "Match the task to your state",
    body:
      "Alertness rises and falls through the day, and performance tends to peak at moderate-to-high arousal and drop when you're drained or over-stressed. Low energy isn't laziness. It's information. Choose a shorter, easier session instead of forcing deep work.",
    source: "Yerkes & Dodson (1908); circadian alertness research",
    tryLabel: "Do a check-in",
    tryTarget: "checkin"
  },
  {
    id: "starting",
    title: "Starting is the hardest part",
    body:
      "Resistance usually comes from a task that's unclear or too big, not from a lack of 'willpower'. (The popular idea that willpower is a fuel that runs out has not held up well in large replications.) Shrink the task to a 5-minute starter; momentum often follows.",
    source: "Hagger et al., Perspectives on Psychological Science (2016)",
    tryLabel: "Just do 5 minutes",
    tryTarget: "escape"
  }
];

/* =========================================================
   Safe storage
   ========================================================= */
function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch (err) {
    showError("Couldn't save to this browser's storage (private mode or storage full). Export your data to keep it.");
    console.error(err);
    return false;
  }
}

function emptyStore() {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessions: [],
    anchors: DEFAULT_ANCHORS.map((name, i) => ({ id: `a${i + 1}`, name })),
    anchorLogs: [],
    lessonsRead: [],
    guideSeen: false
  };
}

function clampInt(v, min, max, fallback) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeSession(s) {
  if (!s || typeof s !== "object") return null;
  const ts = Number(s.timestampStart);
  if (!Number.isFinite(ts)) return null;
  const pre = s.preCheck || {};
  const post = s.postCheck || {};
  return {
    id: String(s.id || new Date(ts).toISOString()),
    timestampStart: ts,
    durationMinutes: Number(s.durationMinutes) || 0,
    mode: MODES[s.mode] ? s.mode : "sprint",
    microStep: typeof s.microStep === "string" ? s.microStep : "",
    drifts: clampInt(s.drifts, 0, 9999, 0),
    preCheck: {
      energy: clampInt(pre.energy, 1, 5, 3),
      willpower: clampInt(pre.willpower, 1, 5, 3)
    },
    postCheck: {
      focusScore: clampInt(post.focusScore, 1, 5, 3),
      distractionTag: TAG_LABELS[post.distractionTag] ? post.distractionTag : "clean_flow",
      completedFullDuration: Boolean(post.completedFullDuration)
    }
  };
}

function loadStore() {
  const base = emptyStore();
  const raw = safeGet(STORAGE_KEY);
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return base;
    const sessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.map(normalizeSession).filter(Boolean)
      : [];
    const anchors =
      Array.isArray(parsed.anchors) && parsed.anchors.length
        ? parsed.anchors
            .filter((a) => a && typeof a.name === "string" && a.name.trim())
            .map((a, i) => ({ id: String(a.id || `a${i + 1}`), name: a.name.trim().slice(0, 80) }))
        : base.anchors;
    const anchorLogs = Array.isArray(parsed.anchorLogs)
      ? parsed.anchorLogs.filter((l) => l && typeof l.date === "string" && l.anchorId)
      : [];
    const lessonsRead = Array.isArray(parsed.lessonsRead) ? parsed.lessonsRead.map(String) : [];
    const guideSeen = Boolean(parsed.guideSeen);
    return { schemaVersion: SCHEMA_VERSION, sessions, anchors, anchorLogs, lessonsRead, guideSeen };
  } catch (err) {
    // Keep a copy of unreadable data so it is never silently lost.
    safeSet(`${STORAGE_KEY}_corrupt_backup`, raw);
    console.warn("Stored data unreadable; backed up and reset.", err);
    return base;
  }
}

function saveStore() {
  safeSet(STORAGE_KEY, JSON.stringify(store));
}

function loadActive() {
  const raw = safeGet(ACTIVE_KEY);
  if (!raw) return null;
  try {
    const a = JSON.parse(raw);
    return a && (a.type === "focus" || a.type === "anchor") ? a : null;
  } catch {
    return null;
  }
}

function saveActive() {
  safeSet(ACTIVE_KEY, active ? JSON.stringify(active) : null);
}

/* =========================================================
   State
   ========================================================= */
let store = loadStore();
let active = null; // persisted running focus session or anchor practice
let timerInterval = null;
let endTimeout = null;
let selectedFocusScore = 3;
let selectedTag = "clean_flow";
let selectedPresence = 3;
let reflectReturns = 0;
let currentScreen = "checkin";

/* =========================================================
   DOM
   ========================================================= */
const $ = (id) => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
};

const screens = {
  checkin: $("screen-checkin"),
  session: $("screen-session"),
  postcheck: $("screen-postcheck"),
  practice: $("screen-practice"),
  learn: $("screen-learn"),
  insights: $("screen-insights"),
  guide: $("screen-guide")
};

const tabs = {
  ritual: $("tab-ritual"),
  practice: $("tab-practice"),
  learn: $("tab-learn"),
  insights: $("tab-insights")
};

const sliderEnergy = $("slider-energy");
const sliderWillpower = $("slider-willpower");
const inputMicrostep = $("input-microstep");
const btnStart = $("btn-start");
const timerDisplay = $("timer-display");
const btnPause = $("btn-pause");

/* =========================================================
   Error banner
   ========================================================= */
function showError(msg) {
  const banner = document.getElementById("error-banner");
  const text = document.getElementById("error-text");
  if (!banner || !text) return;
  text.textContent = msg;
  banner.classList.remove("hidden");
}

window.addEventListener("error", (e) => {
  showError(`Unexpected error: ${e.message || "unknown"}. Your saved data is safe; try reloading.`);
});
window.addEventListener("unhandledrejection", (e) => {
  console.error(e.reason);
});

/* =========================================================
   Chime (Web Audio, no assets, no permission prompt)
   ========================================================= */
let audioCtx = null;

function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch {
    /* audio is optional */
  }
}

function playChime() {
  try {
    unlockAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = now + i * 0.35;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 1.7);
    });
  } catch {
    /* audio is optional */
  }
}

/* =========================================================
   Helpers
   ========================================================= */
function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function localDateKey(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

function selectInGroup(groupId, btn) {
  document.querySelectorAll(`#${groupId} button`).forEach((b) => b.classList.remove("selected"));
  btn.classList.add("selected");
}

function resetGroup(groupId, attr, value) {
  document.querySelectorAll(`#${groupId} button`).forEach((b) => {
    b.classList.toggle("selected", b.dataset[attr] === String(value));
  });
}

function show(el, visible) {
  (typeof el === "string" ? $(el) : el).classList.toggle("hidden", !visible);
}

/* =========================================================
   Navigation
   ========================================================= */
function showScreen(name) {
  currentScreen = name;
  Object.entries(screens).forEach(([key, el]) => el.classList.toggle("hidden", key !== name));
  const tabFor = { checkin: "ritual", session: "ritual", postcheck: "ritual" };
  const activeTab = tabFor[name] || name;
  Object.entries(tabs).forEach(([key, el]) => el.classList.toggle("active", key === activeTab));
  $("btn-open-guide").classList.toggle("active", name === "guide");
  if (name === "insights") renderInsights();
  if (name === "guide") markGuideSeen();
  if (name === "checkin") updateWelcome();
  window.scrollTo(0, 0);
  if (name === "learn") renderLessons();
  else stopMindDemo();
  if (name === "practice") renderPractice();
  if (name !== "session" && !(active && active.type === "anchor")) document.title = "State-First Focus";
}

function goFocusTab() {
  if (active?.type === "focus") showScreen(active.phase === "post" ? "postcheck" : "session");
  else showScreen("checkin");
}

/* =========================================================
   Prescription
   ========================================================= */
function getRecommendedMode(energy, willpower) {
  if (energy <= 2) return "reset";
  if (energy >= 4 && willpower >= 4) return "deep_work";
  return "sprint";
}

function updatePrescriptionUI() {
  const energy = Number(sliderEnergy.value);
  const willpower = Number(sliderWillpower.value);
  $("val-energy").textContent = `${energy} / 5`;
  $("val-willpower").textContent = `${willpower} / 5`;
  const mode = MODES[getRecommendedMode(energy, willpower)];
  $("rx-title").textContent = `${mode.label} · ${mode.minutes} min`;
  $("rx-desc").textContent = mode.desc;
  btnStart.textContent = `Start ${mode.label} (${mode.minutes} min)`;
}

/* =========================================================
   Focus session (drift-proof, survives reloads)
   ========================================================= */
function blockedByActive(kind) {
  if (!active) return false;
  if (active.type === kind) return false;
  const what = active.type === "focus" ? "a focus session" : "an anchor practice";
  return !window.confirm(`You have ${what} in progress. Discard it and start this instead?`);
}

function startSession(modeKeyOverride = null) {
  if (active?.type === "focus") {
    goFocusTab();
    return;
  }
  if (blockedByActive("focus")) return;
  unlockAudio();

  const energy = Number(sliderEnergy.value);
  const willpower = Number(sliderWillpower.value);
  const modeKey = modeKeyOverride || getRecommendedMode(energy, willpower);
  const mode = MODES[modeKey];
  const now = Date.now();

  active = {
    type: "focus",
    phase: "running",
    id: new Date(now).toISOString(),
    timestampStart: now,
    durationMinutes: mode.minutes,
    mode: modeKey,
    microStep: inputMicrostep.value.trim() || "Stay present with the task",
    preCheck: { energy, willpower },
    drifts: 0,
    isPaused: false,
    remainingMs: mode.minutes * 60 * 1000,
    endTimeMs: now + mode.minutes * 60 * 1000,
    completedFullDuration: false
  };
  saveActive();
  enterSessionScreen();
}

function enterSessionScreen() {
  const mode = MODES[active.mode];
  $("session-mode-label").textContent = mode.label;
  $("active-microstep").textContent = active.microStep;
  $("drift-count").textContent = active.drifts;
  btnPause.textContent = active.isPaused ? "Resume" : "Pause";
  showScreen("session");
  startTicking();
}

function currentRemaining() {
  if (!active || active.type !== "focus") return 0;
  return active.isPaused ? active.remainingMs : active.endTimeMs - Date.now();
}

function startTicking() {
  stopTicking();
  tick();
  timerInterval = setInterval(tick, 250);
  if (active?.type === "focus" && !active.isPaused) {
    endTimeout = setTimeout(tick, Math.max(0, active.endTimeMs - Date.now()) + 50);
  }
}

function stopTicking() {
  clearInterval(timerInterval);
  clearTimeout(endTimeout);
  timerInterval = null;
  endTimeout = null;
}

function tick() {
  if (!active) {
    stopTicking();
    return;
  }
  if (active.type === "anchor") {
    const elapsed = Date.now() - active.startMs;
    $("anchor-stopwatch").textContent = formatTime(elapsed);
    return;
  }
  if (active.phase !== "running") return;
  const remaining = currentRemaining();
  if (remaining <= 0) {
    timerDisplay.textContent = "00:00";
    finishSession(true);
    return;
  }
  const label = formatTime(remaining);
  timerDisplay.textContent = label;
  document.title = `${active.isPaused ? "⏸ " : ""}${label} · Focus`;
}

function togglePause() {
  if (active?.type !== "focus" || active.phase !== "running") return;
  if (!active.isPaused) {
    active.remainingMs = Math.max(0, active.endTimeMs - Date.now());
    active.isPaused = true;
    btnPause.textContent = "Resume";
  } else {
    active.endTimeMs = Date.now() + active.remainingMs;
    active.isPaused = false;
    btnPause.textContent = "Pause";
  }
  saveActive();
  startTicking();
}

function finishSession(completedFullDuration) {
  stopTicking();
  if (active?.type !== "focus" || active.phase !== "running") return;
  active.phase = "post";
  active.completedFullDuration = completedFullDuration;
  saveActive();
  if (completedFullDuration) playChime();
  enterPostcheck();
}

function enterPostcheck() {
  selectedFocusScore = 3;
  selectedTag = active.drifts > 0 ? "mind_wandering" : "clean_flow";
  resetGroup("focus-score-group", "score", selectedFocusScore);
  resetGroup("tag-group", "tag", selectedTag);
  const note = $("postcheck-drifts");
  if (active.drifts > 0) {
    note.textContent = `You noticed and returned ${active.drifts} time${active.drifts === 1 ? "" : "s"}. That's ${active.drifts} rep${active.drifts === 1 ? "" : "s"} of concentration.`;
    show(note, true);
  } else {
    show(note, false);
  }
  document.title = "State-First Focus";
  showScreen("postcheck");
}

function savePostCheck() {
  if (active?.type !== "focus") return;
  const session = normalizeSession({
    ...active,
    postCheck: {
      focusScore: selectedFocusScore,
      distractionTag: selectedTag,
      completedFullDuration: active.completedFullDuration
    }
  });
  if (session) {
    store.sessions.unshift(session);
    saveStore();
  }
  active = null;
  saveActive();
  inputMicrostep.value = "";
  showScreen("insights");
}

function discardSession() {
  if (!window.confirm("Discard this session without logging it?")) return;
  stopTicking();
  active = null;
  saveActive();
  showScreen("checkin");
}

/* =========================================================
   Daily Anchors (concentration practice in daily life)
   ========================================================= */
function todaysLogs() {
  const today = localDateKey();
  return store.anchorLogs.filter((l) => l.date === today);
}

function anchorStreak() {
  // Consecutive days (ending today or yesterday) on which at least one anchor was practiced.
  const days = new Set(store.anchorLogs.map((l) => l.date));
  let streak = 0;
  const d = new Date();
  if (!days.has(localDateKey(d.getTime()))) d.setDate(d.getDate() - 1);
  while (days.has(localDateKey(d.getTime()))) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function renderPractice() {
  const editing = !$("anchors-edit").classList.contains("hidden");
  if (active?.type === "anchor") {
    show("anchors-today", false);
    show("anchors-edit", false);
    if (active.phase === "reflect") {
      show("anchor-active", false);
      show("anchor-reflect", true);
    } else {
      show("anchor-reflect", false);
      show("anchor-active", true);
      $("anchor-active-name").textContent = active.name;
      $("anchor-returns").textContent = active.returns;
      startTicking();
    }
    return;
  }
  show("anchor-active", false);
  show("anchor-reflect", false);
  if (editing) return;
  show("anchors-today", true);

  const logs = todaysLogs();
  const doneIds = new Set(logs.map((l) => l.anchorId));
  const doneCount = store.anchors.filter((a) => doneIds.has(a.id)).length;
  const streak = anchorStreak();
  $("anchors-progress").textContent =
    `Today: ${doneCount} of ${store.anchors.length} anchors` +
    (streak > 0 ? ` · ${streak}-day streak` : "");

  const list = $("anchor-list");
  list.innerHTML = "";
  store.anchors.forEach((a) => {
    const aLogs = logs.filter((l) => l.anchorId === a.id);
    const reps = aLogs.reduce((s, l) => s + (Number(l.returns) || 0), 0);
    const li = document.createElement("li");
    li.className = `session-item${aLogs.length ? " done" : ""}`;
    li.innerHTML = `
      <div>
        <strong>${aLogs.length ? "✓ " : ""}${escapeHtml(a.name)}</strong>
        <div class="session-meta">${
          aLogs.length
            ? `${aLogs.length}× today · ${reps} return${reps === 1 ? "" : "s"} · presence ${aLogs[aLogs.length - 1].presence}/5`
            : "Not yet today"
        }</div>
      </div>
    `;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-secondary small";
    btn.textContent = aLogs.length ? "Again" : "Begin";
    btn.addEventListener("click", () => beginAnchor(a));
    li.appendChild(btn);
    list.appendChild(li);
  });
}

function beginAnchor(anchor) {
  if (blockedByActive("anchor")) return;
  stopTicking();
  active = {
    type: "anchor",
    phase: "active",
    anchorId: anchor.id,
    name: anchor.name,
    startMs: Date.now(),
    returns: 0
  };
  saveActive();
  renderPractice();
}

function anchorReturn() {
  if (active?.type !== "anchor") return;
  active.returns += 1;
  $("anchor-returns").textContent = active.returns;
  saveActive();
  if (navigator.vibrate) navigator.vibrate(15);
}

function anchorDone() {
  if (active?.type !== "anchor") return;
  stopTicking();
  active.phase = "reflect";
  active.endMs = Date.now();
  saveActive();
  enterAnchorReflect();
}

function enterAnchorReflect() {
  selectedPresence = 3;
  reflectReturns = active.returns;
  resetGroup("presence-group", "score", selectedPresence);
  $("reflect-returns").textContent = reflectReturns;
  $("anchor-reflect-name").textContent = active.name;
  updateAnchorTeaching();
  renderPractice();
}

function updateAnchorTeaching() {
  const n = reflectReturns;
  $("anchor-teaching").textContent =
    n === 0
      ? "If you didn't notice any drifting, that's fine. Noticing gets easier with practice. Next time, check in once halfway: 'Where is my attention right now?'"
      : `${n} return${n === 1 ? "" : "s"} = ${n} rep${n === 1 ? "" : "s"}. Each time you noticed and came back, you strengthened attention. Noticing more drifts usually means your awareness is getting sharper, not worse.`;
}

function saveAnchorLog() {
  if (active?.type !== "anchor") return;
  const endMs = active.endMs || Date.now();
  store.anchorLogs.push({
    id: new Date(active.startMs).toISOString(),
    anchorId: active.anchorId,
    name: active.name,
    date: localDateKey(active.startMs),
    startMs: active.startMs,
    durationSec: Math.max(0, Math.round((endMs - active.startMs) / 1000)),
    returns: reflectReturns,
    presence: selectedPresence
  });
  saveStore();
  active = null;
  saveActive();
  document.title = "State-First Focus";
  renderPractice();
}

function cancelAnchor() {
  stopTicking();
  active = null;
  saveActive();
  renderPractice();
}

function openAnchorEditor() {
  const wrap = $("anchor-inputs");
  wrap.innerHTML = "";
  for (let i = 0; i < 5; i += 1) {
    const a = store.anchors[i];
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 80;
    input.value = a ? a.name : "";
    input.placeholder = DEFAULT_ANCHORS[i];
    input.dataset.id = a ? a.id : `a${Date.now()}_${i}`;
    input.setAttribute("aria-label", `Anchor ${i + 1}`);
    wrap.appendChild(input);
  }
  show("anchors-today", false);
  show("anchors-edit", true);
}

function saveAnchors() {
  const inputs = [...document.querySelectorAll("#anchor-inputs input")];
  const anchors = inputs
    .map((inp) => ({ id: inp.dataset.id, name: inp.value.trim() }))
    .filter((a) => a.name);
  if (anchors.length === 0) {
    showError("Add at least one anchor activity.");
    return;
  }
  store.anchors = anchors;
  saveStore();
  closeAnchorEditor();
}

function closeAnchorEditor() {
  show("anchors-edit", false);
  renderPractice();
}

/* =========================================================
   Learn
   ========================================================= */
function renderLessons() {
  const list = $("lesson-list");
  list.innerHTML = "";
  LESSONS.forEach((lesson, i) => {
    const read = store.lessonsRead.includes(lesson.id);
    const details = document.createElement("details");
    details.className = `lesson${read ? " read" : ""}`;
    details.innerHTML = `
      <summary><span class="lesson-num">${read ? "✓" : i + 1}</span>${escapeHtml(lesson.title)}</summary>
      <p>${escapeHtml(lesson.body)}</p>
      <p class="lesson-source">Source: ${escapeHtml(lesson.source)}</p>
    `;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-secondary small";
    btn.textContent = `Try it: ${lesson.tryLabel}`;
    btn.addEventListener("click", () => {
      if (lesson.tryTarget === "escape") startSession("reset");
      else if (lesson.tryTarget === "checkin") goFocusTab();
      else showScreen(lesson.tryTarget);
    });
    details.appendChild(btn);
    details.addEventListener("toggle", () => {
      if (details.open && !store.lessonsRead.includes(lesson.id)) {
        store.lessonsRead.push(lesson.id);
        saveStore();
        details.classList.add("read");
        details.querySelector(".lesson-num").textContent = "✓";
      }
    });
    list.appendChild(details);
  });
}

/* =========================================================
   Learn: mind & awareness demo
   The areas (mind) never move; only the ball (awareness) moves.
   ========================================================= */
const mindDemo = { mode: "idle", timer: null, current: null, heldSince: 0, returns: 0, drifted: false };

function moveAwareness(areaName) {
  const map = $("mind-map");
  const ball = $("awareness-ball");
  const target = map.querySelector(`[data-area="${areaName}"]`);
  if (!target) return;
  map.querySelectorAll(".mind-area").forEach((a) => a.classList.toggle("lit", a === target));
  ball.style.left = `${target.offsetLeft + target.offsetWidth / 2}px`;
  ball.style.top = `${target.offsetTop + 15}px`; // sits above the label, never covering it
  ball.classList.add("on");
  mindDemo.current = areaName;
}

function demoStatus(msg) {
  $("demo-status").textContent = msg;
}

function stopMindDemo() {
  clearInterval(mindDemo.timer);
  mindDemo.timer = null;
  mindDemo.mode = "idle";
}

function randomOtherArea(exclude) {
  const names = [...document.querySelectorAll("#mind-map .mind-area")]
    .map((a) => a.dataset.area)
    .filter((n) => n !== exclude);
  return names[Math.floor(Math.random() * names.length)];
}

function demoWander() {
  stopMindDemo();
  mindDemo.mode = "wander";
  const step = () => {
    moveAwareness(randomOtherArea(mindDemo.current));
    demoStatus(`Unguided, awareness jumps around… now in ${mindDemo.current}. The areas stay still; only the light moves.`);
  };
  step();
  mindDemo.timer = setInterval(step, 1600);
}

function demoFocus() {
  stopMindDemo();
  mindDemo.mode = "focus";
  mindDemo.returns = 0;
  mindDemo.drifted = false;
  mindDemo.heldSince = Date.now();
  moveAwareness("Study");
  let nextDriftAt = Date.now() + 4000 + Math.random() * 3000;
  mindDemo.timer = setInterval(() => {
    if (mindDemo.drifted || Date.now() < (mindDemo.messageUntil || 0)) return;
    if (Date.now() >= nextDriftAt) {
      mindDemo.drifted = true;
      moveAwareness(randomOtherArea("Study"));
      demoStatus(`Oops, awareness drifted to ${mindDemo.current}. Notice it, then tap Study to bring it back.`);
      return;
    }
    const held = Math.floor((Date.now() - mindDemo.heldSince) / 1000);
    demoStatus(
      `Holding awareness on Study: ${held}s. That's focus.` +
        (mindDemo.returns ? ` Returns so far: ${mindDemo.returns}.` : "")
    );
  }, 250);
  mindDemo.scheduleNextDrift = () => {
    nextDriftAt = Date.now() + 4000 + Math.random() * 4000;
  };
}

function onMindAreaTap(areaName) {
  if (mindDemo.mode === "focus") {
    if (mindDemo.drifted && areaName === "Study") {
      mindDemo.drifted = false;
      mindDemo.returns += 1;
      mindDemo.heldSince = Date.now();
      mindDemo.scheduleNextDrift();
      mindDemo.messageUntil = Date.now() + 2500;
      moveAwareness("Study");
      demoStatus(`Back on Study. That was ${mindDemo.returns} rep${mindDemo.returns === 1 ? "" : "s"}. Bringing it back IS the training.`);
      return;
    }
    if (!mindDemo.drifted && areaName === "Study") return;
    stopMindDemo();
  }
  if (mindDemo.mode === "wander") stopMindDemo();
  moveAwareness(areaName);
  demoStatus(`Awareness is now in ${areaName}. That area lights up, and you become conscious of ${areaName.toLowerCase()}.`);
}

/* =========================================================
   Guide & welcome
   ========================================================= */
function isNewUser() {
  return !store.guideSeen && store.sessions.length === 0 && store.anchorLogs.length === 0;
}

function updateWelcome() {
  show("welcome-note", isNewUser());
}

function markGuideSeen() {
  if (store.guideSeen) return;
  store.guideSeen = true;
  saveStore();
  updateWelcome();
}

function openGuide(sectionId = null) {
  showScreen("guide");
  if (sectionId) {
    const el = $(sectionId);
    el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

/* =========================================================
   Your data: backup, restore, delete (all local)
   ========================================================= */
function exportJson() {
  const stamp = localDateKey();
  downloadFile(`state-first-focus-backup-${stamp}.json`, JSON.stringify(store, null, 2), "application/json");
}

function importBackup(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    let parsed;
    try {
      parsed = JSON.parse(String(reader.result));
    } catch {
      showError("That file isn't a valid backup (it couldn't be read as JSON).");
      return;
    }
    if (!parsed || typeof parsed !== "object" || !(Array.isArray(parsed.sessions) || Array.isArray(parsed.anchorLogs))) {
      showError("That file doesn't look like a State-First Focus backup.");
      return;
    }
    const n = (Array.isArray(parsed.sessions) ? parsed.sessions.length : 0) +
      (Array.isArray(parsed.anchorLogs) ? parsed.anchorLogs.length : 0);
    if (!window.confirm(`Restore this backup (${n} entries)? It will replace the data currently in this browser.`)) return;
    if (!safeSet(STORAGE_KEY, JSON.stringify(parsed))) return;
    store = loadStore();
    store.guideSeen = true;
    saveStore();
    renderInsights();
    window.alert("Backup restored.");
  };
  reader.onerror = () => showError("Couldn't read that file.");
  reader.readAsText(file);
}

function deleteAllData() {
  const ok = window.confirm(
    "Delete ALL your data from this device?\n\nThis erases your sessions, anchors, practice history and settings. It cannot be undone.\n\nTip: press Cancel and make a backup first if you might want it later."
  );
  if (!ok) return;
  stopTicking();
  stopMindDemo();
  [STORAGE_KEY, ACTIVE_KEY, `${STORAGE_KEY}_corrupt_backup`].forEach((k) => safeSet(k, null));
  store = emptyStore();
  active = null;
  inputMicrostep.value = "";
  document.title = "State-First Focus";
  window.alert("All your data has been deleted from this device.");
  showScreen("checkin");
}

/* =========================================================
   Insights
   ========================================================= */
function renderInsights() {
  const sessions = store.sessions;
  $("stat-total").textContent = sessions.length;

  const doneIds = new Set(todaysLogs().map((l) => l.anchorId));
  const doneToday = store.anchors.filter((a) => doneIds.has(a.id)).length;
  $("stat-anchors-today").textContent = `${doneToday} / ${store.anchors.length}`;
  const reps =
    store.anchorLogs.reduce((s, l) => s + (Number(l.returns) || 0), 0) +
    sessions.reduce((s, x) => s + (x.drifts || 0), 0);
  $("stat-reps").textContent = reps;

  const list = $("session-list");
  list.innerHTML = "";

  if (sessions.length === 0) {
    $("stat-avg-focus").textContent = "—";
    $("stat-top-tag").textContent = "—";
    $("stat-peak-hour").textContent = "—";
    list.innerHTML = '<li class="empty-state">No sessions logged yet. Start your first ritual!</li>';
    return;
  }

  const avgFocus = sessions.reduce((sum, s) => sum + s.postCheck.focusScore, 0) / sessions.length;
  $("stat-avg-focus").textContent = `${avgFocus.toFixed(1)} / 5`;

  const tagCounts = {};
  const hourBuckets = {};
  sessions.forEach((s) => {
    const tag = s.postCheck.distractionTag;
    tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    const hr = new Date(s.timestampStart).getHours();
    if (!hourBuckets[hr]) hourBuckets[hr] = { sum: 0, count: 0 };
    hourBuckets[hr].sum += s.postCheck.focusScore;
    hourBuckets[hr].count += 1;
  });

  const topTagKey = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0][0];
  $("stat-top-tag").textContent = TAG_LABELS[topTagKey] || topTagKey;

  const peak = Object.entries(hourBuckets)
    .map(([hr, d]) => ({ hr: Number(hr), avg: d.sum / d.count }))
    .sort((a, b) => b.avg - a.avg)[0];
  $("stat-peak-hour").textContent = `${String(peak.hr).padStart(2, "0")}:00`;

  sessions.slice(0, 10).forEach((s) => {
    const li = document.createElement("li");
    li.className = "session-item";
    const dt = new Date(s.timestampStart).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
    li.innerHTML = `
      <div>
        <strong>${escapeHtml(s.microStep)}</strong>
        <div class="session-meta">${escapeHtml(dt)} · E:${s.preCheck.energy} W:${s.preCheck.willpower} · ${escapeHtml(TAG_LABELS[s.postCheck.distractionTag])}${s.drifts ? ` · ${s.drifts} returns` : ""}</div>
      </div>
      <span class="badge">${s.postCheck.focusScore} / 5</span>
    `;
    list.appendChild(li);
  });
}

/* =========================================================
   Export
   ========================================================= */
function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  const s = String(value ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportCsv() {
  const header = [
    "type", "id", "timestamp", "mode_or_anchor", "durationMinutes", "energy", "willpower",
    "focusScore_or_presence", "tag", "completed", "returns", "microStep"
  ];
  const rows = [header];
  store.sessions.forEach((s) => {
    rows.push([
      "focus", s.id, new Date(s.timestampStart).toISOString(), s.mode, s.durationMinutes,
      s.preCheck.energy, s.preCheck.willpower, s.postCheck.focusScore,
      s.postCheck.distractionTag, s.postCheck.completedFullDuration, s.drifts, s.microStep
    ]);
  });
  store.anchorLogs.forEach((l) => {
    rows.push([
      "anchor", l.id, new Date(l.startMs).toISOString(), l.name,
      ((Number(l.durationSec) || 0) / 60).toFixed(1), "", "", l.presence, "", true, l.returns, ""
    ]);
  });
  const csv = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  downloadFile("state-first-focus.csv", csv, "text/csv");
}

/* =========================================================
   Wiring
   ========================================================= */
function bindGroup(groupId, onSelect) {
  document.querySelectorAll(`#${groupId} button`).forEach((btn) => {
    btn.addEventListener("click", () => {
      selectInGroup(groupId, btn);
      onSelect(btn);
    });
  });
}

function bindEvents() {
  sliderEnergy.addEventListener("input", updatePrescriptionUI);
  sliderWillpower.addEventListener("input", updatePrescriptionUI);
  btnStart.addEventListener("click", () => startSession());
  $("btn-escape-hatch").addEventListener("click", () => startSession("reset"));
  btnPause.addEventListener("click", togglePause);
  $("btn-end-early").addEventListener("click", () => finishSession(false));
  $("btn-drift").addEventListener("click", () => {
    if (active?.type !== "focus") return;
    active.drifts += 1;
    $("drift-count").textContent = active.drifts;
    saveActive();
  });
  $("btn-save-session").addEventListener("click", savePostCheck);
  $("btn-discard-session").addEventListener("click", discardSession);

  tabs.ritual.addEventListener("click", goFocusTab);
  tabs.practice.addEventListener("click", () => showScreen("practice"));
  tabs.learn.addEventListener("click", () => showScreen("learn"));
  document.querySelectorAll("#mind-map .mind-area").forEach((btn) => {
    btn.addEventListener("click", () => onMindAreaTap(btn.dataset.area));
  });
  $("btn-demo-wander").addEventListener("click", demoWander);
  $("btn-demo-focus").addEventListener("click", demoFocus);
  $("btn-basics-practice").addEventListener("click", () => showScreen("practice"));
  window.addEventListener("resize", () => {
    if (mindDemo.current) moveAwareness(mindDemo.current);
  });
  tabs.insights.addEventListener("click", () => showScreen("insights"));

  bindGroup("focus-score-group", (b) => (selectedFocusScore = Number(b.dataset.score)));
  bindGroup("tag-group", (b) => (selectedTag = b.dataset.tag));
  bindGroup("presence-group", (b) => (selectedPresence = Number(b.dataset.score)));

  $("btn-edit-anchors").addEventListener("click", openAnchorEditor);
  $("btn-save-anchors").addEventListener("click", saveAnchors);
  $("btn-cancel-anchors").addEventListener("click", closeAnchorEditor);
  $("btn-anchor-return").addEventListener("click", anchorReturn);
  $("btn-anchor-done").addEventListener("click", anchorDone);
  $("btn-anchor-cancel").addEventListener("click", cancelAnchor);
  $("btn-anchor-save").addEventListener("click", saveAnchorLog);
  $("btn-returns-minus").addEventListener("click", () => {
    reflectReturns = Math.max(0, reflectReturns - 1);
    $("reflect-returns").textContent = reflectReturns;
    updateAnchorTeaching();
  });
  $("btn-returns-plus").addEventListener("click", () => {
    reflectReturns += 1;
    $("reflect-returns").textContent = reflectReturns;
    updateAnchorTeaching();
  });

  $("btn-export-json").addEventListener("click", exportJson);
  $("btn-export-csv").addEventListener("click", exportCsv);
  $("btn-export-json-2").addEventListener("click", exportJson);
  $("btn-import").addEventListener("click", () => $("input-import").click());
  $("input-import").addEventListener("change", (e) => {
    importBackup(e.target.files && e.target.files[0]);
    e.target.value = "";
  });
  $("btn-delete-all").addEventListener("click", deleteAllData);
  $("btn-open-guide").addEventListener("click", () => openGuide());
  $("btn-welcome-guide").addEventListener("click", () => openGuide());
  $("btn-welcome-dismiss").addEventListener("click", markGuideSeen);
  $("btn-data-guide").addEventListener("click", () => openGuide("guide-data"));
  $("btn-guide-start").addEventListener("click", goFocusTab);
  $("btn-error-dismiss").addEventListener("click", () => show("error-banner", false));

  // Browsers throttle timers in background tabs; re-sync as soon as we're visible again.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && active) tick();
  });

  // Keep multiple open tabs consistent.
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) store = loadStore();
    if (e.key === ACTIVE_KEY) {
      stopTicking();
      active = loadActive();
      restoreActive();
    }
    if (currentScreen === "insights") renderInsights();
  });
}

/* =========================================================
   Restore in-progress work after reload / closed tab
   ========================================================= */
function restoreActive() {
  if (!active) {
    if (currentScreen === "session" || currentScreen === "postcheck") showScreen("checkin");
    else if (currentScreen === "practice") renderPractice();
    return;
  }
  if (active.type === "focus") {
    if (active.phase === "post") {
      enterPostcheck();
    } else if (!active.isPaused && active.endTimeMs <= Date.now()) {
      // Timer ran out while the app was closed.
      active.phase = "post";
      active.completedFullDuration = true;
      saveActive();
      enterPostcheck();
    } else {
      enterSessionScreen();
    }
  } else if (active.type === "anchor") {
    if (active.phase === "reflect") {
      selectedPresence = 3;
      reflectReturns = active.returns;
      resetGroup("presence-group", "score", 3);
      $("reflect-returns").textContent = reflectReturns;
      $("anchor-reflect-name").textContent = active.name;
      updateAnchorTeaching();
    }
    showScreen("practice");
  }
}

/* =========================================================
   Service worker: network-first so edits always show up
   ========================================================= */
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (!/^https?:$/.test(location.protocol)) return; // not available on file://
  navigator.serviceWorker.register("./sw.js").catch((err) => {
    console.warn("Service worker registration failed; app still works online.", err);
  });
}

/* =========================================================
   Init
   ========================================================= */
function init() {
  bindEvents();
  updatePrescriptionUI();
  updateWelcome();
  active = loadActive();
  restoreActive();
  registerServiceWorker();
}

try {
  init();
} catch (err) {
  console.error(err);
  showError(`The app failed to start: ${err.message}. Try reloading.`);
}
