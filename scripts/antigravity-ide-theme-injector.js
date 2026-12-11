/**
 * ==============================================================================
 * ANTIGRAVITY IDE THEME INJECTOR - v1 (ON-DEMAND CDP, TRUSTED TYPES SAFE)
 * ==============================================================================
 * - Targets VS Code Workbench DOM (.monaco-workbench) inside Antigravity IDE
 * - Zero raw HTML string injection (Trusted Types compliant)
 * - Zero polling & zero MutationObserver (zero typing/scroll overhead)
 * - Shares config schema & presets with Antigravity Desktop via bootstrap
 * ==============================================================================
 */

(function () {
  'use strict';

  const IDS = [
    'ag-ide-panel-styles',
    'ag-ide-global-styles',
    'ag-ide-bg',
    'ag-ide-theme-fab',
    'ag-ide-theme-modal'
  ];

  // Cleanup previous instances so --force is idempotent
  if (window.__ag_ide_keydown_handler) {
    try {
      document.removeEventListener('keydown', window.__ag_ide_keydown_handler, true);
    } catch (e) {}
    window.__ag_ide_keydown_handler = null;
  }
  IDS.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.remove();
  });

  const bootstrap = window.__ag_ide_bootstrap || {};
  const STORAGE_KEY = bootstrap.storageKey || 'ag_desktop_theme_config_v10';
  const PRESETS = Array.isArray(bootstrap.presets) && bootstrap.presets.length
    ? bootstrap.presets
    : [
        {
          id: 'kanagawa_wave',
          name: '🌊 Kanagawa Wave & Ocean',
          desc: 'Sóng biển Kanagawa Nhật Bản cổ điển huyền thoại',
          url: ''
        },
        {
          id: 'windows_xp_bliss',
          name: '🌿 Windows XP Bliss 4K',
          desc: 'Đồi cỏ xanh mướt & bầu trời trong lành kinh điển',
          url: ''
        }
      ];

  const defaultConfig = {
    enabled: true,
    backgroundUrl: (PRESETS[0] && PRESETS[0].url) || '',
    bgBrightness: 1.0,
    bgBlur: 0,
    transparencyPercent: 80
  };

  function resolvePresetUrl(val) {
    if (!val || typeof val !== 'string') return '';
    const byId = PRESETS.find((p) => p.id === val);
    if (byId && byId.url) return byId.url;
    if (val.includes('kanagawa') && !val.startsWith('http') && !val.startsWith('data:')) {
      const k = PRESETS.find((p) => p.id === 'kanagawa_wave');
      if (k && k.url) return k.url;
    }
    if (val.includes('bliss') && !val.startsWith('http') && !val.startsWith('data:')) {
      const b = PRESETS.find((p) => p.id === 'windows_xp_bliss');
      if (b && b.url) return b.url;
    }
    return val;
  }

  function sanitizeConfig(raw) {
    const merged = Object.assign({}, defaultConfig, raw || {});
    merged.enabled = merged.enabled !== false;
    merged.bgBrightness = Number.isFinite(Number(merged.bgBrightness))
      ? Math.max(0.5, Math.min(1.5, Number(merged.bgBrightness)))
      : 1.0;
    merged.bgBlur = Number.isFinite(Number(merged.bgBlur))
      ? Math.max(0, Math.min(15, Math.round(Number(merged.bgBlur))))
      : 0;
    merged.transparencyPercent = Number.isFinite(Number(merged.transparencyPercent))
      ? Math.max(30, Math.min(95, Math.round(Number(merged.transparencyPercent))))
      : 80;
    const resolved = resolvePresetUrl(merged.backgroundUrl);
    merged.backgroundUrl = resolved || defaultConfig.backgroundUrl;
    return merged;
  }

  let initialRaw = null;
  try {
    const localStr = localStorage.getItem(STORAGE_KEY);
    if (localStr) initialRaw = JSON.parse(localStr);
  } catch (e) {}

  if ((!initialRaw || !initialRaw.backgroundUrl) && bootstrap.diskConfig && typeof bootstrap.diskConfig === 'object') {
    initialRaw = Object.assign({}, initialRaw || {}, bootstrap.diskConfig);
  }

  let config = sanitizeConfig(initialRaw);
  if (bootstrap.forceEnable === true) {
    config.enabled = true;
  }

  function saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (e) {
      console.warn('[IDEThemeInjector] localStorage save failed:', e);
    }
  }

  let saveTimer = null;
  function saveConfigDebounced() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveConfig, 150);
  }

  saveConfig();

  // 1. PANEL & FAB STYLES
  const panelStyleEl = document.createElement('style');
  panelStyleEl.id = 'ag-ide-panel-styles';
  panelStyleEl.textContent = `
    #ag-ide-theme-fab {
      position: fixed;
      top: 5px;
      right: 310px;
      height: 24px;
      z-index: 2500;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 0 10px;
      border-radius: 9999px;
      background: rgba(15, 20, 30, 0.88);
      border: 1px solid rgba(230, 195, 132, 0.45);
      color: #EAE6D3;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
      transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
      user-select: none;
      -webkit-app-region: no-drag;
    }
    #ag-ide-theme-fab:hover {
      transform: translateY(-1px);
      background: rgba(24, 34, 50, 0.96);
      border-color: #E6C384;
      color: #E6C384;
    }

    #ag-ide-theme-modal {
      position: fixed;
      inset: 0;
      z-index: 3000;
      display: none;
      align-items: center;
      justify-content: center;
      background: rgba(6, 9, 14, 0.68);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #EAE6D3;
    }
    #ag-ide-theme-modal.open {
      display: flex;
    }

    .ag-ide-dialog {
      width: 660px;
      max-width: calc(100vw - 32px);
      max-height: calc(100vh - 40px);
      overflow-y: auto;
      background: rgba(15, 20, 29, 0.97);
      border: 1px solid rgba(126, 156, 216, 0.28);
      border-radius: 14px;
      padding: 20px 22px;
      box-shadow: 0 20px 54px rgba(0, 0, 0, 0.65);
      display: flex;
      flex-direction: column;
      gap: 14px;
      box-sizing: border-box;
    }

    .ag-ide-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      border-bottom: 1px solid rgba(126, 156, 216, 0.18);
      padding-bottom: 12px;
    }
    .ag-ide-title {
      font-size: 18px;
      font-weight: 600;
      color: #EAE6D3;
      margin: 0;
    }
    .ag-ide-subtitle {
      font-size: 12px;
      color: #CFC8A3;
      margin: 3px 0 0 0;
    }
    .ag-ide-toggle-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
      background: rgba(255, 255, 255, 0.05);
      padding: 6px 12px;
      border-radius: 20px;
      border: 1px solid rgba(126, 156, 216, 0.20);
      flex-shrink: 0;
    }
    .ag-ide-status {
      font-size: 12px;
      font-weight: 600;
    }

    .ag-ide-switch {
      position: relative;
      display: inline-block;
      width: 40px;
      height: 22px;
    }
    .ag-ide-switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    .ag-ide-slider {
      position: absolute;
      cursor: pointer;
      inset: 0;
      background-color: #2A2A37;
      border: 1px solid rgba(126, 156, 216, 0.25);
      border-radius: 24px;
      transition: 0.2s;
    }
    .ag-ide-slider::before {
      position: absolute;
      content: "";
      height: 14px;
      width: 14px;
      left: 3px;
      bottom: 3px;
      background-color: #EAE6D3;
      border-radius: 50%;
      transition: 0.2s;
    }
    .ag-ide-switch input:checked + .ag-ide-slider {
      background-color: #E6C384;
    }
    .ag-ide-switch input:checked + .ag-ide-slider::before {
      transform: translateX(18px);
      background-color: #16161D;
    }

    .ag-ide-preview {
      position: relative;
      height: 120px;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(126, 156, 216, 0.22);
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0d1119;
    }
    .ag-ide-preview-img {
      position: absolute;
      inset: 0;
      background-size: cover;
      background-position: center;
    }
    .ag-ide-preview-card {
      position: relative;
      z-index: 2;
      padding: 8px 16px;
      border-radius: 10px;
      background: rgba(13, 18, 27, 0.86);
      border: 1px solid rgba(126, 156, 216, 0.24);
      text-align: center;
    }

    .ag-ide-card {
      background: rgba(20, 26, 38, 0.72);
      border: 1px solid rgba(126, 156, 216, 0.18);
      border-radius: 12px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .ag-ide-card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .ag-ide-card-title {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #EAE6D3;
    }

    .ag-ide-presets {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 8px;
    }
    .ag-ide-preset-btn {
      text-align: left;
      background: rgba(24, 30, 42, 0.75);
      border: 1px solid rgba(126, 156, 216, 0.16);
      border-radius: 10px;
      padding: 10px 12px;
      cursor: pointer;
      color: #EAE6D3;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .ag-ide-preset-btn:hover {
      border-color: #E6C384;
      background: rgba(34, 44, 62, 0.9);
    }
    .ag-ide-preset-btn.active {
      background: rgba(45, 79, 103, 0.85);
      border-color: #E6C384;
    }

    .ag-ide-file-label {
      background: rgba(230, 195, 132, 0.14);
      border: 1px solid #E6C384;
      color: #EAE6D3;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 11px;
      cursor: pointer;
    }

    .ag-ide-input {
      width: 100%;
      background: rgba(14, 19, 28, 0.92);
      border: 1px solid rgba(126, 156, 216, 0.25);
      border-radius: 8px;
      padding: 8px 10px;
      color: #EAE6D3;
      font-size: 12px;
      outline: none;
      box-sizing: border-box;
    }
    .ag-ide-input:focus {
      border-color: #E6C384;
    }
    .ag-ide-hint {
      font-size: 11px;
      color: #9CABCA;
    }

    .ag-ide-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .ag-ide-row-label {
      font-size: 12.5px;
      color: #EAE6D3;
      min-width: 175px;
    }
    .ag-ide-slider-input {
      flex: 1;
      accent-color: #E6C384;
      cursor: pointer;
    }
    .ag-ide-row-val {
      font-size: 12px;
      color: #CFC8A3;
      min-width: 48px;
      text-align: right;
    }

    .ag-ide-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-top: 2px;
    }
    .ag-ide-btn {
      padding: 7px 14px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      border: 1px solid rgba(126, 156, 216, 0.30);
      background: rgba(255, 255, 255, 0.06);
      color: #EAE6D3;
    }
    .ag-ide-btn:hover {
      border-color: #E6C384;
    }
    .ag-ide-btn-danger {
      border-color: rgba(228, 104, 118, 0.45);
      color: #E46876;
      background: rgba(228, 104, 118, 0.08);
    }
  `;
  document.head.appendChild(panelStyleEl);

  // 2. GLOBAL WORKBENCH STYLE & BACKGROUND LAYER
  const globalStyleEl = document.createElement('style');
  globalStyleEl.id = 'ag-ide-global-styles';
  document.head.appendChild(globalStyleEl);

  const bgEl = document.createElement('div');
  bgEl.id = 'ag-ide-bg';
  const overlayEl = document.createElement('div');
  overlayEl.id = 'ag-ide-bg-overlay';
  bgEl.appendChild(overlayEl);
  const bgHost = document.querySelector('.monaco-workbench') || document.body;
  bgHost.prepend(bgEl);

  function computeAlphas() {
    const t = Math.max(30, Math.min(95, Number(config.transparencyPercent) || 80));
    // At t=80 -> 0.72; at t=30 -> 0.94; at t=95 -> 0.65
    const editorAlpha = Math.max(0.35, Math.min(0.94, 1 - ((t - 20) / 100) * 0.4667));
    const sidebarAlpha = Math.min(0.95, editorAlpha + 0.02);
    const panelAlpha = Math.min(0.96, editorAlpha + 0.08);
    const barAlpha = Math.min(0.96, editorAlpha + 0.10);
    return {
      editor: editorAlpha.toFixed(2),
      sidebar: sidebarAlpha.toFixed(2),
      panel: panelAlpha.toFixed(2),
      bar: barAlpha.toFixed(2)
    };
  }

  let modalRefs = null;

  function updateModalState() {
    if (!modalRefs) return;
    const {
      toggleInput,
      statusText,
      previewImg,
      urlInput,
      brightInput,
      brightVal,
      blurInput,
      blurVal,
      transInput,
      transVal,
      presetButtons
    } = modalRefs;

    toggleInput.checked = !!config.enabled;
    statusText.textContent = config.enabled ? '● Đang bật' : '○ Giao diện gốc';
    statusText.style.color = config.enabled ? '#E6C384' : '#CFC8A3';

    const resolvedUrl = resolvePresetUrl(config.backgroundUrl);
    previewImg.style.backgroundImage = resolvedUrl ? `url("${resolvedUrl}")` : 'none';
    previewImg.style.filter = bgEl.style.filter || 'none';

    const isPreset = PRESETS.some((p) => p.url && p.url === resolvedUrl);
    if (document.activeElement !== urlInput) {
      urlInput.value = isPreset ? '' : config.backgroundUrl || '';
    }

    presetButtons.forEach(({ id, url, btn }) => {
      const active = Boolean(url && resolvedUrl === url) || config.backgroundUrl === id;
      btn.classList.toggle('active', active);
    });

    brightInput.value = String(config.bgBrightness);
    brightVal.textContent = `${Math.round(config.bgBrightness * 100)}%`;

    blurInput.value = String(config.bgBlur);
    blurVal.textContent = `${config.bgBlur}px`;

    transInput.value = String(config.transparencyPercent);
    transVal.textContent = `${config.transparencyPercent}%`;
  }

  function applyVisuals() {
    if (!config.enabled) {
      globalStyleEl.textContent = '';
      bgEl.style.display = 'none';
      updateModalState();
      return;
    }

    const finalUrl = resolvePresetUrl(config.backgroundUrl);
    bgEl.style.display = 'block';
    bgEl.style.backgroundImage = finalUrl ? `url("${finalUrl}")` : 'none';

    if (config.bgBlur === 0 && Math.abs(config.bgBrightness - 1.0) < 0.01) {
      bgEl.style.filter = 'none';
    } else if (config.bgBlur === 0) {
      bgEl.style.filter = `brightness(${config.bgBrightness})`;
    } else {
      bgEl.style.filter = `brightness(${config.bgBrightness}) blur(${config.bgBlur}px)`;
    }

    const a = computeAlphas();
    const auxAlpha = Math.max(0.28, Number(a.editor) - 0.14).toFixed(2);

    globalStyleEl.textContent = `
      /* 1. BACKGROUND LAYER */
      #ag-ide-bg {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        z-index: -1;
        pointer-events: none;
        background-size: cover;
        background-position: center center;
        background-repeat: no-repeat;
        transform: translate3d(0, 0, 0);
        will-change: transform;
        contain: strict;
        backface-visibility: hidden;
      }
      #ag-ide-bg-overlay {
        position: absolute;
        inset: 0;
        pointer-events: none;
        contain: strict;
        background-image:
          radial-gradient(50% 48% at 85% 20%, rgba(12, 17, 25, 0.10) 0%, rgba(12, 17, 25, 0.44) 100%),
          linear-gradient(108deg, rgba(11, 15, 23, 0.46) 0%, rgba(11, 15, 23, 0.30) 56%, rgba(11, 15, 23, 0.16) 100%);
      }

      /* 2. TRANSPARENT WORKBENCH SHELL (PREVENT DOUBLE-STACKING) */
      html,
      body,
      .monaco-workbench {
        background-color: transparent !important;
        background-image: none !important;
      }

      html,
      body,
      .monaco-workbench,
      .monaco-workbench iframe.webview {
        color-scheme: dark !important;
      }

      .monaco-workbench {
        --vscode-terminal-background: transparent !important;
        --vscode-panel-background: transparent !important;
        --vscode-panel-border: rgba(126, 156, 216, 0.22) !important;
        --vscode-panelTitle-activeBorder: #E6C384 !important;
        --vscode-panelTitle-activeForeground: #EAE6D3 !important;
        --vscode-panelTitle-inactiveForeground: #CFC8A3 !important;
      }

      .monaco-workbench iframe.webview {
        background-color: transparent !important;
      }

      .monaco-workbench .part.editor,
      .monaco-workbench .part.editor > .content,
      .monaco-workbench .part.editor > .content .editor-group-container,
      .monaco-workbench .part.editor > .content .editor-group-container > .editor-container,
      .monaco-workbench .monaco-editor-background,
      .monaco-workbench .monaco-editor .margin,
      .monaco-workbench .monaco-editor .inputarea.ime-input,
      .monaco-workbench .monaco-diff-editor {
        background-color: transparent !important;
      }

      /* 3. SINGLE GLASS LAYER PER PANE */
      .monaco-workbench .monaco-editor,
      .monaco-workbench .part.editor > .content .editor-group-container.empty {
        background-color: rgba(15, 20, 30, ${a.editor}) !important;
      }

      .monaco-workbench .part.sidebar {
        background-color: rgba(14, 18, 26, ${a.sidebar}) !important;
        border-color: rgba(126, 156, 216, 0.14) !important;
      }

      .monaco-workbench .part.auxiliarybar {
        background-color: rgba(14, 18, 26, ${auxAlpha}) !important;
        border-color: rgba(126, 156, 216, 0.14) !important;
      }

      .monaco-workbench .part.sidebar .content,
      .monaco-workbench .part.sidebar .pane-body,
      .monaco-workbench .part.sidebar .monaco-list,
      .monaco-workbench .part.sidebar .monaco-list-rows,
      .monaco-workbench .part.auxiliarybar .content,
      .monaco-workbench .part.auxiliarybar .pane-body,
      .monaco-workbench .part.auxiliarybar .monaco-list-rows {
        background-color: transparent !important;
      }

      .monaco-workbench .part.activitybar {
        background-color: rgba(12, 16, 24, ${a.bar}) !important;
      }

      .monaco-workbench .part.panel {
        background-color: rgba(13, 17, 26, ${a.editor}) !important;
        border-top: 1px solid rgba(126, 156, 216, 0.22) !important;
      }

      .monaco-workbench .part.panel .pane-body,
      .monaco-workbench .part.panel .xterm-screen {
        z-index: auto !important;
        isolation: auto !important;
      }

      .monaco-workbench .part.panel .content,
      .monaco-workbench .part.panel .pane-body,
      .monaco-workbench .part.panel .terminal-outer-container,
      .monaco-workbench .part.panel .terminal-groups-container,
      .monaco-workbench .part.panel .terminal-group,
      .monaco-workbench .part.panel .terminal-wrapper,
      .monaco-workbench .part.panel .xterm,
      .monaco-workbench .part.panel .xterm-viewport,
      .monaco-workbench .part.panel .xterm-screen,
      .monaco-workbench .part.panel .xterm-scrollable-element,
      .monaco-workbench .part.panel .monaco-list,
      .monaco-workbench .part.panel .monaco-list-rows {
        background-color: transparent !important;
      }

      .monaco-workbench .part.panel .xterm-screen canvas:not(.xterm-link-layer) {
        filter: brightness(0.88) contrast(1.38) !important;
        mix-blend-mode: screen !important;
      }

      .monaco-workbench .part.panel .composite.title {
        background-color: rgba(13, 17, 25, 0.52) !important;
        border-bottom: 1px solid rgba(126, 156, 216, 0.14) !important;
      }

      .monaco-workbench .part.panel .composite.title .action-item.checked .action-label {
        color: #EAE6D3 !important;
      }

      .monaco-workbench .part.panel .composite.title .action-item.checked .active-item-indicator::before {
        border-top-color: #E6C384 !important;
      }

      .monaco-workbench .part.panel .monaco-list-row.selected,
      .monaco-workbench .part.panel .monaco-list-row.focused {
        background-color: rgba(45, 79, 103, 0.55) !important;
        color: #EAE6D3 !important;
      }

      .monaco-workbench .part.panel .monaco-list-row:hover:not(.selected) {
        background-color: rgba(34, 44, 62, 0.45) !important;
      }

      .monaco-workbench .part.titlebar,
      .monaco-workbench .part.statusbar {
        background-color: rgba(13, 17, 25, ${a.bar}) !important;
        border-color: rgba(126, 156, 216, 0.14) !important;
      }

      /* 4. TABS & BREADCRUMBS */
      .monaco-workbench .part.editor > .content .editor-group-container > .title,
      .monaco-workbench .part.editor > .content .editor-group-container > .title .tabs-container,
      .monaco-workbench .monaco-breadcrumbs {
        background-color: rgba(13, 17, 25, ${a.sidebar}) !important;
      }

      .monaco-workbench .part.editor > .content .editor-group-container > .title .tabs-container > .tab {
        background-color: transparent !important;
      }

      .monaco-workbench .part.editor > .content .editor-group-container > .title .tabs-container > .tab.active {
        background-color: rgba(28, 42, 58, 0.82) !important;
        border-bottom: 2px solid #E6C384 !important;
      }

      /* 5. SHARP POPUPS, SUGGESTIONS, QUICK PICK & NOTIFICATIONS */
      .monaco-workbench .quick-input-widget,
      .monaco-workbench .monaco-menu-container,
      .monaco-workbench .suggest-widget,
      .monaco-workbench .monaco-hover,
      .monaco-workbench .context-view .monaco-scrollable-element,
      .monaco-workbench .notifications-toasts .notification-toast {
        background-color: rgba(15, 20, 29, 0.96) !important;
        border: 1px solid rgba(126, 156, 216, 0.22) !important;
      }

      /* 6. SLIM SCROLLBARS */
      ::-webkit-scrollbar { width: 8px; height: 8px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb {
        background: rgba(122, 168, 159, 0.35);
        border-radius: 9999px;
      }
      ::-webkit-scrollbar-thumb:hover {
        background: rgba(122, 168, 159, 0.60);
      }
    `;

    updateModalState();
  }

  // 3. FLOATING ACTION BUTTON & STUDIO MODAL (PURE DOM API, TRUSTED TYPES SAFE)
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  const fab = el('button', '', '');
  fab.id = 'ag-ide-theme-fab';
  fab.type = 'button';
  fab.title = 'Mở Antigravity IDE Custom Theme Studio';
  fab.appendChild(el('span', '', '🎨'));
  fab.appendChild(el('span', '', 'Theme'));
  document.body.appendChild(fab);

  const modal = el('div', '');
  modal.id = 'ag-ide-theme-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');

  const dialog = el('div', 'ag-ide-dialog');
  modal.appendChild(dialog);

  // Header
  const header = el('div', 'ag-ide-header');
  const headerLeft = el('div', '');
  headerLeft.appendChild(el('h2', 'ag-ide-title', 'Antigravity IDE Theme'));
  headerLeft.appendChild(el('p', 'ag-ide-subtitle', 'Chế độ On-Demand qua CDP — không sửa file cài đặt gốc.'));

  const toggleWrap = el('div', 'ag-ide-toggle-wrap');
  const statusText = el('span', 'ag-ide-status', '');
  const switchLabel = el('label', 'ag-ide-switch');
  const toggleInput = el('input', '');
  toggleInput.type = 'checkbox';
  const sliderSpan = el('span', 'ag-ide-slider');
  switchLabel.appendChild(toggleInput);
  switchLabel.appendChild(sliderSpan);
  toggleWrap.appendChild(statusText);
  toggleWrap.appendChild(switchLabel);

  header.appendChild(headerLeft);
  header.appendChild(toggleWrap);
  dialog.appendChild(header);

  // Live Preview
  const previewBox = el('div', 'ag-ide-preview');
  const previewImg = el('div', 'ag-ide-preview-img');
  const previewCard = el('div', 'ag-ide-preview-card');
  const previewTitle = el('div', '', '✨ Live Preview — Antigravity IDE');
  previewTitle.style.fontSize = '13px';
  previewTitle.style.fontWeight = '600';
  const previewSub = el('div', '', 'Kính mờ 1 lớp, giữ nguyên độ sắc nét chữ & popup');
  previewSub.style.fontSize = '11px';
  previewSub.style.color = '#CFC8A3';
  previewSub.style.marginTop = '2px';
  previewCard.appendChild(previewTitle);
  previewCard.appendChild(previewSub);
  previewBox.appendChild(previewImg);
  previewBox.appendChild(previewCard);
  dialog.appendChild(previewBox);

  // Wallpaper card
  const wallCard = el('div', 'ag-ide-card');
  const wallHead = el('div', 'ag-ide-card-head');
  wallHead.appendChild(el('div', 'ag-ide-card-title', '1. Chọn Hình Nền (Wallpaper)'));

  const fileLabel = el('label', 'ag-ide-file-label', '📁 Chọn ảnh từ máy tính');
  const fileInput = el('input', '');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.style.display = 'none';
  fileLabel.appendChild(fileInput);
  wallHead.appendChild(fileLabel);
  wallCard.appendChild(wallHead);

  const presetsGrid = el('div', 'ag-ide-presets');
  const presetButtons = PRESETS.map((p) => {
    const btn = el('button', 'ag-ide-preset-btn');
    btn.type = 'button';
    const t = el('span', '', p.name);
    t.style.fontSize = '12.5px';
    t.style.fontWeight = '600';
    const d = el('span', '', p.desc || '');
    d.style.fontSize = '11px';
    d.style.color = '#CFC8A3';
    btn.appendChild(t);
    btn.appendChild(d);
    btn.addEventListener('click', () => {
      if (p.url) {
        config.backgroundUrl = p.url;
        config.enabled = true;
        saveConfig();
        applyVisuals();
      }
    });
    presetsGrid.appendChild(btn);
    return { id: p.id, url: p.url, btn };
  });
  wallCard.appendChild(presetsGrid);

  const urlInput = el('input', 'ag-ide-input');
  urlInput.type = 'text';
  urlInput.placeholder = 'Dán URL ảnh nền (https://... hoặc data:image/...)';
  wallCard.appendChild(urlInput);
  wallCard.appendChild(el('div', 'ag-ide-hint', 'Lưu ý: Antigravity IDE CSP hỗ trợ ảnh https:// hoặc chọn ảnh từ máy tính (data URL), không nạp trực tiếp file:///.'));
  dialog.appendChild(wallCard);

  // Effects card
  const fxCard = el('div', 'ag-ide-card');
  fxCard.appendChild(el('div', 'ag-ide-card-title', '2. Hiệu Ứng & Độ Trong Suốt'));

  function makeSliderRow(labelStr, min, max, step) {
    const row = el('div', 'ag-ide-row');
    const lbl = el('span', 'ag-ide-row-label', labelStr);
    const input = el('input', 'ag-ide-slider-input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    const valSpan = el('span', 'ag-ide-row-val', '');
    row.appendChild(lbl);
    row.appendChild(input);
    row.appendChild(valSpan);
    fxCard.appendChild(row);
    return { input, valSpan };
  }

  const brightRow = makeSliderRow('Độ sáng hình nền:', 0.5, 1.5, 0.05);
  const blurRow = makeSliderRow('Độ mờ ảnh nền (Blur):', 0, 15, 1);
  const transRow = makeSliderRow('Độ trong suốt lớp kính:', 30, 95, 1);
  dialog.appendChild(fxCard);

  // Footer
  const footer = el('div', 'ag-ide-footer');
  const resetBtn = el('button', 'ag-ide-btn ag-ide-btn-danger', 'Khôi phục mặc định');
  resetBtn.type = 'button';
  const closeBtn = el('button', 'ag-ide-btn', 'Đóng');
  closeBtn.type = 'button';
  footer.appendChild(resetBtn);
  footer.appendChild(closeBtn);
  dialog.appendChild(footer);

  document.body.appendChild(modal);

  modalRefs = {
    toggleInput,
    statusText,
    previewImg,
    urlInput,
    brightInput: brightRow.input,
    brightVal: brightRow.valSpan,
    blurInput: blurRow.input,
    blurVal: blurRow.valSpan,
    transInput: transRow.input,
    transVal: transRow.valSpan,
    presetButtons
  };

  // Event handlers
  function openModal() {
    updateModalState();
    modal.classList.add('open');
  }

  function closeModal() {
    modal.classList.remove('open');
  }

  fab.addEventListener('click', (e) => {
    e.stopPropagation();
    openModal();
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  closeBtn.addEventListener('click', closeModal);

  const keydownHandler = (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) {
      closeModal();
    }
  };
  window.__ag_ide_keydown_handler = keydownHandler;
  document.addEventListener('keydown', keydownHandler, true);

  toggleInput.addEventListener('change', (e) => {
    config.enabled = !!e.target.checked;
    saveConfig();
    applyVisuals();
  });

  urlInput.addEventListener('input', () => {
    const val = urlInput.value.trim().replace(/^["']|["']$/g, '');
    if (!val) return;
    config.backgroundUrl = resolvePresetUrl(val);
    config.enabled = true;
    saveConfigDebounced();
    applyVisuals();
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const rawResult = event.target && event.target.result;
      if (typeof rawResult !== 'string') return;
      const img = new Image();
      img.onload = () => {
        try {
          let targetW = img.naturalWidth || img.width;
          let targetH = img.naturalHeight || img.height;
          const MAX_DIM = 2560;
          if (targetW > MAX_DIM || targetH > MAX_DIM) {
            if (targetW > targetH) {
              targetH = Math.round((targetH * MAX_DIM) / targetW);
              targetW = MAX_DIM;
            } else {
              targetW = Math.round((targetW * MAX_DIM) / targetH);
              targetH = MAX_DIM;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, targetW, targetH);
          config.backgroundUrl = canvas.toDataURL('image/jpeg', 0.9);
        } catch (err) {
          config.backgroundUrl = rawResult;
        }
        config.enabled = true;
        saveConfig();
        applyVisuals();
      };
      img.onerror = () => {
        config.backgroundUrl = rawResult;
        config.enabled = true;
        saveConfig();
        applyVisuals();
      };
      img.src = rawResult;
    };
    reader.readAsDataURL(file);
  });

  brightRow.input.addEventListener('input', (e) => {
    config.bgBrightness = parseFloat(e.target.value);
    saveConfigDebounced();
    applyVisuals();
  });

  blurRow.input.addEventListener('input', (e) => {
    config.bgBlur = parseInt(e.target.value, 10);
    saveConfigDebounced();
    applyVisuals();
  });

  transRow.input.addEventListener('input', (e) => {
    config.transparencyPercent = parseInt(e.target.value, 10);
    saveConfigDebounced();
    applyVisuals();
  });

  resetBtn.addEventListener('click', () => {
    config = sanitizeConfig(defaultConfig);
    saveConfig();
    applyVisuals();
  });

  // 4. GLOBAL API FOR inject.py
  function disableTheme() {
    if (window.__ag_ide_keydown_handler) {
      try {
        document.removeEventListener('keydown', window.__ag_ide_keydown_handler, true);
      } catch (e) {}
      window.__ag_ide_keydown_handler = null;
    }
    IDS.forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.remove();
    });
    config.enabled = false;
    saveConfig();
    return true;
  }

  window.__ag_ide_applyVisuals = applyVisuals;
  window.__ag_ide_getConfig = () => config;
  window.__ag_ide_setConfig = (newCfg) => {
    config = sanitizeConfig(Object.assign({}, config, newCfg || {}));
    saveConfig();
    applyVisuals();
  };
  window.__ag_ide_openModal = openModal;
  window.__ag_ide_disable = disableTheme;

  applyVisuals();
  console.log('[IDEThemeInjector v1] High-performance, Trusted-Types-safe IDE theme active!');
})();
