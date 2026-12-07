/*
 * Deco Network Map card
 * A live radial map of every client on a TP-Link Deco mesh (tplink_deco integration),
 * grouped under the Deco it is connected to.
 *
 *   green = online      amber = seen in the last 24 h      brick red = not seen for 24 h+
 *   plum ring = no DHCP reservation (entity lacks the `reserved_label` label)      teal = Deco mesh links
 *
 *   Styled like the Kitchen Tablet panel cards: warm paper by day, night palette after sunset
 *   (or whatever the Home tab's day/night override says), full-height panel, phone layout.
 *
 *   Scroll / pinch to zoom, drag to pan, +/- buttons to zoom, the frame button to reset.
 *   Tap a Deco to focus on it: the map redraws with only that Deco, its upstream link and
 *   everything connected to it. "Whole network" goes back.
 *
 * Config: type: custom:deco-network-map-card
 *         title: Home Network          (optional)
 *         sun: sun.sun                 (optional, dark palette after sunset)
 *         reserved_label: dhcp_reserved (optional, label id that marks a DHCP reservation)
 *         switches:                    (optional, wired switches behind a Deco)
 *           - entity: device_tracker.office_cabin_deco_tl_sg105e   (optional, the switch's own tracker)
 *             name: Hallway switch                                  (optional)
 *             deco: device_tracker.hallway_deco                    (optional, defaults to the Deco the
 *                                                                    switch reports, else the main Deco)
 *             icon: mdi:switch                                      (optional)
 *             clients:                                              (devices plugged into the switch)
 *               - device_tracker.hallway_hallway_deco_doorbell
 */
const CARD_VERSION = "2.0.0";
const DAY_MS = 864e5;
const HISTORY_DAYS = 10;
const HISTORY_REFRESH_MS = 5 * 60e3;
const VB = 1100;
const CX = 550;
const CY = 550;
const MAX_ZOOM = 6;
const TAP_SLOP = 6;

// Status colours for the paper (light) and night (dark) palettes of the panel cards.
const PALETTES = {
  light: {
    status: { online: "#4f8a4b", recent: "#c9902a", stale: "#c0463b", reserve: "#8a5aa8", deco: "#3f7a86" },
    // ring = guide circles, node = node fill, ink/ink2 = labels, muted = secondary text, halo = label outline
    neutral: { ring: "#e2d8c8", node: "#fbf8f2", ink: "#2a251f", ink2: "#4a4239", muted: "#8c8273", halo: "#f6f1e8" },
  },
  dark: {
    status: { online: "#7fb878", recent: "#e7b955", stale: "#e0705f", reserve: "#b48ad6", deco: "#7cb5c0" },
    neutral: { ring: "#332e27", node: "#1e1b17", ink: "#f1eadf", ink2: "#d9d0c3", muted: "#9a8f80", halo: "#1c1915" },
  },
};
const COLORS = { ...PALETTES.light.status };
let N = { ...PALETTES.light.neutral };
const STATUS_TEXT = {
  online: "Online",
  recent: "Seen in the last 24 h",
  stale: "Not seen for 24 h+",
};
const BAND_TEXT = {
  band2_4: "2.4 GHz Wi-Fi",
  band5: "5 GHz Wi-Fi",
  band6: "6 GHz Wi-Fi",
  wired: "Wired",
};
const ICON_RULES = [
  [/doorbell/, "mdi:doorbell-video"],
  [/tl-sg|\bsg1\d\d|network switch|ethernet switch|lan switch|hallway switch/, "mdi:switch"],
  [/cam|camera/, "mdi:cctv"],
  [/iphone|phone|pixel|galaxy|android|\bs2\d|-s2\d/, "mdi:cellphone"],
  [/ipad|tablet|\btab\b|-tab-|tab-a/, "mdi:tablet"],
  [/\btv\b|-tv|tv$|360|box|roku|chromecast|firetv|shield/, "mdi:television"],
  [/macbook|laptop|-air|\bair\b|notebook/, "mdi:laptop"],
  [/desktop|\bpc\b/, "mdi:desktop-tower-monitor"],
  [/vacuum|dreame|roborock|roomba/, "mdi:robot-vacuum"],
  [/led|light|tradfri|tradfi|hue|bulb|wled/, "mdi:lightbulb-outline"],
  [/homeassistant|home-assistant/, "mdi:home-assistant"],
  [/printer/, "mdi:printer"],
  [/speaker|sonos|echo|homepod|nest/, "mdi:speaker"],
  [/watch/, "mdi:watch"],
  [/xbox|playstation|ps5|switch|console/, "mdi:controller"],
];

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const normMac = (m) => String(m || "").toUpperCase().replace(/:/g, "-");
const r1 = (n) => Math.round(n * 10) / 10;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function ago(ms) {
  const m = Math.round(Math.max(0, ms) / 60e3);
  if (m < 2) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

function guessIcon(name) {
  const n = String(name || "").toLowerCase();
  for (const [re, icon] of ICON_RULES) if (re.test(n)) return icon;
  return "mdi:devices";
}

function edge(a, b, color, { w = 1.6, dash = "", flow = false, opacity = 1 } = {}) {
  return `<line x1="${r1(a.x)}" y1="${r1(a.y)}" x2="${r1(b.x)}" y2="${r1(b.y)}" stroke="${color}" stroke-width="${w}" ${
    dash ? `stroke-dasharray="${dash}"` : ""
  } opacity="${opacity}" class="${flow ? "flow" : ""}"/>`;
}

class DecoNetworkMapCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._lastSeen = {};
    this._historyKey = "";
    this._historyAt = 0;
    this._selected = null;
    this._filter = null;
    this._focusId = null;
    this._view = null;
    this._sig = "";
    this._pointers = new Map();
    this._build();
  }

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = { title: "Home Network", reserved_label: "dhcp_reserved", switches: [], sun: "sun.sun", ...config };
    this._sig = "";
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  getCardSize() {
    return 12;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto" };
  }

  connectedCallback() {
    this._tick = setInterval(() => this._update(true), 60e3);
    this._ro = new ResizeObserver(() => this._update());
    this._ro.observe(this._mapEl);
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    this._ro?.disconnect();
    cancelAnimationFrame(this._anim);
  }

  _build() {
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; height: 100%; }
        [hidden] { display: none !important; }
        * { box-sizing: border-box; }
        .wrap {
          --bg:#ece6db; --card:#f8f4ec; --line:rgba(70,55,35,.09); --ink:#2a251f; --muted:#8c8273; --label:#9a7a52; --chip:#efe9de;
          --on:#f3c969; --onink:#3a2a05; --stage1:#fbf8f2; --stage2:#f1ebe0; --halo:#f6f1e8;
          position: relative; height: calc(100vh - var(--header-height, 56px)); min-height: 560px; padding: 14px 16px 16px;
          background: var(--bg); color: var(--ink); font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; font-size: 13px;
          display: flex; flex-direction: column; gap: 12px; overflow: hidden; transition: background .6s, color .6s;
        }
        .wrap.dark { --bg:#14120f; --card:#1e1b17; --line:rgba(255,240,220,.07); --ink:#f1eadf; --muted:#9a8f80; --label:#c8a679; --chip:#2a2620;
          --on:#e7b955; --stage1:#221e19; --stage2:#181511; --halo:#1c1915; }
        button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
        button:active { transform: scale(.97); }
        ha-icon { --mdc-icon-size: 18px; display: inline-flex; }
        .head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; min-height: 52px; }
        .title { display: flex; align-items: center; gap: 12px; margin-right: auto; min-width: 0; }
        .title > div { min-width: 0; }
        .title h1 { margin: 0; font-family: Fraunces, Georgia, serif; font-weight: 400; font-size: 28px; letter-spacing: -.5px; line-height: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .title .sub { display: block; margin-top: 3px; font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .badge { width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--card); border: 1px solid var(--line); color: var(--label); flex: none; }
        .back { width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--card); border: 1px solid var(--line); flex: none; }
        .chips { display: flex; flex-wrap: wrap; gap: 6px; }
        .chip {
          display: inline-flex; align-items: center; gap: 7px; padding: 7px 13px; border-radius: 999px; font-size: 12px; font-weight: 600;
          color: var(--ink); background: var(--card); border: 1px solid var(--line); white-space: nowrap;
        }
        .chip i { width: 9px; height: 9px; border-radius: 50%; display: inline-block; flex: none; }
        .chip.on { background: color-mix(in srgb, currentColor 12%, var(--card)); border-color: currentColor; }
        .clock { text-align: right; line-height: 1; flex: none; }
        .clock b { display: block; font-family: Fraunces, Georgia, serif; font-weight: 400; font-size: 30px; letter-spacing: -.5px; }
        .clock span { font-size: 11px; color: var(--muted); }
        .stage {
          position: relative; flex: 1; min-height: 0; border-radius: 18px; border: 1px solid var(--line); overflow: hidden;
          background: radial-gradient(ellipse at center, var(--stage1) 0%, var(--stage2) 100%);
          box-shadow: 0 1px 0 rgba(255,255,255,.4) inset, 0 6px 20px rgba(60,40,10,.05);
        }
        .map { position: absolute; inset: 0; touch-action: none; cursor: grab; display: flex; align-items: center; justify-content: center; }
        .map.dragging { cursor: grabbing; }
        svg { display: block; width: 100%; height: 100%; user-select: none; -webkit-user-select: none; }
        svg.enter { animation: enter 0.35s ease-out; transform-origin: center; }
        @keyframes enter { from { opacity: 0; transform: scale(0.9); } }
        .node, [data-eid], [data-focus] { cursor: pointer; }
        .node:hover circle.ring { stroke-width: 3.5; }
        .dim { opacity: 0.18; }
        .lbl { paint-order: stroke; stroke: var(--halo); stroke-width: 5px; stroke-linejoin: round; font-family: Inter, system-ui, sans-serif; }
        .flow { animation: flow 1.1s linear infinite; }
        @keyframes flow { to { stroke-dashoffset: -24; } }
        .pulse { animation: pulse 2.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
        @keyframes pulse { 50% { opacity: 0.35; } }
        .zoom { position: absolute; top: 12px; right: 12px; display: flex; flex-direction: column; gap: 6px; z-index: 1; }
        .zoom button {
          width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font-size: 20px; line-height: 1;
          color: var(--ink); background: var(--card); border: 1px solid var(--line); box-shadow: 0 2px 8px rgba(60,40,10,.08);
        }
        .zoom button:disabled { opacity: 0.4; cursor: default; }
        .zoom ha-icon { --mdc-icon-size: 19px; }
        .zoom .lvl { font-size: 11px; text-align: center; color: var(--muted); font-variant-numeric: tabular-nums; }
        .foot { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 11px; color: var(--muted); padding: 0 4px; }
        .foot span { display: inline-flex; align-items: center; gap: 6px; }
        .foot i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
        .empty { padding: 40px 16px; text-align: center; color: var(--muted); }
        .panel {
          position: absolute; left: 12px; right: 12px; bottom: 12px; max-width: 440px; margin: 0 auto; z-index: 2;
          background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 14px 16px;
          box-shadow: 0 12px 40px rgba(0,0,0,.18);
        }
        .p-head { display: flex; align-items: center; gap: 12px; }
        .p-icon { width: 42px; height: 42px; border-radius: 13px; border: 2px solid; display: grid; place-items: center; flex: none; }
        .p-icon ha-icon { --mdc-icon-size: 22px; }
        .p-name { font-family: Fraunces, Georgia, serif; font-weight: 400; font-size: 20px; line-height: 1.15; }
        .p-status { font-size: 12px; margin-top: 3px; font-weight: 600; }
        .p-close { margin-left: auto; align-self: flex-start; width: 30px; height: 30px; border-radius: 50%; background: var(--chip); color: var(--muted); font-size: 15px; display: grid; place-items: center; flex: none; }
        .p-grid { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; margin: 12px 0; font-size: 13px; }
        .p-grid div:nth-child(odd) { color: var(--muted); font-size: 10.5px; letter-spacing: .12em; text-transform: uppercase; font-weight: 600; padding-top: 2px; }
        .p-grid div:nth-child(even) { font-variant-numeric: tabular-nums; word-break: break-word; }
        .p-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .btn { flex: 1; min-width: 120px; padding: 10px 12px; border-radius: 12px; font-size: 13px; font-weight: 600; text-align: center; background: var(--chip); color: var(--ink); }
        .btn.purple { background: color-mix(in srgb, var(--reserve) 16%, var(--chip)); color: var(--reserve); }
        .btn.blue { background: var(--on); color: var(--onink); }
        @media (max-width: 700px) {
          .wrap { height: calc(100dvh - var(--header-height, 56px)); min-height: 0; padding: 10px 12px calc(12px + env(safe-area-inset-bottom)); gap: 10px; }
          .head { gap: 8px; min-height: 0; }
          .title { flex: 1 1 100%; }
          .title h1 { font-size: 24px; }
          .clock { display: none; }
          .chips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 -12px; padding: 0 12px; flex: 1 1 100%; }
          .chips::-webkit-scrollbar { display: none; }
          .stage { border-radius: 16px; }
          .zoom { top: 8px; right: 8px; }
          .zoom button { width: 40px; height: 40px; }
          .foot .tip { display: none; }
          .panel { left: 8px; right: 8px; bottom: 8px; max-width: none; padding: 12px 14px calc(12px + env(safe-area-inset-bottom)); max-height: 70%; overflow-y: auto; }
          .btn { padding: 12px; }
        }
      </style>
      <div class="wrap">
        <div class="head">
          <div class="title">
            <button class="back" data-action="overview" hidden title="Whole network"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
            <span class="badge home-badge"><ha-icon icon="mdi:lan"></ha-icon></span>
            <div><h1 class="title-text"></h1><span class="sub"></span></div>
          </div>
          <div class="chips"></div>
          <div class="clock"><b class="time">--:--</b><span>Tap a Deco to focus</span></div>
        </div>
        <div class="stage">
          <div class="map"></div>
          <div class="zoom">
            <button data-zoom="in" title="Zoom in" aria-label="Zoom in">+</button>
            <button data-zoom="out" title="Zoom out" aria-label="Zoom out">−</button>
            <button data-zoom="fit" title="Reset view" aria-label="Reset view"><ha-icon icon="mdi:fit-to-screen-outline"></ha-icon></button>
            <div class="lvl"></div>
          </div>
          <div class="panel-host"></div>
        </div>
        <div class="foot">
          <span class="tip">Pinch or scroll to zoom · drag to pan · tap a Deco to see what is on it</span>
          <span class="tip">Moving dashes = online and passing data</span>
          <span>Dashed = Wi-Fi · solid = wired</span>
          <span class="legend-reserve"></span>
        </div>
      </div>`;
    this._mapEl = this.shadowRoot.querySelector(".map");
    if (!document.getElementById("home-panel-fonts")) {
      const l = document.createElement("link");
      l.id = "home-panel-fonts";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500&family=Inter:wght@400;500;600&display=swap";
      document.head.appendChild(l);
    }
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    this.shadowRoot.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && (this._selected || this._focusId)) {
        if (this._selected) this._select(null);
        else this._setFocus(null);
      }
    });
    this._initGestures();
  }

  // ---------- interaction ----------

  _onClick(ev) {
    // The click that ends a drag or pinch on the map is not a tap.
    if (performance.now() - (this._dragEndAt || 0) < 250 && ev.target.closest(".map")) return;
    const el = ev.target.closest("[data-eid],[data-focus],[data-filter],[data-action],[data-zoom]");
    if (!el) {
      if (this._selected && !ev.target.closest(".panel")) this._select(null);
      return;
    }
    if (el.dataset.zoom) {
      this._zoomButton(el.dataset.zoom);
    } else if (el.dataset.filter !== undefined) {
      this._filter = this._filter === el.dataset.filter ? null : el.dataset.filter;
      this._update(true);
    } else if (el.dataset.focus) {
      this._setFocus(el.dataset.focus);
    } else if (el.dataset.eid) {
      this._select(this._selected === el.dataset.eid ? null : el.dataset.eid);
    } else if (el.dataset.action === "close") {
      this._select(null);
    } else if (el.dataset.action === "overview") {
      this._setFocus(null);
    } else if (el.dataset.action === "focus-selected") {
      this._setFocus(this._selected);
    } else if (el.dataset.action === "history") {
      this.dispatchEvent(
        new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._selected } })
      );
    } else if (el.dataset.action === "reserve") {
      this._toggleReserved(this._selected);
    }
  }

  _select(id) {
    this._selected = id;
    this._update(true);
  }

  _setFocus(id) {
    if (id === this._focusId) return;
    this._focusId = id;
    this._selected = null;
    this._view = null;
    this._enter = true;
    this._update(true);
  }

  async _toggleReserved(id) {
    const reg = this._hass.entities?.[id];
    const label = this._config.reserved_label;
    const labels = new Set(reg?.labels || []);
    if (labels.has(label)) labels.delete(label);
    else labels.add(label);
    try {
      await this._hass.callWS({ type: "config/entity_registry/update", entity_id: id, labels: [...labels] });
    } catch (err) {
      alert(`Could not update the reservation label: ${err.message || err}`);
    }
  }

  // ---------- zoom & pan ----------

  _svgEl() {
    return this._mapEl.querySelector("svg");
  }

  _curView() {
    return this._view || { x: 0, y: 0, w: VB };
  }

  _clampView(v) {
    const w = clamp(v.w, VB / MAX_ZOOM, VB);
    // Keep the view's centre over the map, so you can never pan it out of sight.
    const lo = Math.min(w / 2, VB / 2);
    const hi = Math.max(VB - w / 2, VB / 2);
    const cx = clamp(v.x + w / 2, lo, hi);
    const cy = clamp(v.y + w / 2, lo, hi);
    return { x: cx - w / 2, y: cy - w / 2, w };
  }

  _setView(v) {
    const c = this._clampView(v);
    this._view = c.w >= VB - 0.5 ? null : c;
    this._applyView();
  }

  _viewBox() {
    const v = this._curView();
    return `${r1(v.x)} ${r1(v.y)} ${r1(v.w)} ${r1(v.w)}`;
  }

  _applyView() {
    this._svgEl()?.setAttribute("viewBox", this._viewBox());
    const zoom = VB / this._curView().w;
    const root = this.shadowRoot;
    root.querySelector('[data-zoom="in"]').disabled = zoom >= MAX_ZOOM - 0.01;
    root.querySelector('[data-zoom="out"]').disabled = zoom <= 1.01;
    root.querySelector('[data-zoom="fit"]').disabled = !this._view;
    root.querySelector(".lvl").textContent = zoom > 1.01 ? `${zoom.toFixed(1)}×` : "";
  }

  _toSvg(clientX, clientY) {
    const svg = this._svgEl();
    const ctm = svg?.getScreenCTM();
    if (!ctm) return { x: CX, y: CY };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  _unitsPerPx() {
    const ctm = this._svgEl()?.getScreenCTM();
    return ctm && ctm.a ? 1 / ctm.a : VB / (Math.min(this._mapEl.clientWidth, this._mapEl.clientHeight) || VB);
  }

  _zoomedView(at, k) {
    const v = this._curView();
    const w = clamp(v.w * k, VB / MAX_ZOOM, VB);
    const f = w / v.w;
    return { x: at.x - (at.x - v.x) * f, y: at.y - (at.y - v.y) * f, w };
  }

  _zoomButton(kind) {
    const v = this._curView();
    const centre = { x: v.x + v.w / 2, y: v.y + v.w / 2 };
    if (kind === "fit") this._animateTo({ x: 0, y: 0, w: VB });
    else this._animateTo(this._zoomedView(centre, kind === "in" ? 0.6 : 1 / 0.6));
  }

  _animateTo(target) {
    cancelAnimationFrame(this._anim);
    const from = this._curView();
    const to = this._clampView(target);
    const t0 = performance.now();
    const dur = 240;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      this._setView({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e });
      if (t < 1) this._anim = requestAnimationFrame(step);
    };
    this._anim = requestAnimationFrame(step);
  }

  _initGestures() {
    const el = this._mapEl;
    el.addEventListener(
      "wheel",
      (ev) => {
        if (!this._svgEl()) return;
        ev.preventDefault();
        cancelAnimationFrame(this._anim);
        const dy = ev.deltaMode === 1 ? ev.deltaY * 33 : ev.deltaMode === 2 ? ev.deltaY * 400 : ev.deltaY;
        this._setView(this._zoomedView(this._toSvg(ev.clientX, ev.clientY), Math.exp(clamp(dy, -200, 200) * 0.0018)));
      },
      { passive: false }
    );
    el.addEventListener("pointerdown", (ev) => {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      cancelAnimationFrame(this._anim);
      this._pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY });
      if (this._pointers.size === 2) this._startDrag(ev.pointerId);
    });
    el.addEventListener("pointermove", (ev) => {
      const p = this._pointers.get(ev.pointerId);
      if (!p) return;
      if (this._pointers.size === 1) {
        if (!this._dragging) {
          if (Math.hypot(ev.clientX - p.x0, ev.clientY - p.y0) < TAP_SLOP) return;
          this._startDrag(ev.pointerId);
        }
        const s = this._unitsPerPx();
        const v = this._curView();
        this._setView({ x: v.x + (p.x - ev.clientX) * s, y: v.y + (p.y - ev.clientY) * s, w: v.w });
        p.x = ev.clientX;
        p.y = ev.clientY;
      } else if (this._pointers.size === 2) {
        const [a, b] = [...this._pointers.values()];
        const d0 = Math.hypot(a.x - b.x, a.y - b.y);
        const m0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        p.x = ev.clientX;
        p.y = ev.clientY;
        const d1 = Math.hypot(a.x - b.x, a.y - b.y);
        const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const s = this._unitsPerPx();
        const v = this._curView();
        this._setView({ x: v.x + (m0.x - m1.x) * s, y: v.y + (m0.y - m1.y) * s, w: v.w });
        if (d0 > 0 && d1 > 0) this._setView(this._zoomedView(this._toSvg(m1.x, m1.y), d0 / d1));
      }
    });
    const end = (ev) => {
      if (!this._pointers.delete(ev.pointerId)) return;
      if (this._pointers.size === 0 && this._dragging) {
        this._dragging = false;
        this._dragEndAt = performance.now();
        el.classList.remove("dragging");
      }
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  _startDrag(pointerId) {
    this._dragging = true;
    this._mapEl.classList.add("dragging");
    // Capture only once a drag has started, so a plain tap still reaches the node under it.
    for (const id of [pointerId, ...this._pointers.keys()]) {
      try {
        this._mapEl.setPointerCapture(id);
      } catch (err) {
        /* pointer already gone */
      }
    }
  }

  // ---------- data ----------

  _model() {
    const hass = this._hass;
    const now = Date.now();
    const label = this._config.reserved_label;
    const decos = [];
    const clients = [];
    for (const [id, st] of Object.entries(hass.states)) {
      if (!id.startsWith("device_tracker.")) continue;
      const a = st.attributes;
      if (a.device_type !== "deco" && a.device_type !== "client") continue;
      const reg = hass.entities?.[id];
      if (reg && (reg.platform !== "tplink_deco" || reg.hidden)) continue;
      const item = { id, st, a, reg, name: String(a.friendly_name || id).trim() || id };
      (a.device_type === "deco" ? decos : clients).push(item);
    }
    if (!decos.length) return { decos, clients, switches: [], all: clients, master: null };
    decos.sort((x, y) => (y.a.master ? 1 : 0) - (x.a.master ? 1 : 0) || x.name.localeCompare(y.name));
    const master = decos[0];
    const byMac = new Map(decos.map((d) => [normMac(d.a.mac), d]));
    const byName = (n) => {
      const s = String(n || "").trim().toLowerCase();
      return s ? decos.find((d) => d.name.toLowerCase() === s || d.name.toLowerCase().startsWith(`${s} `)) : undefined;
    };
    for (const d of decos) {
      d.kind = "deco";
      d.online = d.st.state === "home";
      d.short = d.name.replace(/\s*deco$/i, "").trim() || "Deco";
      d.parent = d === master ? null : byName(d.a.deco_device) || master;
      d.wired = [].concat(d.a.connection_type || []).includes("wired");
      d.clients = [];
      d.switches = [];
      d.children = [];
    }
    for (const d of decos) d.parent?.children.push(d);
    for (const c of clients) {
      c.kind = "client";
      c.online = c.st.state === "home";
      if (c.online) delete this._lastSeen[c.id];
      const hist = this._lastSeen[c.id];
      c.lastSeen = c.online ? now : hist !== undefined ? hist : Date.parse(c.st.last_changed);
      c.status = c.online ? "online" : c.lastSeen && now - c.lastSeen < DAY_MS ? "recent" : "stale";
      c.reserved = (c.reg?.labels || []).includes(label);
      c.band = c.a.connection_type;
      c.wired = c.band === "wired";
      c.down = +c.a.down_kilobytes_per_s || 0;
      c.up = +c.a.up_kilobytes_per_s || 0;
      c.active = c.online && c.down + c.up > 0;
      c.deco = byMac.get(normMac(c.a.deco_mac)) || byName(c.a.deco_device) || master;
    }

    // Switches: a wired switch hangs off a Deco, and the devices plugged into it hang off the switch.
    const byId = new Map(clients.map((c) => [c.id, c]));
    const switches = [];
    const cfgs = Array.isArray(this._config.switches) ? this._config.switches : [];
    cfgs.forEach((cfg, i) => {
      if (!cfg || typeof cfg !== "object") return;
      let sw = cfg.entity ? byId.get(cfg.entity) : undefined;
      if (sw && sw.isSwitch) return;
      if (!sw) {
        sw = {
          id: `switch:${i}`, kind: "client", a: {}, virtual: true, name: "Switch", online: false, status: "stale",
          reserved: true, band: "wired", wired: true, down: 0, up: 0, active: false,
        };
      }
      sw.isSwitch = true;
      if (cfg.name) sw.name = String(cfg.name);
      sw.icon = cfg.icon || sw.reg?.icon || "mdi:switch";
      sw.deco = (cfg.deco && decos.find((d) => d.id === cfg.deco)) || sw.deco || master;
      sw.clients = [].concat(cfg.clients || [])
        .map((id) => byId.get(id))
        .filter((c) => c && c !== sw && !c.via && !c.isSwitch);
      for (const c of sw.clients) {
        c.via = sw;
        c.deco = sw.deco;
      }
      sw.clients.sort((x, y) => x.name.localeCompare(y.name));
      sw.active = sw.clients.some((c) => c.active);
      // An unmanaged switch rarely shows up as online itself; if anything behind it is online, it is up.
      if (!sw.online && sw.clients.some((c) => c.online)) {
        sw.online = true;
        sw.status = "online";
        sw.inferred = true;
      }
      switches.push(sw);
    });
    const swSet = new Set(switches);
    const plain = clients.filter((c) => !swSet.has(c));
    for (const c of plain) c.deco?.clients.push(c);
    for (const sw of switches) sw.deco.switches.push(sw);
    // Keep each switch's devices next to each other on the ring.
    const groupKey = (c) => (c.via ? `1${c.via.name}` : "0");
    for (const d of decos) {
      d.clients.sort((x, y) => groupKey(x).localeCompare(groupKey(y)) || x.name.localeCompare(y.name));
      d.switches.sort((x, y) => x.name.localeCompare(y.name));
    }
    const all = plain.concat(switches.filter((s) => !s.virtual));
    return { decos, clients: plain, switches, all, master };
  }

  async _fetchHistory(offline) {
    const ids = offline.map((c) => c.id).sort();
    const key = ids.join(",");
    if (!ids.length || this._loading) return;
    if (key === this._historyKey && Date.now() - this._historyAt < HISTORY_REFRESH_MS) return;
    this._loading = true;
    try {
      const now = Date.now();
      const res = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(now - HISTORY_DAYS * DAY_MS).toISOString(),
        end_time: new Date(now).toISOString(),
        entity_ids: ids,
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      const time = (row) => (row.lu !== undefined ? row.lu * 1000 : Date.parse(row.last_updated || row.last_changed));
      for (const id of ids) {
        const rows = res?.[id] || [];
        let seen = null;
        rows.forEach((row, i) => {
          if ((row.s ?? row.state) === "home") seen = rows[i + 1] ? time(rows[i + 1]) : now;
        });
        this._lastSeen[id] = seen;
      }
    } catch (err) {
      console.warn("deco-network-map-card: history lookup failed", err);
    } finally {
      this._historyKey = key;
      this._historyAt = Date.now();
      this._loading = false;
      this._update(true);
    }
  }

  _applyTheme() {
    let t = null;
    try {
      t = localStorage.getItem("home-panel-theme");
    } catch (err) {
      /* storage blocked */
    }
    const sun = this._hass.states[this._config.sun];
    const dark = t ? t === "dark" : sun?.state === "below_horizon";
    const pal = PALETTES[dark ? "dark" : "light"];
    Object.assign(COLORS, pal.status);
    N = { ...pal.neutral };
    const wrap = this.shadowRoot.querySelector(".wrap");
    wrap.classList.toggle("dark", dark);
    wrap.style.setProperty("--reserve", COLORS.reserve);
    this.shadowRoot.querySelector(".time").textContent = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    this.shadowRoot.querySelector(".legend-reserve").innerHTML = `<i style="background:${COLORS.reserve}"></i>Plum ring = no DHCP reservation`;
    return dark;
  }

  _update(force) {
    if (!this._hass || !this._config) return;
    const dark = this._applyTheme();
    const m = this._model();
    if (this._focusId && !m.decos.some((d) => d.id === this._focusId)) this._focusId = null;
    this._fetchHistory(m.all.filter((c) => !c.online));
    const w = this._mapEl.clientWidth || 800;
    const h = this._mapEl.clientHeight || w;
    const width = Math.round(Math.min(w, h));
    const sig = [
      width,
      dark,
      this._selected,
      this._filter,
      this._focusId,
      this._historyAt,
      ...m.decos.map((d) => d.st.last_updated + d.name),
      ...m.all.map((c) => c.st.last_updated + (c.reserved ? "r" : "")),
    ].join("|");
    if (!force && sig === this._sig) return;
    this._sig = sig;
    this._render(m, width);
  }

  // ---------- rendering ----------

  _render(m, width) {
    const root = this.shadowRoot;
    const focus = this._focusId ? m.decos.find((d) => d.id === this._focusId) : null;
    root.querySelector(".back").hidden = !focus;
    root.querySelector(".home-badge").hidden = !!focus;
    root.querySelector(".title-text").textContent = focus ? `${focus.short} Deco` : this._config.title;
    const onlineNow = (focus ? focus.clients : m.all).filter((c) => c.online).length;
    root.querySelector(".sub").textContent = focus
      ? `${focus.clients.length + focus.switches.filter((s) => !s.virtual).length} devices · ${onlineNow} online · tap ‹ for the whole network`
      : `${m.decos.length} Decos · ${m.all.length} devices · ${onlineNow} online${
          m.master && m.master.a.internet_online === false ? " · internet down" : ""
        }`;

    const scope = focus ? focus.clients.concat(focus.switches.filter((s) => !s.virtual)) : m.all;
    const counts = { online: 0, recent: 0, stale: 0, reserve: 0 };
    for (const c of scope) {
      counts[c.status] += 1;
      if (!c.reserved) counts.reserve += 1;
    }
    const chip = (key, text) =>
      `<button class="chip ${this._filter === key ? "on" : ""}" data-filter="${key}" style="${
        this._filter === key ? `color:${COLORS[key]}` : ""
      }"><i style="background:${COLORS[key]}"></i>${counts[key]} ${text}</button>`;
    root.querySelector(".chips").innerHTML =
      chip("online", "Online") + chip("recent", "Seen &lt; 24h") + chip("stale", "Not seen 24h+") + chip("reserve", "Needs a reservation");

    if (!m.decos.length) {
      this._mapEl.innerHTML = `<div class="empty">No TP-Link Deco devices found. Is the tplink_deco integration loaded?</div>`;
      root.querySelector(".panel-host").innerHTML = "";
      return;
    }
    this._mapEl.innerHTML = this._svg(m, width, focus);
    if (this._enter) {
      this._svgEl()?.classList.add("enter");
      this._enter = false;
    }
    this._applyView();
    root.querySelector(".panel-host").innerHTML = this._panel(m);
  }

  _matches(c) {
    if (!this._filter) return true;
    return this._filter === "reserve" ? !c.reserved : c.status === this._filter;
  }

  _geometry(width) {
    // Size text for roughly 9px on screen, so labels stay readable on a phone.
    const scale = width / VB;
    const fs = Math.min(30, Math.max(14, 10 / scale));
    const compact = fs > 20;
    const maxChars = compact ? 12 : 18;
    const labelSpace = fs * 0.56 * maxChars + fs + 16;
    const R2 = CX - 20 - labelSpace;
    const R1 = R2 * (compact ? 0.56 : 0.5);
    const decoR = fs * (compact ? 1.05 : 1.25);
    return { fs, compact, maxChars, R2, R1, decoR, node: 12 };
  }

  _ringOf(d) {
    return [...d.switches.filter((s) => !s.clients.length), ...d.clients];
  }

  _svg(m, width, focus) {
    const g = this._geometry(width);
    const P = { rings: [], lines: [], nodes: [], hubs: [], labels: [] };
    if (focus) this._focusScene(m, focus, g, P);
    else this._overviewScene(m, g, P);
    return `<svg viewBox="${this._viewBox()}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Network map">
      ${P.rings.map((r) => `<circle cx="${CX}" cy="${CY}" r="${r1(r)}" fill="none" stroke="${N.ring}" stroke-width="1.2"/>`).join("")}
      ${P.lines.join("")}${P.nodes.join("")}${P.hubs.join("")}${P.labels.join("")}
    </svg>`;
  }

  _overviewScene(m, g, P) {
    const { decos, master } = m;
    const sats = decos.filter((d) => d !== master);
    const { R1, R2, fs } = g;
    P.rings.push(R1, R2);
    // Each Deco gets a slice of the circle sized by its device count. The main Deco sits in
    // the centre; the circle is turned so that a gap between two slices points straight up,
    // which leaves room for the Internet node above the main Deco.
    const weight = (d) => Math.max(this._ringOf(d).length, 1) + 1.2;
    const order = [master, ...sats];
    const total = order.reduce((s, d) => s + weight(d), 0);
    const step = (2 * Math.PI) / total;
    let start = Math.PI / 2 - (weight(master) * step) / 2;
    for (const d of order) {
      d.start = start;
      d.angle = start + (weight(d) * step) / 2;
      start += weight(d) * step;
    }
    const top = -Math.PI / 2;
    const gap = (a) => Math.abs(Math.atan2(Math.sin(a - top), Math.cos(a - top)));
    const bounds = (sats.length > 1 ? sats.slice(1) : order).map((d) => d.start);
    const turn = top - bounds.reduce((best, b) => (gap(b) < gap(best) ? b : best));
    for (const d of order) {
      d.start += turn;
      d.angle += turn;
    }
    master.x = CX;
    master.y = CY;
    for (const d of sats) {
      d.x = CX + R1 * Math.cos(d.angle);
      d.y = CY + R1 * Math.sin(d.angle);
    }
    g.node = Math.max(12, Math.min(fs * 0.8, R2 * step * 0.36));

    // Internet link
    this._internet(P, master, { x: CX, y: CY - R1 * 0.6 }, g);

    // Backhaul links between Decos
    for (const d of sats) this._backhaul(P, d.parent || master, d);

    // Devices
    for (const d of order) {
      const ring = this._ringOf(d);
      const n = ring.length;
      ring.forEach((it, j) => {
        it.ang = d.angle + (j - (n - 1) / 2) * step;
      });
      const swR = d === master ? R1 * 0.72 : (R1 + R2) / 2;
      for (const sw of d.switches) if (sw.clients.length) this._placeSwitch(P, sw, d, swR, g);
      for (const it of ring) this._ringItem(P, it, it.via || d, g);
    }

    // Decos on top of the lines. Tapping one focuses the map on it.
    for (const d of order) {
      const sub = d === master ? "Main · gateway" : d.wired ? "Wired backhaul" : "Wireless backhaul";
      this._decoHub(P, d, d.x, d.y, g.decoR, g, {
        attr: `data-focus="${esc(d.id)}"`,
        sub: `${sub} · ${d.clients.filter((c) => c.online).length} online`,
      });
    }
  }

  _focusScene(m, d, g, P) {
    const { R2, fs } = g;
    P.rings.push(R2);
    const ring = [...d.children, ...this._ringOf(d)];
    const n = ring.length;
    // Spread everything round the full circle, leaving a gap at the top for the upstream link.
    const step = (2 * Math.PI) / (n + 3);
    const top = -Math.PI / 2;
    ring.forEach((it, j) => {
      it.ang = top + 2 * step + j * step;
    });
    g.node = Math.max(14, Math.min(fs * 1.05, R2 * step * 0.38));
    d.x = CX;
    d.y = CY;
    const up = { x: CX, y: CY - R2 * 0.5 };
    if (d === m.master) {
      this._internet(P, d, up, g);
    } else {
      const p = d.parent || m.master;
      p.x = up.x;
      p.y = up.y;
      this._backhaul(P, p, d);
      this._decoHub(P, p, p.x, p.y, g.decoR * 0.85, g, {
        attr: `data-focus="${esc(p.id)}"`,
        sub: `Upstream · ${d.wired ? "wired" : "wireless"} backhaul`,
        above: true,
      });
    }
    for (const sw of d.switches) if (sw.clients.length) this._placeSwitch(P, sw, d, R2 * 0.55, g);
    for (const it of ring) this._ringItem(P, it, it.kind === "deco" ? d : it.via || d, g);
    if (!n) {
      P.labels.push(
        `<text class="lbl" x="${CX}" y="${r1(CY + R2 * 0.55)}" text-anchor="middle" font-size="${r1(fs)}" fill="${N.muted}">Nothing connected right now</text>`
      );
    }
    const role = d === m.master ? "Main · gateway" : d.wired ? "Wired backhaul" : "Wireless backhaul";
    this._decoHub(P, d, CX, CY, g.decoR * 1.3, g, {
      attr: `data-eid="${esc(d.id)}"`,
      sub: `${role} · ${d.clients.filter((c) => c.online).length} online`,
      always: true,
    });
  }

  _internet(P, master, at, g) {
    const online = master.a.internet_online !== false && master.online;
    const color = online ? COLORS.online : COLORS.stale;
    P.lines.push(edge(master, at, color, { w: 3, dash: "10 8", flow: online }));
    P.hubs.push(this._iconNode(at.x, at.y, g.fs * 0.85, "mdi:web", color, null, ""));
    P.labels.push(
      `<text class="lbl" x="${r1(at.x)}" y="${r1(at.y - g.fs * 1.3)}" text-anchor="middle" font-size="${r1(
        g.fs
      )}" font-weight="600" fill="${N.ink}">Internet</text>`
    );
  }

  _backhaul(P, parent, d) {
    const color = d.online ? COLORS.deco : COLORS.stale;
    P.lines.push(edge(parent, d, color, { w: 3, dash: d.wired ? "" : "10 8", flow: d.online, opacity: 0.9 }));
  }

  _placeSwitch(P, sw, d, radius, g) {
    const angs = sw.clients.map((c) => c.ang);
    const ang = angs.reduce((s, a) => s + a, 0) / angs.length;
    sw.x = CX + radius * Math.cos(ang);
    sw.y = CY + radius * Math.sin(ang);
    const color = sw.online ? COLORS.deco : COLORS.stale;
    P.lines.push(edge(d, sw, color, { w: 3, flow: sw.active, opacity: 0.9 }));
    const status = sw.virtual ? (sw.online ? "online" : "stale") : sw.status;
    const ring = sw.virtual || sw.reserved ? COLORS[status] : COLORS.reserve;
    const r = Math.max(g.node * 1.15, g.decoR * 0.75);
    P.hubs.push(
      this._iconNode(sw.x, sw.y, r, sw.icon, ring, sw.virtual || sw.reserved ? null : COLORS[status], `data-eid="${esc(sw.id)}"`, "", this._selected === sw.id)
    );
    const on = sw.clients.filter((c) => c.online).length;
    const ty = sw.y + r + g.fs * 1.0;
    P.labels.push(
      `<text class="lbl" x="${r1(sw.x)}" y="${r1(ty)}" text-anchor="middle" font-size="${r1(g.fs * 0.9)}" font-weight="600" fill="${N.ink}" data-eid="${esc(
        sw.id
      )}">${esc(sw.name)}</text>` +
        (g.compact
          ? ""
          : `<text class="lbl" x="${r1(sw.x)}" y="${r1(ty + g.fs * 0.95)}" text-anchor="middle" font-size="${r1(g.fs * 0.72)}" fill="${N.muted}">${esc(
              `Switch · ${on}/${sw.clients.length} online`
            )}</text>`)
    );
  }

  _ringItem(P, it, from, g) {
    const { R2, fs, maxChars, node } = g;
    const cos = Math.cos(it.ang);
    const sin = Math.sin(it.ang);
    const x = CX + R2 * cos;
    const y = CY + R2 * sin;
    const to = { x, y };
    let ring;
    let dot = null;
    let icon;
    let attr;
    let dim = "";
    let sel = false;
    let textColor;
    let name;
    if (it.kind === "deco") {
      ring = it.online ? COLORS.online : COLORS.stale;
      icon = "mdi:router-wireless";
      attr = `data-focus="${esc(it.id)}"`;
      textColor = N.ink;
      name = `${it.short} Deco`;
      this._backhaul(P, from, Object.assign(it, { x, y }));
    } else {
      const color = COLORS[it.status];
      dim = this._matches(it) ? "" : "dim";
      sel = this._selected === it.id;
      const opacity = it.status === "online" ? 0.85 : it.status === "recent" ? 0.7 : 0.45;
      P.lines.push(
        `<g class="${dim}">${edge(from, to, color, { w: sel ? 3 : 1.6, dash: it.wired ? "" : "5 6", opacity })}${
          it.active ? edge(from, to, color, { w: 2.4, dash: "4 8", flow: true }) : ""
        }</g>`
      );
      ring = it.reserved ? color : COLORS.reserve;
      dot = it.reserved ? null : color;
      icon = this._icon(it);
      attr = `data-eid="${esc(it.id)}"`;
      textColor = it.status === "online" ? N.ink2 : color;
      name = it.name;
      it.x = x;
      it.y = y;
    }
    P.nodes.push(this._iconNode(x, y, node, icon, ring, dot, attr, dim, sel, it.kind === "deco"));

    const deg = (it.ang * 180) / Math.PI;
    const flip = cos < 0;
    const lx = CX + (R2 + node + 8) * cos;
    const ly = CY + (R2 + node + 8) * sin;
    const label = name.length > maxChars ? `${name.slice(0, maxChars - 1)}…` : name;
    P.labels.push(
      `<text class="lbl ${dim}" transform="translate(${r1(lx)} ${r1(ly)}) rotate(${r1(flip ? deg + 180 : deg)})" text-anchor="${
        flip ? "end" : "start"
      }" dominant-baseline="central" font-size="${r1(fs * 0.9)}" fill="${textColor}" ${attr}${
        it.kind === "deco" ? ' font-weight="600"' : ""
      }><title>${esc(name)}</title>${esc(label)}</text>`
    );
  }

  _decoHub(P, d, x, y, r, g, { attr, sub, above = false, always = false }) {
    const color = d.online ? COLORS.online : COLORS.stale;
    P.hubs.push(this._iconNode(x, y, r, "mdi:router-wireless", color, null, attr, "", this._selected === d.id, true));
    const name = g.compact && !always ? d.short : `${d.short} Deco`;
    const showSub = !g.compact || always;
    const ty = above ? y - r - g.fs * (showSub ? 1.5 : 0.55) : y + r + g.fs * 1.05;
    P.labels.push(
      `<text class="lbl" x="${r1(x)}" y="${r1(ty)}" text-anchor="middle" font-size="${r1(g.fs)}" font-weight="600" fill="${N.ink}" ${attr}>${esc(
        name
      )}</text>` +
        (showSub
          ? `<text class="lbl" x="${r1(x)}" y="${r1(ty + g.fs * 1.05)}" text-anchor="middle" font-size="${r1(g.fs * 0.78)}" fill="${N.muted}">${esc(
              sub
            )}</text>`
          : "")
    );
  }

  _icon(it) {
    return it.icon || it.reg?.icon || guessIcon(it.a?.host_name || it.name);
  }

  _iconNode(x, y, r, icon, ring, dot, attr, cls = "", selected = false, big = false) {
    const size = r * (big ? 1.15 : 1.1);
    return `<g class="node ${cls}" ${attr || ""}>
      ${selected ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 7)}" fill="none" stroke="${ring}" stroke-width="2" class="pulse"/>` : ""}
      <circle class="ring" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${N.node}" stroke="${ring}" stroke-width="${big ? 3 : 2.4}"/>
      <foreignObject x="${r1(x - size / 2)}" y="${r1(y - size / 2)}" width="${r1(size)}" height="${r1(size)}" style="pointer-events:none">
        <ha-icon icon="${esc(icon)}" style="--mdc-icon-size:${r1(size)}px;display:block;color:${ring}"></ha-icon>
      </foreignObject>
      ${
        dot
          ? `<circle cx="${r1(x + r * 0.72)}" cy="${r1(y - r * 0.72)}" r="${r1(Math.max(4, r * 0.32))}" fill="${dot}" stroke="${N.node}" stroke-width="2"/>`
          : ""
      }
    </g>`;
  }

  _panel(m) {
    const id = this._selected;
    if (!id) return "";
    const deco = m.decos.find((d) => d.id === id);
    const c = m.all.find((x) => x.id === id) || m.switches.find((x) => x.id === id);
    if (!deco && !c) return "";
    const now = Date.now();
    const row = (k, v) => `<div>${esc(k)}</div><div>${esc(v)}</div>`;
    let color;
    let status;
    let icon;
    let rows = "";
    let actions = "";
    if (deco) {
      color = deco.online ? COLORS.online : COLORS.stale;
      status = deco.online ? "Online" : "Offline";
      icon = "mdi:router-wireless";
      rows += row("Role", deco === m.master ? "Main Deco (gateway)" : `Satellite via ${(deco.parent || m.master).short}`);
      if (deco !== m.master) rows += row("Backhaul", deco.wired ? "Wired" : "Wireless");
      rows += row("Clients", `${deco.clients.filter((x) => x.online).length} online of ${deco.clients.length}`);
      if (deco.switches.length) rows += row("Switches", deco.switches.map((s) => s.name).join(", "));
      rows += row("IP", deco.a.ip || "—");
      rows += row("MAC", deco.a.mac || "—");
      rows += row("Model", [deco.a.device_model, deco.a.hw_version && `HW ${deco.a.hw_version}`].filter(Boolean).join(" · ") || "—");
      rows += row("Firmware", deco.a.sw_version || "—");
      if (deco === m.master) rows += row("Internet", deco.a.internet_online === false ? "Offline" : "Online");
      if (this._focusId !== deco.id) actions += `<button class="btn blue" data-action="focus-selected">Show connected devices</button>`;
    } else if (c.isSwitch) {
      const st = c.virtual ? (c.online ? "online" : "stale") : c.status;
      color = COLORS[st];
      status = (c.online ? "Online" : STATUS_TEXT[st]) + (c.inferred ? " (devices behind it are online)" : "");
      if (!c.virtual) status += c.reserved ? " · DHCP reserved" : " · no DHCP reservation";
      icon = c.icon;
      rows += row("Connected to", `${c.deco.short} Deco · Wired`);
      rows += row("Devices", `${c.clients.filter((x) => x.online).length} online of ${c.clients.length}`);
      rows += row("Plugged in", c.clients.map((x) => x.name).join(", ") || "—");
      if (!c.virtual) {
        rows += row("IP", c.a.ip || "—");
        rows += row("MAC", c.a.mac || "—");
        if (!c.online && !c.inferred) rows += row("Last seen", c.lastSeen ? ago(now - c.lastSeen) : `over ${HISTORY_DAYS} days ago`);
      }
    } else {
      color = COLORS[c.status];
      status = STATUS_TEXT[c.status] + (c.reserved ? " · DHCP reserved" : " · no DHCP reservation");
      icon = this._icon(c);
      const link = c.via ? "Wired" : BAND_TEXT[c.band] || c.band;
      rows += row(
        "Connected to",
        `${c.via ? `${c.via.name} → ` : ""}${c.deco ? `${c.deco.short} Deco` : "—"}${link ? ` · ${link}` : ""}`
      );
      rows += row("IP", c.a.ip || "—");
      rows += row("MAC", c.a.mac || "—");
      if (c.online) {
        rows += row("Online since", ago(now - Date.parse(c.st.last_changed)));
        rows += row("Traffic", `↓ ${c.down.toFixed(1)} kB/s · ↑ ${c.up.toFixed(1)} kB/s`);
      } else {
        rows += row("Last seen", c.lastSeen ? ago(now - c.lastSeen) : `over ${HISTORY_DAYS} days ago`);
      }
      if (c.a.host_name && c.a.host_name !== c.name) rows += row("Host name", c.a.host_name);
    }
    if (c && !c.virtual && this._hass.user?.is_admin) {
      actions += `<button class="btn ${c.reserved ? "" : "purple"}" data-action="reserve">${
        c.reserved ? "Remove reservation mark" : "Mark as DHCP reserved"
      }</button>`;
    }
    if (!c?.virtual) actions += `<button class="btn" data-action="history">History</button>`;
    const ring = c && !c.virtual && !c.reserved ? COLORS.reserve : color;
    const title = deco ? `${deco.short} Deco` : c.name;
    return `<div class="panel">
      <div class="p-head">
        <div class="p-icon" style="border-color:${ring};color:${ring}"><ha-icon icon="${esc(icon)}"></ha-icon></div>
        <div><div class="p-name">${esc(title)}</div>
        <div class="p-status" style="color:${color}">● ${esc(status)}</div></div>
        <button class="p-close" data-action="close" aria-label="Close">✕</button>
      </div>
      <div class="p-grid">${rows}</div>
      <div class="p-actions">${actions}</div>
    </div>`;
  }
}

if (!customElements.get("deco-network-map-card")) {
  customElements.define("deco-network-map-card", DecoNetworkMapCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "deco-network-map-card",
    name: "Deco Network Map",
    description: "Live map of every device on a TP-Link Deco mesh and the Deco it is connected to.",
  });
  console.info(`%c DECO-NETWORK-MAP %c ${CARD_VERSION} `, "background:#3f7a86;color:#fff", "background:#14120f;color:#fff");
}
