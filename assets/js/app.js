const STORAGE_KEY = "pinwai.teleprompter.v1";
const STATE_VERSION = 1;
const CONTROLS_HIDE_DELAY = 1000;
const CONTROLS_REVEAL_ZONE_RATIO = 0.62;
const PROMPTER_DRAG_THRESHOLD = 8;

const DEFAULT_SEGMENTS = [
  "【第一段：開場】\n\n今天這段影片，我想用最直接的方式，帶大家掌握這份講稿的重點。\n\n你可以把文字貼進設定面板，依照空白行自動分段，再用空白鍵控制播放與暫停。",
  "【第二段：節奏】\n\n錄影時，眼睛看著紅色提示線附近就好。\n\n每一段播完後，系統會先停住並準備下一段，讓你可以重新調整呼吸，不需要急著接下去。",
  "【第三段：收尾】\n\n如果要使用反射玻璃，可以打開左右鏡射或上下翻轉。\n\n完成設定後，也可以把整份講稿備份成 JSON，下次再匯入繼續使用。"
];

const defaultState = {
  title: "未命名講稿",
  segments: [...DEFAULT_SEGMENTS],
  currentSegment: 0,
  speed: 70,
  fontSize: 86,
  textWidth: 82,
  lineHeight: 1.35,
  cuePosition: 35,
  letterSpacing: 0,
  mirrorX: false,
  mirrorY: false,
  focusLine: true,
  autoAdvance: true,
  countdown: false
};

const state = {
  ...defaultState,
  isPlaying: false,
  playbackState: "idle",
  position: 0,
  lastFrame: 0,
  animationId: null,
  endDistance: 0,
  settingsOpen: false,
  settingsMode: "script",
  countdownActive: false
};

const dom = {};
let controlsHideTimer = null;
const prompterDrag = {
  active: false,
  pointerId: null,
  startY: 0,
  startPosition: 0,
  hasMoved: false,
  suppressClick: false
};

document.addEventListener("DOMContentLoaded", () => {
  bindDom();
  restoreState();
  bindEvents();
  registerServiceWorker();
  applyResponsiveDefaults();
  renderAll();
  openSettingsIfEmpty();
});

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }
  if (!location.protocol.startsWith("http")) {
    return;
  }
  navigator.serviceWorker.getRegistrations?.().then((registrations) => {
    registrations.forEach((registration) => {
      const scriptURL = registration.active?.scriptURL || registration.installing?.scriptURL || registration.waiting?.scriptURL || "";
      if (scriptURL.endsWith("/assets/sw.js")) {
        registration.unregister();
      }
    });
  });
  navigator.serviceWorker
    .register("sw.js")
    .then((registration) => registration.update())
    .catch((error) => console.warn("Service worker registration failed", error));
}

function bindDom() {
  Object.assign(dom, {
    root: document.documentElement,
    stage: document.getElementById("stage"),
    mirrorStage: document.getElementById("mirror-stage"),
    prompterArea: document.getElementById("prompter-area"),
    textContainer: document.getElementById("text-container"),
    prompterText: document.getElementById("prompter-text"),
    focusLine: document.getElementById("focus-line"),
    operationDock: document.querySelector(".operation-dock"),
    transport: document.querySelector(".transport"),
    meterbar: document.querySelector(".meterbar"),
    countdown: document.getElementById("countdown"),
    progressFill: document.getElementById("progress-fill"),
    progressLabel: document.getElementById("progress-label"),
    speedLabel: document.getElementById("speed-label"),
    segmentCounter: document.getElementById("segment-counter"),
    projectTitleDisplay: document.getElementById("project-title-display"),
    playbackStatus: document.getElementById("playback-status"),
    segmentStatus: document.getElementById("segment-status"),
    speedStatus: document.getElementById("speed-status"),
    saveStatus: document.getElementById("save-status"),
    saveStatusChip: document.getElementById("save-status-chip"),
    autoAdvanceStatus: document.getElementById("auto-advance-status"),
    countdownStatus: document.getElementById("countdown-status"),
    mirrorStatus: document.getElementById("mirror-status"),
    playbackStatusText: document.querySelector("#playback-status .status-chip__text"),
    segmentStatusText: document.querySelector("#segment-status .status-chip__text"),
    speedStatusText: document.querySelector("#speed-status .status-chip__text"),
    saveStatusText: document.querySelector("#save-status-chip .status-chip__text"),
    playToggle: document.getElementById("play-toggle"),
    playIcon: document.getElementById("play-icon"),
    restartAll: document.getElementById("restart-all"),
    restartSegment: document.getElementById("restart-segment"),
    previousSegment: document.getElementById("previous-segment"),
    nextSegment: document.getElementById("next-segment"),
    scriptEditorToggle: document.getElementById("script-editor-toggle"),
    fullscreenToggle: document.getElementById("fullscreen-toggle"),
    settingsToggle: document.getElementById("settings-toggle"),
    segmentsTab: document.getElementById("segments-tab"),
    settingsTab: document.getElementById("settings-tab"),
    settingsClose: document.getElementById("settings-close"),
    settingsOverlay: document.getElementById("settings-overlay"),
    settingsPanel: document.getElementById("settings-panel"),
    panelTabButtons: document.querySelectorAll("[data-panel-target]"),
    projectTitle: document.getElementById("project-title"),
    addSegment: document.getElementById("add-segment"),
    splitSegments: document.getElementById("split-segments"),
    clearScript: document.getElementById("clear-script"),
    restoreDefaults: document.getElementById("restore-defaults"),
    importScript: document.getElementById("import-script"),
    exportText: document.getElementById("export-text"),
    exportProject: document.getElementById("export-project"),
    fileInput: document.getElementById("file-input"),
    segmentsList: document.getElementById("segments-list"),
    segmentTemplate: document.getElementById("segment-template"),
    toastRegion: document.getElementById("toast-region"),
    speedSlider: document.getElementById("speed-slider"),
    speedValue: document.getElementById("speed-value"),
    fontSizeSlider: document.getElementById("font-size-slider"),
    fontSizeValue: document.getElementById("font-size-value"),
    textWidthSlider: document.getElementById("text-width-slider"),
    textWidthValue: document.getElementById("text-width-value"),
    lineHeightSlider: document.getElementById("line-height-slider"),
    lineHeightValue: document.getElementById("line-height-value"),
    cuePositionSlider: document.getElementById("cue-position-slider"),
    cuePositionValue: document.getElementById("cue-position-value"),
    letterSpacingSlider: document.getElementById("letter-spacing-slider"),
    letterSpacingValue: document.getElementById("letter-spacing-value"),
    mirrorX: document.getElementById("mirror-x"),
    mirrorY: document.getElementById("mirror-y"),
    focusLineToggle: document.getElementById("focus-line-toggle"),
    autoAdvance: document.getElementById("auto-advance"),
    countdownToggle: document.getElementById("countdown-toggle")
  });
}

function restoreState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    const merged = sanitizeProject(saved, { source: "localStorage" });
    Object.assign(state, merged);
  } catch (error) {
    console.warn("Failed to restore teleprompter state", error);
  }
}

function sanitizeProject(value) {
  const source = value && typeof value === "object" ? value : {};
  const version = Number.isFinite(Number(source.version)) ? Number(source.version) : 0;
  const settings = source.settings && typeof source.settings === "object" ? source.settings : source;

  const rawSegments = Array.isArray(settings.segments)
    ? settings.segments
    : source.segments && Array.isArray(source.segments)
      ? source.segments
      : [...DEFAULT_SEGMENTS];

  const segments = rawSegments
    .map((segment) => String(segment ?? ""))
    .filter((segment) => segment.trim().length > 0);

  const normalized = {
    title: String(settings.title ?? source.title ?? defaultState.title).trim() || defaultState.title,
    segments: segments.length ? segments : [""],
    currentSegment: clamp(Math.floor(toFiniteNumber(settings.currentSegment ?? source.currentSegment, 0)), 0, Math.max(segments.length - 1, 0)),
    speed: toRangeNumber(settings.speed, defaultState.speed, 20, 220),
    fontSize: toRangeNumber(settings.fontSize, defaultState.fontSize, 34, 156),
    textWidth: toRangeNumber(settings.textWidth, defaultState.textWidth, 44, 96),
    lineHeight: toRangeNumber(settings.lineHeight, defaultState.lineHeight, 1.05, 1.7),
    cuePosition: toRangeNumber(settings.cuePosition, defaultState.cuePosition, 24, 52),
    letterSpacing: toRangeNumber(settings.letterSpacing, defaultState.letterSpacing, 0, 6),
    mirrorX: Boolean(settings.mirrorX),
    mirrorY: Boolean(settings.mirrorY),
    focusLine: settings.focusLine !== false,
    autoAdvance: settings.autoAdvance !== false,
    countdown: Boolean(settings.countdown),
    isPlaying: false,
    playbackState: "idle",
    position: 0,
    lastFrame: 0,
    animationId: null,
    endDistance: 0,
    settingsOpen: false,
    countdownActive: false,
    version: version >= 1 ? Math.min(version, STATE_VERSION) : 1
  };

  return {
    ...defaultState,
    ...normalized,
    ...versionMigrationSettings(version),
  };
}

function toRangeNumber(value, fallback, min, max) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return clamp(numeric, min, max);
}

function toFiniteNumber(value, fallback) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function versionMigrationSettings(version) {
  if (version >= 1) return {};
  return {};
}

function bindEvents() {
  dom.playToggle.addEventListener("click", (event) => {
    event.stopPropagation();
    togglePlayback();
  });
  dom.prompterArea.addEventListener("click", handlePrompterClick);
  dom.prompterArea.addEventListener("pointerdown", handlePrompterPointerDown);
  dom.prompterArea.addEventListener("pointermove", handlePrompterPointerMove);
  dom.prompterArea.addEventListener("pointerup", handlePrompterPointerEnd);
  dom.prompterArea.addEventListener("pointercancel", handlePrompterPointerCancel);
  dom.prompterArea.addEventListener("wheel", handlePrompterWheel, { passive: false });
  dom.restartSegment.addEventListener("click", (event) => {
    event.stopPropagation();
    resetSegment();
  });
  dom.restartAll.addEventListener("click", (event) => {
    event.stopPropagation();
    loadSegment(0);
  });
  dom.previousSegment.addEventListener("click", (event) => {
    event.stopPropagation();
    loadSegment(Math.max(0, state.currentSegment - 1));
  });
  dom.nextSegment.addEventListener("click", (event) => {
    event.stopPropagation();
    loadSegment(Math.min(state.segments.length - 1, state.currentSegment + 1));
  });
  dom.fullscreenToggle.addEventListener("click", toggleFullscreen);

  dom.scriptEditorToggle.addEventListener("click", () => openSettingsPanel("script"));
  dom.settingsToggle.addEventListener("click", () => openSettingsPanel("params"));
  dom.segmentsTab.addEventListener("click", () => openSettingsPanel("script"));
  dom.settingsTab.addEventListener("click", () => openSettingsPanel("params"));
  dom.settingsClose.addEventListener("click", () => toggleSettings(false));
  dom.settingsOverlay.addEventListener("click", () => toggleSettings(false));
  dom.operationDock.addEventListener("pointerdown", () => showPlaybackControls(), { passive: true });
  dom.operationDock.addEventListener("click", () => scheduleControlsHide());
  dom.transport.addEventListener("focusin", () => showPlaybackControls());
  document.addEventListener("click", handleControlRevealClick, true);
  dom.panelTabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const target = button.dataset.panelTarget;
      setActivePanelTab(target);
      scrollToPanelSection(target);
    });
  });

  dom.projectTitle?.addEventListener("input", (event) => {
    state.title = event.target.value.trim() || defaultState.title;
    renderChrome();
    scheduleSave();
  });

  dom.addSegment.addEventListener("click", addSegment);
  dom.splitSegments?.addEventListener("click", autoSplitSegments);
  dom.clearScript.addEventListener("click", clearScript);
  dom.restoreDefaults?.addEventListener("click", restoreDefaults);
  dom.importScript?.addEventListener("click", () => dom.fileInput?.click());
  dom.fileInput?.addEventListener("change", importFile);
  dom.exportText?.addEventListener("click", exportText);
  dom.exportProject?.addEventListener("click", exportProject);
  dom.segmentsList.addEventListener("input", handleSegmentInput);
  dom.segmentsList.addEventListener("click", handleSegmentClick);

  bindRange(dom.speedSlider, "speed", renderSpeed);
  bindRange(dom.fontSizeSlider, "fontSize", renderTypography);
  bindRange(dom.textWidthSlider, "textWidth", renderTypography);
  bindRange(dom.lineHeightSlider, "lineHeight", renderTypography);
  bindRange(dom.cuePositionSlider, "cuePosition", renderTypography);
  bindRange(dom.letterSpacingSlider, "letterSpacing", renderTypography);

  bindToggle(dom.mirrorX, "mirrorX", renderMirror);
  bindToggle(dom.mirrorY, "mirrorY", renderMirror);
  bindToggle(dom.focusLineToggle, "focusLine", renderStageOptions);
  bindToggle(dom.autoAdvance, "autoAdvance", renderStageOptions);
  bindToggle(dom.countdownToggle, "countdown", renderStageOptions);

  document.addEventListener("keydown", handleKeyboard);
  window.addEventListener("resize", () => {
    preserveProgressOnResize();
    syncSettingsLayout();
  });

  syncSettingsLayout();
  showPlaybackControls();
}

function handlePrompterClick(event) {
  if (prompterDrag.suppressClick) {
    event.preventDefault();
    event.stopPropagation();
    prompterDrag.suppressClick = false;
    return;
  }

  togglePlayback();
  scheduleControlsHide();
}

function handlePrompterPointerDown(event) {
  if (state.settingsOpen || state.countdownActive) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;

  prompterDrag.active = true;
  prompterDrag.pointerId = event.pointerId;
  prompterDrag.startY = event.clientY;
  prompterDrag.startPosition = state.position;
  prompterDrag.hasMoved = false;
  prompterDrag.suppressClick = false;
  dom.prompterArea.classList.add("is-gesture-ready");
  dom.prompterArea.setPointerCapture?.(event.pointerId);
}

function handlePrompterPointerMove(event) {
  if (!prompterDrag.active || event.pointerId !== prompterDrag.pointerId) return;

  const deltaY = event.clientY - prompterDrag.startY;
  if (!prompterDrag.hasMoved && Math.abs(deltaY) < PROMPTER_DRAG_THRESHOLD) return;

  if (!prompterDrag.hasMoved) {
    prompterDrag.hasMoved = true;
    prompterDrag.suppressClick = true;
    dom.prompterArea.classList.add("is-dragging");
    if (state.isPlaying) {
      pause();
    }
  }

  event.preventDefault();
  setPromptPosition(prompterDrag.startPosition - deltaY);
}

function handlePrompterPointerEnd(event) {
  if (!prompterDrag.active || event.pointerId !== prompterDrag.pointerId) return;

  const moved = prompterDrag.hasMoved;
  dom.prompterArea.releasePointerCapture?.(event.pointerId);
  resetPrompterDrag({ keepSuppressClick: moved });

  if (moved) {
    event.preventDefault();
    scheduleControlsHide();
  }
}

function handlePrompterPointerCancel() {
  resetPrompterDrag();
}

function handlePrompterWheel(event) {
  if (state.settingsOpen || state.countdownActive) return;

  const delta = normalizeWheelDelta(event);
  if (Math.abs(delta) < 1) return;

  event.preventDefault();
  if (state.isPlaying) {
    pause();
  }
  setPromptPosition(state.position + delta);
  showPlaybackControls();
}

function normalizeWheelDelta(event) {
  if (event.deltaMode === 1) {
    return event.deltaY * Math.max(18, state.fontSize * 0.35);
  }
  if (event.deltaMode === 2) {
    return event.deltaY * (dom.prompterArea.clientHeight || window.innerHeight);
  }
  return event.deltaY;
}

function resetPrompterDrag(options = {}) {
  const keepSuppressClick = Boolean(options.keepSuppressClick && prompterDrag.suppressClick);
  prompterDrag.active = false;
  prompterDrag.pointerId = null;
  prompterDrag.startY = 0;
  prompterDrag.startPosition = 0;
  prompterDrag.hasMoved = false;
  prompterDrag.suppressClick = keepSuppressClick;
  dom.prompterArea.classList.remove("is-gesture-ready", "is-dragging");

  if (keepSuppressClick) {
    window.setTimeout(() => {
      prompterDrag.suppressClick = false;
    }, 350);
  }
}

function isDrawerMode() {
  return true;
}

function syncSettingsLayout() {
  dom.settingsPanel.classList.toggle("is-open", state.settingsOpen);
  dom.settingsPanel.dataset.mode = state.settingsMode;
  dom.settingsPanel.setAttribute("aria-hidden", String(!state.settingsOpen));
  dom.settingsOverlay.hidden = !state.settingsOpen;
  document.body.classList.toggle("is-settings-open", state.settingsOpen);
  document.body.classList.toggle("is-script-editor-open", state.settingsOpen && state.settingsMode === "script");
  document.body.classList.toggle("is-params-open", state.settingsOpen && state.settingsMode === "params");
  if (state.settingsOpen) {
    clearControlsHideTimer();
    document.body.classList.remove("controls-hidden");
    document.body.classList.add("controls-visible");
  } else {
    scheduleControlsHide();
  }
}

function handleControlRevealClick(event) {
  if (!document.body.classList.contains("controls-hidden")) return;
  if (state.settingsOpen) return;

  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest(".settings-panel, .settings-overlay, .header-actions")) return;
  if (event.clientY < window.innerHeight * CONTROLS_REVEAL_ZONE_RATIO) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  showPlaybackControls();
}

function showPlaybackControls(options = {}) {
  document.body.classList.remove("controls-hidden");
  document.body.classList.add("controls-visible");

  if (options.autoHide === false) {
    clearControlsHideTimer();
    return;
  }

  scheduleControlsHide();
}

function scheduleControlsHide() {
  clearControlsHideTimer();
  if (state.settingsOpen) return;
  controlsHideTimer = window.setTimeout(hidePlaybackControls, CONTROLS_HIDE_DELAY);
}

function hidePlaybackControls() {
  if (state.settingsOpen) return;
  document.body.classList.add("controls-hidden");
  document.body.classList.remove("controls-visible");
}

function clearControlsHideTimer() {
  if (!controlsHideTimer) return;
  window.clearTimeout(controlsHideTimer);
  controlsHideTimer = null;
}

function bindRange(input, key, render) {
  input.addEventListener("input", (event) => {
    state[key] = Number(event.target.value);
    render();
    updateProgress();
    scheduleSave();
  });
}

function bindToggle(input, key, render) {
  input.addEventListener("change", (event) => {
    state[key] = event.target.checked;
    render();
    scheduleSave();
  });
}

function applyResponsiveDefaults() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored || window.innerWidth > 640) return;
  state.fontSize = 56;
  state.textWidth = 90;
}

function openSettingsIfEmpty() {
  syncSettingsLayout();
}

function renderAll() {
  renderChrome();
  renderControls();
  renderSegments();
  renderTypography();
  renderMirror();
  renderStageOptions();
  renderSpeed();
  updateStatusChips();
  loadSegment(state.currentSegment, { silent: true });
  updateProgress();
}

function renderChrome() {
  const title = state.title || defaultState.title;
  if (dom.projectTitle) {
    dom.projectTitle.value = title === defaultState.title ? "" : title;
  }
  dom.projectTitleDisplay.textContent = title;
}

function renderControls() {
  dom.speedSlider.value = state.speed;
  dom.fontSizeSlider.value = state.fontSize;
  dom.textWidthSlider.value = state.textWidth;
  dom.lineHeightSlider.value = state.lineHeight;
  dom.cuePositionSlider.value = state.cuePosition;
  dom.letterSpacingSlider.value = state.letterSpacing;
  dom.mirrorX.checked = state.mirrorX;
  dom.mirrorY.checked = state.mirrorY;
  dom.focusLineToggle.checked = state.focusLine;
  dom.autoAdvance.checked = state.autoAdvance;
  dom.countdownToggle.checked = state.countdown;
  updateStatusChips();
}

function renderSegments() {
  dom.segmentsList.replaceChildren();

  state.segments.forEach((text, index) => {
    const fragment = dom.segmentTemplate.content.cloneNode(true);
    const item = fragment.querySelector(".segment-item");
    const title = fragment.querySelector(".segment-title");
    const textarea = fragment.querySelector(".segment-textarea");
    const charCount = fragment.querySelector(".char-count");

    item.dataset.index = String(index);
    item.classList.toggle("is-active", index === state.currentSegment);
    title.textContent = `段落 ${index + 1}`;
    title.dataset.action = "select";
    title.dataset.index = String(index);
    textarea.dataset.index = String(index);
    textarea.value = text;
    charCount.textContent = `${text.replace(/\s/g, "").length} 字`;

    const moveUp = fragment.querySelector('[data-action="move-up"]');
    const moveDown = fragment.querySelector('[data-action="move-down"]');
    const deleteButton = fragment.querySelector('[data-action="delete"]');
    moveUp.disabled = index === 0;
    moveDown.disabled = index === state.segments.length - 1;
    deleteButton.disabled = state.segments.length === 1;

    dom.segmentsList.appendChild(fragment);
  });
}

function renderTypography() {
  dom.root.style.setProperty("--stage-font-size", `${state.fontSize}px`);
  dom.root.style.setProperty("--stage-text-width", `${state.textWidth}%`);
  dom.root.style.setProperty("--stage-line-height", String(state.lineHeight));
  dom.root.style.setProperty("--cue-position", `${state.cuePosition}%`);
  dom.root.style.setProperty("--stage-letter-spacing", `${state.letterSpacing}px`);

  dom.fontSizeValue.textContent = `${state.fontSize} px`;
  dom.textWidthValue.textContent = `${state.textWidth}%`;
  dom.lineHeightValue.textContent = state.lineHeight.toFixed(2);
  dom.cuePositionValue.textContent = `${state.cuePosition}%`;
  dom.letterSpacingValue.textContent = `${state.letterSpacing} px`;
  recalculateEndDistance();
}

function renderMirror() {
  const transforms = [];
  if (state.mirrorX) transforms.push("scaleX(-1)");
  if (state.mirrorY) transforms.push("scaleY(-1)");
  dom.mirrorStage.style.transform = transforms.join(" ");
  updateStatusChips();
}

function renderStageOptions() {
  dom.focusLine.hidden = !state.focusLine;
  updateStatusChips();
}

function renderSpeed() {
  const label = `${state.speed} px/s`;
  dom.speedValue.textContent = label;
  dom.speedLabel.textContent = label;
  updateStatusChips();
}

function updateStatusChips() {
  const playbackText = state.playbackState === "playing"
    ? "播放中"
    : state.playbackState === "paused"
      ? "已暫停"
      : "待機";
  dom.playbackStatusText.textContent = state.countdownActive ? "倒數中" : playbackText;
  dom.playbackStatus.classList.toggle("status-chip--playing", state.playbackState === "playing");
  dom.playbackStatus.classList.toggle("status-chip--ready", state.playbackState === "idle");
  dom.playbackStatus.classList.toggle("status-chip--paused", state.playbackState === "paused");

  dom.segmentStatusText.textContent = `${state.currentSegment + 1} / ${state.segments.length}`;
  dom.speedStatusText.textContent = `${state.speed} px/s`;
  dom.saveStatusText.textContent = dom.saveStatus.textContent;

  dom.autoAdvanceStatus.hidden = !state.autoAdvance;
  dom.countdownStatus.hidden = !state.countdown;
  if (!dom.countdownStatus.hidden) {
    dom.countdownStatus.querySelector(".status-chip__text").textContent = "倒數";
  }

  const mirrorActive = state.mirrorX || state.mirrorY;
  dom.mirrorStatus.hidden = !mirrorActive;
}

function loadSegment(index, options = {}) {
  pause();
  state.playbackState = "idle";
  state.currentSegment = clamp(index, 0, state.segments.length - 1);
  state.position = 0;
  dom.prompterText.textContent = state.segments[state.currentSegment] || "";
  dom.segmentCounter.textContent = `${state.currentSegment + 1} / ${state.segments.length}`;
  recalculateEndDistance();
  applyPromptPosition();
  updateStatusChips();
  updateTransportState();
  updateProgress(state.endDistance);
  renderSegments();
  if (!options.silent) {
    scheduleSave();
  }
}

function resetSegment(options = {}) {
  const wasPlaying = Boolean(options.keepPlaying);
  pause();
  state.position = 0;
  state.lastFrame = performance.now();
  applyPromptPosition();
  updateProgress();
  if (wasPlaying) {
    startNow();
  }
}

function setPromptPosition(value) {
  const endDistance = state.endDistance || recalculateEndDistance();
  state.position = clamp(value, 0, Math.max(0, endDistance));
  applyPromptPosition();
  updateProgress(endDistance);
}

function applyPromptPosition() {
  dom.textContainer.style.transform = `translate3d(0, -${state.position}px, 0)`;
}

function updateTransportState() {
  dom.previousSegment.disabled = state.currentSegment === 0;
  dom.nextSegment.disabled = state.currentSegment >= state.segments.length - 1;

  dom.previousSegment.setAttribute("aria-label", dom.previousSegment.disabled ? "已在第一段" : "上一段");
  dom.nextSegment.setAttribute("aria-label", dom.nextSegment.disabled ? "已在最後一段" : "下一段");
}

async function togglePlayback() {
  if (state.countdownActive) return;
  if (state.isPlaying) {
    pause();
    return;
  }
  if (state.countdown) {
    await runCountdown();
  }
  startNow();
}

function startNow() {
  toggleSettings(false);
  showPlaybackControls();
  recalculateEndDistance();
  state.position = clamp(state.position, 0, Math.max(0, state.endDistance - 1));
  state.isPlaying = true;
  state.playbackState = "playing";
  state.lastFrame = performance.now();
  updatePlayUi();
  state.animationId = requestAnimationFrame(step);
}

function pause() {
  state.isPlaying = false;
  if (state.playbackState === "playing") {
    state.playbackState = "paused";
  }
  cancelAnimationFrame(state.animationId);
  updatePlayUi();
  showPlaybackControls();
}

function updatePlayUi() {
  dom.playToggle.classList.toggle("is-playing", state.isPlaying);
  dom.playToggle.setAttribute("aria-label", state.isPlaying ? "暫停" : "播放");
  dom.playIcon.className = state.isPlaying ? "ph ph-pause" : "ph ph-play";
  dom.playToggle.title = state.isPlaying ? "暫停" : "播放";
  updateStatusChips();
}

function step(now) {
  if (!state.isPlaying) return;

  const delta = Math.min(now - state.lastFrame, 80);
  state.lastFrame = now;
  state.position += state.speed * (delta / 1000);
  applyPromptPosition();

  const end = state.endDistance || getEndDistance();
  updateProgress(end);

  if (state.position >= end) {
    finishSegment();
    return;
  }

  state.animationId = requestAnimationFrame(step);
}

function getEndDistance() {
  const viewport = dom.prompterArea.clientHeight || window.innerHeight;
  const textHeight = dom.prompterText.offsetHeight || viewport;
  return Math.max(viewport * 0.58 + textHeight + viewport * 0.12, viewport);
}

function recalculateEndDistance() {
  state.endDistance = getEndDistance();
  return state.endDistance;
}

function preserveProgressOnResize() {
  const wasPlaying = state.isPlaying;
  if (wasPlaying) {
    pause();
  }

  const safeEndDistance = getEndDistance();
  const ratio = state.endDistance > 0 ? state.position / state.endDistance : 0;
  state.endDistance = safeEndDistance;
  state.position = ratio ? clamp(ratio * safeEndDistance, 0, safeEndDistance) : state.position;
  applyPromptPosition();
  updateProgress(state.endDistance);
  updateStatusChips();

  if (wasPlaying) {
    startNow();
  }
}

function updateProgress(endDistance = state.endDistance || getEndDistance()) {
  const percent = clamp((state.position / endDistance) * 100, 0, 100);
  dom.progressFill.style.width = `${percent}%`;
  dom.progressLabel.textContent = `${Math.round(percent)}%`;
}

function finishSegment() {
  pause();
  if (state.autoAdvance && state.currentSegment < state.segments.length - 1) {
    loadSegment(state.currentSegment + 1);
    showToast("已準備下一段");
  } else {
    setPromptPosition(getEndDistance());
    updateProgress();
  }
}

function addSegment() {
  state.segments.push("");
  state.currentSegment = state.segments.length - 1;
  renderSegments();
  loadSegment(state.currentSegment);
  scheduleSave();
  requestAnimationFrame(() => {
    const textarea = dom.segmentsList.querySelector(`[data-index="${state.currentSegment}"].segment-textarea`);
    textarea?.focus();
  });
}

function autoSplitSegments() {
  const source = state.segments.join("\n\n").trim();
  if (!source) {
    showToast("目前沒有可分段的文字");
    return;
  }
  const split = source.split(/\n\s*\n+/).map((segment) => segment.trim()).filter(Boolean);
  if (!split.length) return;
  state.segments = split;
  loadSegment(0);
  showToast(`已分成 ${split.length} 段`);
}

function clearScript() {
  const ok = window.confirm("確定要清空目前講稿嗎？");
  if (!ok) return;
  state.segments = [""];
  loadSegment(0);
  showToast("講稿已清空");
}

function restoreDefaults() {
  const ok = window.confirm("確定要載入預設稿並重置設定嗎？");
  if (!ok) return;
  Object.assign(state, sanitizeProject(defaultState));
  renderAll();
  scheduleSave();
  showToast("已恢復預設稿");
}

function handleSegmentInput(event) {
  const textarea = event.target.closest(".segment-textarea");
  if (!textarea) return;

  const index = Number(textarea.dataset.index);
  state.segments[index] = textarea.value;
  const item = textarea.closest(".segment-item");
  item.querySelector(".char-count").textContent = `${textarea.value.replace(/\s/g, "").length} 字`;

  if (index === state.currentSegment) {
    dom.prompterText.textContent = textarea.value;
    recalculateEndDistance();
    setPromptPosition(state.position);
  }
  scheduleSave();
}

function handleSegmentClick(event) {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const item = target.closest(".segment-item");
  const index = Number(target.dataset.index ?? item?.dataset.index);
  const action = target.dataset.action;

  if (action === "select") {
    loadSegment(index);
    return;
  }

  if (action === "delete") {
    removeSegment(index);
    return;
  }

  if (action === "duplicate") {
    state.segments.splice(index + 1, 0, state.segments[index]);
    loadSegment(index + 1);
    return;
  }

  if (action === "move-up" && index > 0) {
    swapSegments(index, index - 1);
  }

  if (action === "move-down" && index < state.segments.length - 1) {
    swapSegments(index, index + 1);
  }
}

function removeSegment(index) {
  if (state.segments.length <= 1) return;
  state.segments.splice(index, 1);
  const nextIndex = clamp(index <= state.currentSegment ? state.currentSegment - 1 : state.currentSegment, 0, state.segments.length - 1);
  loadSegment(nextIndex);
  showToast("段落已刪除");
}

function swapSegments(from, to) {
  const next = [...state.segments];
  [next[from], next[to]] = [next[to], next[from]];
  state.segments = next;
  state.currentSegment = state.currentSegment === from ? to : state.currentSegment === to ? from : state.currentSegment;
  loadSegment(state.currentSegment);
}

function importFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || "");
    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(text);
        Object.assign(state, sanitizeProject(parsed, { source: "json" }));
      } else {
        const segments = text.split(/\n\s*\n+/).map((segment) => segment.trim()).filter(Boolean);
        state.title = file.name.replace(/\.[^.]+$/, "") || state.title;
        state.segments = segments.length ? segments : [text];
      }
      state.currentSegment = 0;
      renderAll();
      scheduleSave();
      showToast("匯入完成");
    } catch (error) {
      console.error(error);
      showToast("匯入失敗，請確認檔案格式");
    } finally {
      dom.fileInput.value = "";
    }
  };
  reader.readAsText(file);
}

function exportText() {
  const filename = `${safeFilename(state.title)}.txt`;
  downloadFile(filename, state.segments.join("\n\n---\n\n"), "text/plain;charset=utf-8");
}

function exportProject() {
  const project = pickPersistedState();
  const filename = `${safeFilename(state.title)}.teleprompter.json`;
  downloadFile(filename, JSON.stringify(project, null, 2), "application/json;charset=utf-8");
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function safeFilename(value) {
  return String(value || "teleprompter")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .slice(0, 80) || "teleprompter";
}

function toggleSettings(force) {
  state.settingsOpen = typeof force === "boolean" ? force : !state.settingsOpen;
  syncSettingsLayout();
}

function openSettingsPanel(mode = "script") {
  if (state.isPlaying) {
    pause();
  }
  const normalizedMode = mode === "params" || mode === "reading-controls" || mode === "stage-controls"
    ? "params"
    : "script";
  state.settingsMode = normalizedMode;
  const sectionId = normalizedMode === "params" ? "reading-controls" : "script-section";
  toggleSettings(true);
  setActivePanelTab(sectionId);
  requestAnimationFrame(() => scrollToPanelSection(sectionId));
}

function setActivePanelTab(sectionId) {
  dom.panelTabButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.panelTarget === sectionId);
  });
}

function scrollToPanelSection(sectionId) {
  const section = document.getElementById(sectionId);
  const scrollArea = dom.settingsPanel.querySelector(".settings-panel__body");
  if (!section) return;
  if (!scrollArea) return;

  const targetTop = sectionId === "script-section"
    ? 0
    : scrollArea.scrollTop + section.getBoundingClientRect().top - scrollArea.getBoundingClientRect().top;
  scrollArea.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
}

async function runCountdown() {
  if (state.countdownActive) return;
  state.countdownActive = true;
  updateStatusChips();
  dom.countdown.hidden = false;
  for (const value of ["3", "2", "1"]) {
    dom.countdown.textContent = value;
    await wait(640);
  }
  dom.countdown.hidden = true;
  dom.countdown.textContent = "";
  state.countdownActive = false;
  updateStatusChips();
}

function handleKeyboard(event) {
  if (isTypingTarget(event.target)) return;

  if (event.code === "Space") {
    event.preventDefault();
    togglePlayback();
  }

  if (event.key === "Escape") {
    toggleSettings(false);
  }

  if (event.key === "ArrowLeft") {
    loadSegment(Math.max(0, state.currentSegment - 1));
  }

  if (event.key === "ArrowRight") {
    loadSegment(Math.min(state.segments.length - 1, state.currentSegment + 1));
  }

  if (event.key === "ArrowUp") {
    event.preventDefault();
    state.speed = clamp(state.speed + 5, 20, 220);
    renderControls();
    renderSpeed();
    scheduleSave();
  }

  if (event.key === "ArrowDown") {
    event.preventDefault();
    state.speed = clamp(state.speed - 5, 20, 220);
    renderControls();
    renderSpeed();
    scheduleSave();
  }

  if (event.key.toLowerCase() === "f") {
    toggleFullscreen();
  }
}

function isTypingTarget(target) {
  const tag = target?.tagName?.toLowerCase();
  return tag === "input" || tag === "textarea" || target?.isContentEditable;
}

let saveTimer = null;
function scheduleSave() {
  dom.saveStatus.textContent = "保存中...";
  updateStatusChips();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pickPersistedState()));
    dom.saveStatus.textContent = "已保存";
    updateStatusChips();
  }, 220);
}

function pickPersistedState() {
  return {
    version: STATE_VERSION,
    title: state.title,
    segments: state.segments,
    currentSegment: state.currentSegment,
    settings: {
      speed: state.speed,
      fontSize: state.fontSize,
      textWidth: state.textWidth,
      lineHeight: state.lineHeight,
      cuePosition: state.cuePosition,
      letterSpacing: state.letterSpacing,
      mirrorX: state.mirrorX,
      mirrorY: state.mirrorY,
      focusLine: state.focusLine,
      autoAdvance: state.autoAdvance,
      countdown: state.countdown
    }
  };
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  dom.toastRegion.appendChild(toast);
  setTimeout(() => toast.remove(), 2600);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
