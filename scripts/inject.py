import argparse
import asyncio
import json
import os
import re
import sys
import urllib.request
import websockets

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
if hasattr(sys.stderr, 'reconfigure'):
    try:
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

APPDATA = os.environ.get('APPDATA', os.path.expanduser('~\\AppData\\Roaming'))
DESKTOP_PORT_FILE = os.path.join(APPDATA, 'Antigravity', 'DevToolsActivePort')
IDE_PORT_FILE = os.path.join(APPDATA, 'Antigravity IDE', 'DevToolsActivePort')

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PLUGIN_DIR = os.path.dirname(SCRIPT_DIR)
CONFIG_FILE = os.path.join(PLUGIN_DIR, 'theme_config.json')
WALLPAPER_BACKUP_FILE = os.path.join(PLUGIN_DIR, 'custom_wallpaper.txt')
DESKTOP_JS_PATH = os.path.join(SCRIPT_DIR, 'antigravity-theme-injector.js')
IDE_JS_PATH = os.path.join(SCRIPT_DIR, 'antigravity-ide-theme-injector.js')

STORAGE_KEY = 'ag_desktop_theme_config_v10'
DEFAULT_IDE_PORT = os.environ.get('ANTIGRAVITY_IDE_DEBUG_PORT', '9223')


def load_disk_config():
    if not os.path.exists(CONFIG_FILE):
        return None
    try:
        with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
            data = json.load(f)
            return data if isinstance(data, dict) else None
    except Exception:
        return None


def save_disk_config(cfg):
    if not isinstance(cfg, dict):
        return False
    try:
        with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
            json.dump(cfg, f, indent=2, ensure_ascii=False)
        bg_url = cfg.get('backgroundUrl')
        if bg_url:
            with open(WALLPAPER_BACKUP_FILE, 'w', encoding='utf-8') as wf:
                wf.write(str(bg_url))
        return True
    except Exception:
        return False


def extract_desktop_presets():
    presets = [
        {
            'id': 'kanagawa_wave',
            'name': '🌊 Kanagawa Wave & Ocean',
            'desc': 'Sóng biển Kanagawa Nhật Bản cổ điển huyền thoại',
            'url': ''
        },
        {
            'id': 'windows_xp_bliss',
            'name': '🌿 Windows XP Bliss 4K',
            'desc': 'Đồi cỏ xanh mướt & bầu trời trong lành kinh điển',
            'url': ''
        }
    ]
    if not os.path.exists(DESKTOP_JS_PATH):
        return presets
    try:
        with open(DESKTOP_JS_PATH, 'r', encoding='utf-8') as f:
            src = f.read()
        found = {}
        for m in re.finditer(r'const\s+(LOCAL_B64_\w+)\s*=\s*"([^"]+)"', src):
            found[m.group(1)] = m.group(2)
        if 'LOCAL_B64_KANAGAWA' in found:
            presets[0]['url'] = found['LOCAL_B64_KANAGAWA']
        if 'LOCAL_B64_BLISS' in found:
            presets[1]['url'] = found['LOCAL_B64_BLISS']
    except Exception:
        pass
    return presets


def read_port_file(port_file):
    if not os.path.exists(port_file):
        return None
    try:
        with open(port_file, 'r', encoding='utf-8') as f:
            port = f.readline().strip()
        return port if port.isdigit() else None
    except Exception:
        return None


def fetch_targets(port):
    try:
        url = f'http://127.0.0.1:{port}/json/list'
        with urllib.request.urlopen(url, timeout=2) as resp:
            return json.loads(resp.read().decode('utf-8'))
    except Exception:
        return None


async def cdp_eval(ws, msg_id, expression, return_by_value=False, await_promise=False, timeout=15):
    payload = {
        'id': msg_id,
        'method': 'Runtime.evaluate',
        'params': {
            'expression': expression,
            'userGesture': True,
            'returnByValue': return_by_value,
            'awaitPromise': await_promise,
        },
    }
    await ws.send(json.dumps(payload))

    async def _wait_for_id():
        while True:
            raw = await ws.recv()
            msg = json.loads(raw)
            if msg.get('id') == msg_id:
                return msg

    res = await asyncio.wait_for(_wait_for_id(), timeout=timeout)
    if 'error' in res:
        raise RuntimeError(f"CDP protocol error: {res['error']}")
    result = res.get('result', {})
    if 'exceptionDetails' in result:
        exc = result['exceptionDetails']
        desc = exc.get('exception', {}).get('description') or exc.get('text') or str(exc)
        raise RuntimeError(f"JS exception: {desc}")
    return result.get('result', {}).get('value')


def find_desktop_target():
    port = read_port_file(DESKTOP_PORT_FILE)
    if not port:
        return None, None
    targets = fetch_targets(port)
    if not targets:
        return port, None
    page = next(
        (t for t in targets if t.get('type') == 'page' and ('outside-of-project' in t.get('url', '') or '/c/' in t.get('url', ''))),
        None,
    )
    if not page:
        page = next((t for t in targets if t.get('type') == 'page' and not t.get('url', '').startswith('data:')), None)
    return port, (page.get('webSocketDebuggerUrl') if page else None)


async def run_desktop_action(disable, force, disk_cfg):
    port, ws_url = find_desktop_target()
    if not ws_url:
        print("[Desktop] Không tìm thấy Antigravity Desktop đang chạy.")
        return port, False

    if not disable and not os.path.exists(DESKTOP_JS_PATH):
        print(f"[Desktop] [!] Không tìm thấy file script injector: {DESKTOP_JS_PATH}")
        return port, False

    async with websockets.connect(ws_url, max_size=50 * 1024 * 1024, open_timeout=5) as ws:
        if disable:
            remove_expr = f"""
            (() => {{
                try {{
                    if (window.__ag_observer) {{
                        try {{ window.__ag_observer.disconnect(); }} catch(e) {{}}
                        window.__ag_observer = null;
                    }}
                    if (window.__ag_interval) {{
                        try {{ clearInterval(window.__ag_interval); }} catch(e) {{}}
                        window.__ag_interval = null;
                    }}
                    const els = [
                        'ag-panel-styles',
                        'ag-global-theme-styles',
                        'ag-desktop-bg',
                        'ag-header-theme-btn',
                        'ag-custom-theme-nav-btn',
                        'ag-custom-theme-content',
                        'ag-menu-item-theme'
                    ];
                    els.forEach(id => {{
                        const el = document.getElementById(id);
                        if (el) el.remove();
                    }});
                    try {{
                        const cur = localStorage.getItem('{STORAGE_KEY}');
                        if (cur) {{
                            const p = JSON.parse(cur);
                            p.enabled = false;
                            localStorage.setItem('{STORAGE_KEY}', JSON.stringify(p));
                            if (window.nativeStorage && typeof window.nativeStorage.updateItems === 'function') {{
                                window.nativeStorage.updateItems({{ '{STORAGE_KEY}': JSON.stringify(p) }});
                            }}
                        }}
                    }} catch(e) {{}}
                    return true;
                }} catch(e) {{
                    return false;
                }}
            }})()
            """
            await cdp_eval(ws, 99, remove_expr, return_by_value=True)
            print("[Desktop] [✓] Đã tắt Desktop Theme thành công! Giao diện trở về mặc định 100%.")
            return port, True

        with open(DESKTOP_JS_PATH, 'r', encoding='utf-8') as f:
            js_code = f.read()

        query_expr = f"""
        (async () => {{
            let nativeVal = null;
            if (window.nativeStorage && typeof window.nativeStorage.getItems === 'function') {{
                try {{
                    const r = await window.nativeStorage.getItems(['{STORAGE_KEY}']);
                    nativeVal = r ? r['{STORAGE_KEY}'] : null;
                }} catch(e) {{}}
            }}
            const localVal = localStorage.getItem('{STORAGE_KEY}');
            return {{
                hasStyles: !!document.getElementById('ag-panel-styles'),
                nativeVal,
                localVal
            }};
        }})()
        """
        val = await cdp_eval(ws, 1, query_expr, return_by_value=True, await_promise=True) or {}
        has_styles = bool(val.get('hasStyles', False))
        native_raw = val.get('nativeVal')
        local_raw = val.get('localVal')

        active_saved = native_raw or local_raw
        active_cfg = None
        if active_saved:
            try:
                active_cfg = json.loads(active_saved)
            except Exception:
                active_cfg = None

        if force and isinstance(active_cfg, dict) and active_cfg.get('enabled') is False:
            active_cfg['enabled'] = True
            updated_json = json.dumps(active_cfg)
            re_enable_expr = f"""
            (async () => {{
                const dataStr = {json.dumps(updated_json)};
                localStorage.setItem('{STORAGE_KEY}', dataStr);
                if (window.nativeStorage && typeof window.nativeStorage.updateItems === 'function') {{
                    await window.nativeStorage.updateItems({{ '{STORAGE_KEY}': dataStr }});
                }}
            }})()
            """
            await cdp_eval(ws, 2, re_enable_expr, await_promise=True)

        if isinstance(active_cfg, dict) and active_cfg.get('backgroundUrl'):
            save_disk_config(active_cfg)
        elif disk_cfg:
            cfg_to_hydrate = dict(disk_cfg)
            if force:
                cfg_to_hydrate['enabled'] = True
            hydrate_expr = f"""
            (async () => {{
                try {{
                    const dataStr = JSON.stringify({json.dumps(cfg_to_hydrate)});
                    localStorage.setItem('{STORAGE_KEY}', dataStr);
                    if (window.nativeStorage && typeof window.nativeStorage.updateItems === 'function') {{
                        await window.nativeStorage.updateItems({{ '{STORAGE_KEY}': dataStr }});
                    }}
                    if (typeof window.__ag_setConfig === 'function') {{
                        window.__ag_setConfig({json.dumps(cfg_to_hydrate)});
                    }}
                }} catch(e) {{}}
            }})()
            """
            await cdp_eval(ws, 3, hydrate_expr, await_promise=True)

        if force or not has_styles:
            await cdp_eval(ws, 4, js_code, await_promise=True)
            if force:
                ensure_on_expr = f"""
                (() => {{
                    if (typeof window.__ag_getConfig === 'function' && typeof window.__ag_setConfig === 'function') {{
                        const cur = window.__ag_getConfig();
                        if (cur && cur.enabled === false) {{
                            window.__ag_setConfig({{ enabled: true }});
                        }}
                    }}
                }})()
                """
                await cdp_eval(ws, 5, ensure_on_expr)
            print("[Desktop] [✓] Desktop Theme Studio đã được kích hoạt thành công!")
        else:
            print("[Desktop] [i] Theme đã hoạt động sẵn.")

    return port, True


def find_ide_targets(ide_port, desktop_port=None):
    candidates = []
    file_port = read_port_file(IDE_PORT_FILE)
    if file_port:
        candidates.append(file_port)
    if ide_port:
        candidates.append(str(ide_port))

    seen = set()
    ports = []
    for p in candidates:
        if p and p not in seen and p != desktop_port:
            seen.add(p)
            ports.append(p)

    for port in ports:
        targets = fetch_targets(port)
        if not targets:
            continue
        pages = [
            t for t in targets
            if t.get('type') == 'page'
            and 'workbench.html' in t.get('url', '')
            and 'workbench-jetski-agent.html' not in t.get('url', '')
            and t.get('webSocketDebuggerUrl')
        ]
        if not pages:
            pages = [
                t for t in targets
                if t.get('type') == 'page'
                and not t.get('url', '').startswith(('devtools://', 'data:'))
                and 'workbench-jetski-agent.html' not in t.get('url', '')
                and t.get('webSocketDebuggerUrl')
            ]
        if pages:
            return port, pages
    return None, []


def find_ide_webview_wrapper_targets(port):
    targets = fetch_targets(port)
    if not targets:
        return []
    return [
        t for t in targets
        if t.get('type') == 'iframe'
        and t.get('webSocketDebuggerUrl')
        and 'vscode-webview://' in t.get('url', '')
    ]


def build_ide_webview_wrapper_css():
    return """
      html, body, iframe {
        color-scheme: dark !important;
        background: transparent !important;
        background-color: transparent !important;
      }
    """


def find_ide_chat_targets(port):
    targets = fetch_targets(port)
    if not targets:
        return []
    return [
        t for t in targets
        if t.get('type') == 'iframe'
        and t.get('webSocketDebuggerUrl')
        and (
            'hostVariant=antigravity-ide' in t.get('url', '')
            or ('extensionView=true' in t.get('url', '') and '127.0.0.1' in t.get('url', ''))
        )
    ]


def build_ide_chat_css(aux_alpha=0.62):
    return r"""
      #ag-ide-chat-bg {
        position: fixed;
        z-index: 0;
        pointer-events: none;
        background-size: cover;
        background-position: center center;
        background-repeat: no-repeat;
        transform: translate3d(0, 0, 0);
        will-change: transform;
      }

      #ag-ide-chat-bg-overlay {
        position: absolute;
        inset: 0;
        pointer-events: none;
        background-image:
          linear-gradient(0deg, rgba(14, 18, 26, __AUX_ALPHA__), rgba(14, 18, 26, __AUX_ALPHA__)),
          radial-gradient(50% 48% at 85% 20%, rgba(12, 17, 25, 0.10) 0%, rgba(12, 17, 25, 0.44) 100%),
          linear-gradient(108deg, rgba(11, 15, 23, 0.46) 0%, rgba(11, 15, 23, 0.30) 56%, rgba(11, 15, 23, 0.16) 100%);
      }

      #root {
        position: relative !important;
        z-index: 1 !important;
        background-color: transparent !important;
        background-image: none !important;
      }

      :root,
      html,
      body,
      #root,
      #root > div,
      body.theme-standalone,
      .agy-shell,
      .agy-inset-shell,
      main {
        --background: transparent !important;
        --color-background: transparent !important;
        --shell: transparent !important;
        --shell-canvas: transparent !important;
        --content: transparent !important;
        --color-content: transparent !important;
        --foreground: #EAE6D3 !important;
        --color-foreground: #EAE6D3 !important;
        --primary: #E6C384 !important;
        --color-primary: #E6C384 !important;
        --primary-foreground: #16161D !important;
        --color-primary-foreground: #16161D !important;
        --muted-foreground: #CFC8A3 !important;
        --color-muted-foreground: #CFC8A3 !important;
        --card: rgba(17, 22, 31, 0.76) !important;
        --color-card: rgba(17, 22, 31, 0.76) !important;
        --card-border: rgba(126, 156, 216, 0.18) !important;
        --color-card-border: rgba(126, 156, 216, 0.18) !important;
        --border: rgba(126, 156, 216, 0.16) !important;
        --color-border: rgba(126, 156, 216, 0.16) !important;
        --sidebar: rgba(14, 18, 26, 0.90) !important;
        --color-sidebar: rgba(14, 18, 26, 0.90) !important;
        color-scheme: dark !important;
        background-color: transparent !important;
        background-image: none !important;
      }

      html body [class*="bg-background"]:not(.surface-opaque):not([role="dialog"]):not([role="menu"]):not([role="listbox"]):not([class*="bg-card"]),
      html body [class*="bg-content"],
      html body .browser-hole-ancestor:not(.surface-opaque) {
        background-color: transparent !important;
        background-image: none !important;
      }

      /* Thẻ tin nhắn AI */
      .leading-relaxed,
      [class*="prose"] {
        background-color: rgba(15, 20, 30, 0.58) !important;
        border: 1px solid rgba(126, 156, 216, 0.20) !important;
        border-radius: 12px !important;
        padding: 12px 15px !important;
        color: #F4EFE0 !important;
        box-shadow: 0 4px 18px rgba(0, 0, 0, 0.28) !important;
      }

      .leading-relaxed .leading-relaxed,
      .leading-relaxed [class*="prose"],
      [class*="prose"] .leading-relaxed,
      [class*="prose"] [class*="prose"],
      [data-testid="user-input-step"] .leading-relaxed,
      [class*="user-input-step"] .leading-relaxed,
      [data-testid="user-input-step"] [class*="prose"],
      [class*="user-input-step"] [class*="prose"] {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
      }

      /* Bong bóng người dùng */
      .agy-user-bubble-frame,
      [data-testid="user-message-bubble"] {
        background: linear-gradient(135deg, rgba(28, 52, 74, 0.82), rgba(22, 40, 58, 0.78)) !important;
        border: 1px solid rgba(122, 168, 159, 0.45) !important;
        border-radius: 14px !important;
        color: #EAE6D3 !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 4px 14px rgba(0, 0, 0, 0.22) !important;
      }

      .agy-user-bubble {
        background: transparent !important;
        color: #EAE6D3 !important;
      }

      /* Khung nhập chat */
      div#antigravity\.agentSidePanelInputBox,
      .surface-composer {
        background-color: rgba(14, 20, 30, 0.74) !important;
        background-image: none !important;
        border: 1px solid rgba(126, 156, 216, 0.24) !important;
        border-radius: 14px !important;
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.42) !important;
      }

      div#antigravity\.agentSidePanelInputBox:focus-within,
      .surface-composer:focus-within {
        border-color: rgba(122, 168, 159, 0.62) !important;
      }

      .surface-composer .surface-composer-card,
      .surface-composer textarea,
      .surface-composer [contenteditable="true"] {
        background: transparent !important;
        background-image: none !important;
        color: #F4EFE0 !important;
      }

      button[data-testid="send-button"]:not(:disabled) {
        background-color: #E6C384 !important;
        color: #16161D !important;
        border-radius: 9999px !important;
      }

      /* Code block & bảng Markdown */
      .md-code-surface,
      pre {
        background-color: rgba(12, 17, 26, 0.78) !important;
        border: 1px solid rgba(126, 156, 216, 0.18) !important;
      }

      :not(pre) > code {
        background-color: rgba(28, 42, 58, 0.78) !important;
        color: #E6C384 !important;
        border-radius: 5px !important;
        padding: 0.1em 0.35em !important;
      }

      table {
        background: rgba(12, 17, 26, 0.86) !important;
        border: 1px solid rgba(126, 156, 216, 0.20) !important;
        border-radius: 8px !important;
      }

      thead th {
        background: rgba(24, 34, 50, 0.94) !important;
        color: #E6C384 !important;
        border-bottom: 1px solid rgba(122, 168, 159, 0.38) !important;
      }

      /* Drawer lịch sử & popup/menu */
      .surface-opaque {
        background-color: rgba(14, 18, 26, 0.94) !important;
        border-color: rgba(126, 156, 216, 0.20) !important;
      }

      :is([role="menu"]:not(:empty), [role="listbox"]:not(:empty), [role="dialog"], [role="alertdialog"]) {
        background-color: rgba(15, 20, 29, 0.96) !important;
        border: 1px solid rgba(126, 156, 216, 0.22) !important;
      }

      /* Header & Scrollbar */
      header {
        background: rgba(13, 17, 25, 0.48) !important;
        border-bottom: 1px solid rgba(126, 156, 216, 0.14) !important;
      }

      ::-webkit-scrollbar { width: 7px; height: 7px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb {
        background: rgba(122, 168, 159, 0.35);
        border-radius: 9999px;
      }
      ::-webkit-scrollbar-thumb:hover {
        background: rgba(122, 168, 159, 0.60);
      }
    """.replace("__AUX_ALPHA__", f"{aux_alpha:.2f}")


async def run_ide_action(disable, force, disk_cfg, ide_port, desktop_port=None):
    port, pages = find_ide_targets(ide_port, desktop_port=desktop_port)
    if not pages:
        print(
            f"[IDE] Không tìm thấy Antigravity IDE trên cổng debug ({ide_port}). "
            f"Hãy đóng và mở lại IDE bằng shortcut đã cấu hình --remote-debugging-port={ide_port}."
        )
        return False

    if not disable and not os.path.exists(IDE_JS_PATH):
        print(f"[IDE] [!] Không tìm thấy file script injector: {IDE_JS_PATH}")
        return False

    ide_js_code = ''
    presets = []
    if not disable:
        with open(IDE_JS_PATH, 'r', encoding='utf-8') as f:
            ide_js_code = f.read()
        presets = extract_desktop_presets()

    success_count = 0
    chat_sync_info = None
    for idx, page in enumerate(pages, start=1):
        ws_url = page['webSocketDebuggerUrl']
        title = page.get('title') or f'Window {idx}'
        try:
            async with websockets.connect(ws_url, max_size=50 * 1024 * 1024, open_timeout=5) as ws:
                if disable:
                    disable_expr = f"""
                    (() => {{
                        try {{
                            if (typeof window.__ag_ide_disable === 'function') {{
                                return window.__ag_ide_disable();
                            }}
                            if (window.__ag_ide_keydown_handler) {{
                                try {{ document.removeEventListener('keydown', window.__ag_ide_keydown_handler, true); }} catch(e) {{}}
                                window.__ag_ide_keydown_handler = null;
                            }}
                            [
                                'ag-ide-panel-styles',
                                'ag-ide-global-styles',
                                'ag-ide-bg',
                                'ag-ide-theme-fab',
                                'ag-ide-theme-modal'
                            ].forEach(id => {{
                                const el = document.getElementById(id);
                                if (el) el.remove();
                            }});
                            try {{
                                const raw = localStorage.getItem('{STORAGE_KEY}');
                                if (raw) {{
                                    const parsed = JSON.parse(raw);
                                    parsed.enabled = false;
                                    localStorage.setItem('{STORAGE_KEY}', JSON.stringify(parsed));
                                }}
                            }} catch(e) {{}}
                            return true;
                        }} catch(e) {{
                            return false;
                        }}
                    }})()
                    """
                    await cdp_eval(ws, 100 + idx, disable_expr, return_by_value=True)
                    print(f"[IDE] [✓] Đã tắt Theme trên cửa sổ ({title}).")
                    success_count += 1
                    continue

                query_expr = f"""
                (() => {{
                    const raw = localStorage.getItem('{STORAGE_KEY}');
                    return {{
                        hasStyles: !!document.getElementById('ag-ide-panel-styles'),
                        localVal: raw
                    }};
                }})()
                """
                state = await cdp_eval(ws, 200 + idx, query_expr, return_by_value=True) or {}
                has_styles = bool(state.get('hasStyles', False))
                local_raw = state.get('localVal')
                local_cfg = None
                if local_raw:
                    try:
                        local_cfg = json.loads(local_raw)
                    except Exception:
                        local_cfg = None

                # Two-way config sync with theme_config.json
                effective_disk_cfg = dict(disk_cfg) if isinstance(disk_cfg, dict) else None
                if isinstance(local_cfg, dict) and local_cfg.get('backgroundUrl'):
                    if effective_disk_cfg is None or (
                        has_styles and local_cfg.get('backgroundUrl') != effective_disk_cfg.get('backgroundUrl')
                    ):
                        save_disk_config(local_cfg)
                        effective_disk_cfg = local_cfg
                    elif not has_styles and effective_disk_cfg.get('backgroundUrl'):
                        # Fresh IDE window: prefer shared disk config from Desktop/saved file
                        hydrate_cfg = dict(effective_disk_cfg)
                        if force:
                            hydrate_cfg['enabled'] = True
                        await cdp_eval(
                            ws,
                            300 + idx,
                            f"localStorage.setItem('{STORAGE_KEY}', {json.dumps(json.dumps(hydrate_cfg))});",
                        )
                elif effective_disk_cfg and effective_disk_cfg.get('backgroundUrl'):
                    hydrate_cfg = dict(effective_disk_cfg)
                    if force:
                        hydrate_cfg['enabled'] = True
                    await cdp_eval(
                        ws,
                        300 + idx,
                        f"localStorage.setItem('{STORAGE_KEY}', {json.dumps(json.dumps(hydrate_cfg))});",
                    )

                if force or not has_styles:
                    bootstrap_obj = {
                        'presets': presets,
                        'diskConfig': effective_disk_cfg,
                        'storageKey': STORAGE_KEY,
                        'forceEnable': bool(force),
                    }
                    bootstrap_expr = f"window.__ag_ide_bootstrap = {json.dumps(bootstrap_obj)};"
                    await cdp_eval(ws, 400 + idx, bootstrap_expr)
                    await cdp_eval(ws, 500 + idx, ide_js_code)
                    print(f"[IDE] [✓] Antigravity IDE Theme đã được kích hoạt trên cửa sổ ({title}) [port {port}].")
                else:
                    print(f"[IDE] [i] Theme đã hoạt động sẵn trên cửa sổ ({title}).")

                if not disable and chat_sync_info is None:
                    try:
                        chat_sync_info = await cdp_eval(
                            ws,
                            550 + idx,
                            """
                            (() => {
                                const cfg = typeof window.__ag_ide_getConfig === 'function' ? window.__ag_ide_getConfig() : null;
                                const bg = document.getElementById('ag-ide-bg');
                                const ifr = document.querySelector('iframe.webview');
                                const rect = ifr ? ifr.getBoundingClientRect() : null;
                                return {
                                    enabled: cfg ? !!cfg.enabled : true,
                                    bgImage: bg ? bg.style.backgroundImage : '',
                                    bgFilter: bg ? bg.style.filter : 'none',
                                    transparencyPercent: cfg ? Number(cfg.transparencyPercent || 80) : 80,
                                    viewportW: window.innerWidth,
                                    viewportH: window.innerHeight,
                                    ifrLeft: rect ? rect.left : 0,
                                    ifrTop: rect ? rect.top : 0
                                };
                            })()
                            """,
                            return_by_value=True,
                        )
                    except Exception:
                        pass

                success_count += 1
        except Exception as exc:
            print(f"[IDE] [!] Lỗi khi xử lý cửa sổ ({title}): {exc}")

    webview_targets = find_ide_webview_wrapper_targets(port)
    webview_css = '' if disable else build_ide_webview_wrapper_css()
    for w_idx, w_target in enumerate(webview_targets, start=1):
        w_ws_url = w_target['webSocketDebuggerUrl']
        try:
            async with websockets.connect(w_ws_url, max_size=50 * 1024 * 1024, open_timeout=5) as wws:
                if disable:
                    await cdp_eval(
                        wws,
                        600 + w_idx,
                        "(() => { const el = document.getElementById('ag-ide-webview-styles'); if (el) el.remove(); return true; })()",
                        return_by_value=True,
                    )
                    print("[IDE-Webview] [✓] Đã gỡ đồng bộ Webview wrapper.")
                    continue

                has_wv_styles = bool(
                    await cdp_eval(
                        wws,
                        650 + w_idx,
                        "!!document.getElementById('ag-ide-webview-styles')",
                        return_by_value=True,
                    )
                )
                if force or not has_wv_styles:
                    inject_wv_expr = f"""
                    (() => {{
                        let st = document.getElementById('ag-ide-webview-styles');
                        if (!st) {{
                            st = document.createElement('style');
                            st.id = 'ag-ide-webview-styles';
                            document.head.appendChild(st);
                        }}
                        st.textContent = {json.dumps(webview_css)};
                        return true;
                    }})()
                    """
                    await cdp_eval(wws, 680 + w_idx, inject_wv_expr, return_by_value=True)
                    print("[IDE-Webview] [✓] Đã đồng bộ color-scheme & nền trong suốt cho Webview wrapper.")
        except Exception as exc:
            print(f"[IDE-Webview] [!] Lỗi khi xử lý Webview wrapper: {exc}")

    chat_targets = find_ide_chat_targets(port)
    if not chat_sync_info:
        t_pct = float((disk_cfg or {}).get('transparencyPercent', 80) or 80)
        t_pct = max(30.0, min(95.0, t_pct))
        bg_url = str((disk_cfg or {}).get('backgroundUrl', '') or '')
        if bg_url == 'kanagawa_wave':
            bg_url = next((p['url'] for p in presets if p['id'] == 'kanagawa_wave'), '')
        elif bg_url == 'windows_xp_bliss':
            bg_url = next((p['url'] for p in presets if p['id'] == 'windows_xp_bliss'), '')
        chat_sync_info = {
            'enabled': bool((disk_cfg or {}).get('enabled', True)),
            'bgImage': f'url("{bg_url}")' if bg_url else '',
            'bgFilter': 'none',
            'transparencyPercent': t_pct,
            'viewportW': 1707,
            'viewportH': 1019,
            'ifrLeft': 1044,
            'ifrTop': 35,
        }

    t_clamped = max(30.0, min(95.0, float(chat_sync_info.get('transparencyPercent', 80) or 80)))
    editor_alpha = max(0.35, min(0.94, 1.0 - ((t_clamped - 20.0) / 100.0) * 0.4667))
    aux_alpha = max(0.32, editor_alpha - 0.10)
    chat_css = '' if disable else build_ide_chat_css(aux_alpha=aux_alpha)
    for c_idx, chat_target in enumerate(chat_targets, start=1):
        chat_ws_url = chat_target['webSocketDebuggerUrl']
        try:
            async with websockets.connect(chat_ws_url, max_size=50 * 1024 * 1024, open_timeout=5) as cws:
                if disable:
                    remove_chat_expr = """
                    (() => {
                        ['ag-ide-chat-styles', 'ag-ide-chat-bg'].forEach(id => {
                            const el = document.getElementById(id);
                            if (el) el.remove();
                        });
                        return true;
                    })()
                    """
                    await cdp_eval(cws, 700 + c_idx, remove_chat_expr, return_by_value=True)
                    print("[IDE-Chat] [✓] Đã tắt Theme trên khung Chat.")
                    continue

                chat_state = await cdp_eval(
                    cws,
                    800 + c_idx,
                    "({ hasStyle: !!document.getElementById('ag-ide-chat-styles'), hasBg: !!document.getElementById('ag-ide-chat-bg') })",
                    return_by_value=True,
                ) or {}
                if force or not chat_state.get('hasStyle') or not chat_state.get('hasBg'):
                    inject_chat_expr = f"""
                    (() => {{
                        const sync = {json.dumps(chat_sync_info)};
                        let st = document.getElementById('ag-ide-chat-styles');
                        if (!st) {{
                            st = document.createElement('style');
                            st.id = 'ag-ide-chat-styles';
                            document.head.appendChild(st);
                        }}
                        st.textContent = {json.dumps(chat_css)};

                        let bg = document.getElementById('ag-ide-chat-bg');
                        if (!bg) {{
                            bg = document.createElement('div');
                            bg.id = 'ag-ide-chat-bg';
                            const ov = document.createElement('div');
                            ov.id = 'ag-ide-chat-bg-overlay';
                            bg.appendChild(ov);
                            document.body.prepend(bg);
                        }}
                        bg.style.left = (-Number(sync.ifrLeft || 0)) + 'px';
                        bg.style.top = (-Number(sync.ifrTop || 0)) + 'px';
                        bg.style.width = Number(sync.viewportW || window.innerWidth) + 'px';
                        bg.style.height = Number(sync.viewportH || window.innerHeight) + 'px';
                        bg.style.backgroundImage = sync.bgImage || 'none';
                        bg.style.filter = sync.bgFilter || 'none';
                        bg.style.display = sync.enabled ? 'block' : 'none';
                        return {{ cssLen: st.textContent.length, bgLeft: bg.style.left, bgTop: bg.style.top }};
                    }})()
                    """
                    await cdp_eval(cws, 900 + c_idx, inject_chat_expr, return_by_value=True)
                    print("[IDE-Chat] [✓] Đã đồng bộ giao diện & background khung Chat!")
                else:
                    print("[IDE-Chat] [i] Theme khung Chat đã hoạt động sẵn.")
        except Exception as exc:
            print(f"[IDE-Chat] [!] Lỗi khi xử lý khung Chat: {exc}")

    return success_count > 0


def parse_args(argv):
    parser = argparse.ArgumentParser(description='Antigravity Theme Injector (Desktop + IDE)')
    parser.add_argument('--force', action='store_true', help='Re-inject and enable theme')
    parser.add_argument('--disable', '--remove', '--off', dest='disable', action='store_true', help='Disable and remove theme from UI')
    parser.add_argument('--target', choices=['all', 'desktop', 'ide'], default='all', help='Target application(s)')
    parser.add_argument('--ide-port', default=DEFAULT_IDE_PORT, help='CDP port for Antigravity IDE (default: 9223)')
    args, _ = parser.parse_known_args(argv)
    return args


async def main():
    args = parse_args(sys.argv[1:])
    disk_cfg = load_disk_config()
    desktop_port = None

    if args.target in ('all', 'desktop'):
        desktop_port, _ = await run_desktop_action(args.disable, args.force, disk_cfg)
        # Reload disk_cfg in case Desktop synced a fresher config
        disk_cfg = load_disk_config() or disk_cfg

    if args.target in ('all', 'ide'):
        await run_ide_action(args.disable, args.force, disk_cfg, args.ide_port, desktop_port=desktop_port)


if __name__ == '__main__':
    asyncio.run(main())
