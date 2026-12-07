/*
 * Plants panel card – the Kitchen Tablet's Plants tab, in the same paper / night style as the
 * home panel cards (Home, Transport, Climate, Lights, Music).
 *
 *   type: custom:plants-panel-card
 *   home_view: home                       # back button / swipe right goes here
 *   sun: sun.sun                          # dark palette after sunset (or the Home tab's day/night override)
 *   weather: weather.forecast_home
 *   needing: sensor.plants_needing_care   # 'none' or a list of plant names
 *   done: sensor.plants_looked_after_today
 *   rain: { last: input_datetime.garden_last_rain, today: input_number.garden_rain_today, next: input_number.garden_rain_next_24h }
 *   rooms:
 *     - name: Living room
 *       icon: mdi:sofa
 *       plants:
 *         - name: Big Monstera
 *           icon: mdi:leaf
 *           hash: '#plant-big-monstera'          # opens this plant's sheet (also from links elsewhere)
 *           care: sensor.big_monstera_care       # status line
 *           photo: input_text.big_monstera_photo # image id from the photo check-up
 *           health: input_text.big_monstera_health  # "emoji|label|YYYY-MM-DD|text"
 *           nickname: input_text.big_monstera_nickname  # optional; defaults to input_text.<id>_nickname
 *           latin: Monstera deliciosa
 *           interval: Water every ~7 days in summer · ~12 in winter
 *           buttons: [{ name, icon, entity, tap_action }]   # tap runs the action, hold opens `entity`
 *           info: ["### 💧 Watering\n…"]                     # simple markdown: ###, -, **bold**, *italic*
 *
 * Camera: the 📷 button on each tile and on the plant sheet (and any button that opens
 * script.plant_photo_checkup) opens the phone's camera, uploads the photo to Home Assistant's image
 * store and runs script.plant_photo_checkup for that plant. The plant id comes from `id`, or from
 * the `photo` helper (input_text.<id>_photo).
 *
 * Nicknames: tap the pencil next to a plant's name on its sheet to give it a nickname. The nickname
 * is stored in input_text.<id>_nickname and shown instead of `name`; the real name stays visible
 * next to it (greyed on tiles, in the subtitle on the sheet). Clear it to go back to the real name.
 *
 * Phones (narrow screens) get a single-column layout with a compact top bar.
 */
const VERSION = '1.2.0';
const PHOTO_SCRIPT = 'script.plant_photo_checkup';
const MAX_SIDE = 1600; // photos are scaled down to this before upload

const CSS = `
:host { display:block; height:100%; }
[hidden] { display:none !important; }
* { box-sizing:border-box; }
.wrap {
  --bg:#ece6db; --card:#f8f4ec; --line:rgba(70,55,35,.09); --ink:#2a251f; --muted:#8c8273; --label:#9a7a52;
  --chip:#efe9de; --on:#f3c969; --onink:#3a2a05; --ok:#4f8a4b; --warn:#c07a2c; --bad:#c0463b;
  position:relative; height:calc(100vh - var(--header-height, 56px)); min-height:600px; padding:14px 16px 16px;
  background:var(--bg); color:var(--ink); font-family:Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; font-size:13px;
  display:flex; flex-direction:column; gap:12px; overflow:hidden; transition:background .6s, color .6s;
  user-select:none; -webkit-user-select:none; }
.wrap.dark { --bg:#14120f; --card:#1e1b17; --line:rgba(255,240,220,.07); --ink:#f1eadf; --muted:#9a8f80; --label:#c8a679; --chip:#2a2620; --on:#e7b955; }
.wrap.in-left { animation:inl .28s ease-out; }
@keyframes inl { from { transform:translateX(-40px); opacity:0; } }
button { font:inherit; color:inherit; background:none; border:0; padding:0; cursor:pointer; text-align:left; -webkit-tap-highlight-color:transparent; }
button:active { transform:scale(.97); }
ha-icon { --mdc-icon-size:18px; display:inline-flex; }
.top { display:flex; align-items:center; justify-content:space-between; gap:16px; min-height:52px; }
.title { display:flex; align-items:center; gap:12px; min-width:0; }
.title h1 { margin:0; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:28px; letter-spacing:-.5px; line-height:1; white-space:nowrap; }
.title span { display:block; margin-top:3px; font-size:11px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.title > div { min-width:0; }
.right { display:flex; align-items:center; gap:10px; min-width:0; }
.clock { text-align:right; line-height:1; flex:none; margin-left:4px; }
.clock b { display:block; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:30px; letter-spacing:-.5px; }
.clock span { font-size:11px; color:var(--muted); }
.iconbtn { width:34px; height:34px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:var(--card); border:1px solid var(--line); flex:none; }
.pill { display:inline-flex; align-items:center; gap:6px; padding:7px 14px; border-radius:999px; font-size:12px; font-weight:600; background:var(--card); border:1px solid var(--line); white-space:nowrap; min-width:0; }
.pill span { overflow:hidden; text-overflow:ellipsis; }
.pill ha-icon { --mdc-icon-size:15px; }
.pill.ok { color:var(--ok); } .pill.warn { color:var(--warn); border-color:color-mix(in srgb, var(--warn) 35%, transparent); }
.pill.rain { color:var(--muted); }
.card { background:var(--card); border:1px solid var(--line); border-radius:18px; padding:12px 14px; min-height:0;
  box-shadow:0 1px 0 rgba(255,255,255,.4) inset, 0 6px 20px rgba(60,40,10,.05); transition:background .6s; }
.hd { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; gap:8px; }
.lbl { display:flex; align-items:center; gap:7px; font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; color:var(--label); font-weight:600; }
.lbl ha-icon { --mdc-icon-size:15px; }
.lbln { letter-spacing:0; text-transform:none; color:var(--muted); font-weight:500; font-size:12px; }

.body { flex:1; min-height:0; display:grid; grid-template-columns:1fr 2fr; gap:12px; }
.col { min-height:0; display:flex; flex-direction:column; gap:12px; overflow-y:auto; scrollbar-width:none; }
.col::-webkit-scrollbar { display:none; }
.col .card { flex:none; }
.col.big .card { flex:1; display:flex; flex-direction:column; }
.pts { display:grid; grid-template-columns:1fr; gap:6px; }
.big .pts { grid-template-columns:1fr 1fr; overflow-y:auto; scrollbar-width:none; }
.pt { display:flex; align-items:center; gap:10px; background:var(--chip); border-radius:16px; padding:6px 7px; min-width:0; position:relative; }
.pt.due { background:color-mix(in srgb, var(--on) 30%, var(--chip)); }
.pt.over { background:color-mix(in srgb, var(--bad) 16%, var(--chip)); }
.pt .open { display:flex; align-items:center; gap:10px; flex:1; min-width:0; }
.th { width:42px; height:42px; border-radius:12px; background:var(--card) center/cover no-repeat; display:flex; align-items:center; justify-content:center; color:var(--ok); flex:none; }
.th ha-icon { --mdc-icon-size:22px; }
.th.img ha-icon { display:none; }
.nm { min-width:0; display:flex; flex-direction:column; gap:1px; }
.nm b { font-weight:600; font-size:13.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.nm b em { font-style:normal; font-weight:500; font-size:11.5px; color:var(--muted); margin-left:4px; }
.sheet .title h1 { overflow:hidden; text-overflow:ellipsis; }
.rename { width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:var(--label); flex:none; }
.rename ha-icon { --mdc-icon-size:17px; }
.ed { position:absolute; inset:0; z-index:8; background:rgba(0,0,0,.35); display:flex; align-items:flex-start; justify-content:center; padding:12vh 16px 16px; animation:afade .15s ease-out; }
.edbox { width:100%; max-width:420px; background:var(--card); border:1px solid var(--line); border-radius:18px; padding:16px; display:flex; flex-direction:column; gap:10px; box-shadow:0 12px 40px rgba(0,0,0,.25); }
.edbox h2 { margin:0; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:22px; }
.edbox p { margin:0; color:var(--muted); font-size:12px; line-height:1.4; }
.edbox input { font:inherit; font-size:16px; color:var(--ink); background:var(--chip); border:1px solid var(--line); border-radius:12px; padding:11px 12px; outline:none; width:100%; user-select:text; -webkit-user-select:text; }
.edbox input:focus { border-color:var(--label); }
.edbtns { display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap; }
.edbtns button { padding:10px 14px; border-radius:12px; background:var(--chip); font-weight:600; }
.edbtns .primary { background:var(--on); color:var(--onink); }
.edbtns .left { margin-right:auto; color:var(--muted); }
.nm small { color:var(--muted); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.pt.due .nm small:first-of-type { color:var(--warn); font-weight:600; }
.pt.over .nm small:first-of-type { color:var(--bad); font-weight:600; }
.quick { width:38px; height:38px; border-radius:50%; background:var(--card); display:flex; align-items:center; justify-content:center; flex:none; color:var(--label); }
.pt.due .quick, .pt.over .quick { background:var(--on); color:var(--onink); }
.quick.doneq { color:var(--ok); }

.sheet { position:absolute; inset:0; z-index:6; background:var(--bg); padding:14px 16px 16px; display:flex; flex-direction:column; gap:12px; animation:afade .2s ease-out; }
@keyframes afade { from { opacity:0; } }
.sbody { flex:1; min-height:0; display:grid; grid-template-columns:minmax(300px, 33%) 1fr; gap:12px; }
.scol { min-height:0; display:flex; flex-direction:column; gap:12px; overflow-y:auto; scrollbar-width:none; }
.scol::-webkit-scrollbar { display:none; }
.scol .card { flex:none; }
.photo { width:100%; aspect-ratio:1; border-radius:14px; background:var(--chip) center/cover no-repeat; display:flex; flex-direction:column; gap:8px;
  align-items:center; justify-content:center; color:var(--muted); text-align:center; padding:20px; }
.photo ha-icon { --mdc-icon-size:48px; }
.photo.img > * { display:none; }
.health { margin-top:12px; display:flex; flex-direction:column; gap:6px; }
.health .hl { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.health .hl b { font-family:Fraunces, Georgia, serif; font-weight:400; font-size:20px; }
.health p { margin:0; line-height:1.45; color:var(--ink); }
.status { font-family:Fraunces, Georgia, serif; font-weight:400; font-size:26px; line-height:1.15; letter-spacing:-.3px; }
.status.due { color:var(--warn); } .status.over { color:var(--bad); }
.status2 { color:var(--muted); font-size:13px; margin-top:4px; }
.meta { color:var(--muted); font-size:12px; margin-top:8px; line-height:1.5; }
.acts { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:8px; margin-top:14px; }
.act { display:flex; align-items:center; gap:8px; padding:12px 14px; border-radius:14px; background:var(--chip); font-weight:600; font-size:13px; }
.act ha-icon { --mdc-icon-size:20px; color:var(--label); }
.act.primary { background:var(--on); color:var(--onink); }
.act.primary ha-icon { color:var(--onink); }
.act.busy { animation:blink 1s infinite; }
@keyframes blink { 50% { opacity:.5 } }
.note { color:var(--muted); font-size:11.5px; margin-top:10px; line-height:1.4; }
.md h3 { margin:14px 0 6px; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:19px; }
.md h3:first-child { margin-top:0; }
.md p { margin:0 0 8px; line-height:1.5; }
.md ul { margin:0 0 8px; padding-left:18px; line-height:1.5; }
.md li { margin:2px 0; }
.md b { font-weight:600; }
.cam { width:38px; height:38px; border-radius:50%; background:var(--card); display:flex; align-items:center; justify-content:center; flex:none; color:var(--label); }
.cam ha-icon { --mdc-icon-size:19px; }
.busyring { animation:spin 1s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }
.th { position:relative; }
.th .spin { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; border-radius:inherit; background:rgba(0,0,0,.35); color:#fff; }
.th .spin ha-icon { display:inline-flex !important; }
.photo { position:relative; }
.photo .pcam { position:absolute; right:10px; bottom:10px; display:flex !important; align-items:center; gap:6px; padding:9px 14px; border-radius:999px;
  background:var(--on); color:var(--onink); font-weight:600; font-size:13px; box-shadow:0 4px 14px rgba(0,0,0,.18); }
.photo .pcam ha-icon { --mdc-icon-size:18px; display:inline-flex !important; }
.photo .pbusy { position:absolute; inset:0; display:flex !important; flex-direction:column; gap:8px; align-items:center; justify-content:center; border-radius:inherit;
  background:rgba(0,0,0,.45); color:#fff; font-weight:600; }
.photo .pbusy ha-icon { display:inline-flex !important; }
.toast { position:absolute; left:50%; bottom:22px; transform:translate(-50%, 20px); background:var(--ink); color:var(--bg);
  padding:10px 18px; border-radius:999px; font-size:13px; font-weight:600; opacity:0; transition:.25s; pointer-events:none; z-index:9; }
.toast.show { opacity:1; transform:translate(-50%, 0); }
@media (max-aspect-ratio: 1/1) {
  .body { grid-template-columns:1fr; overflow-y:auto; }
  .col { overflow:visible; }
  .sbody { grid-template-columns:1fr; overflow-y:auto; }
  .scol { overflow:visible; }
  .photo { max-width:360px; margin:0 auto; }
  .pill.rain { display:none; }
}
/* Phones: one column, compact header, bigger tap targets, page scrolls inside the card. */
@media (max-width: 700px) {
  .wrap { height:calc(100dvh - var(--header-height, 56px)); min-height:0; padding:10px 12px calc(12px + env(safe-area-inset-bottom)); gap:10px; font-size:14px; }
  .top { flex-wrap:wrap; gap:8px; min-height:0; }
  .title { flex:1 1 100%; }
  .title h1 { font-size:24px; }
  .title span { white-space:normal; }
  .right { flex:1 1 100%; flex-wrap:wrap; gap:6px; }
  .right .pill { max-width:100%; }
  .clock { display:none; }
  .body { display:flex; flex-direction:column; gap:10px; overflow-y:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .body::-webkit-scrollbar { display:none; }
  .col { display:contents; }
  .col .card, .col.big .card { flex:none; overflow:visible; }
  .big .pts { grid-template-columns:1fr; overflow:visible; }
  .card { padding:10px 12px; border-radius:16px; }
  .pt { padding:6px; gap:8px; }
  .th { width:46px; height:46px; }
  .nm b { font-size:14.5px; }
  .nm small { font-size:12px; }
  .quick, .cam { width:42px; height:42px; }
  .sheet { padding:10px 12px calc(12px + env(safe-area-inset-bottom)); gap:10px; }
  .sheet .top { flex-wrap:nowrap; }
  .sheet .right { display:none; }
  .sbody { display:flex; flex-direction:column; gap:10px; overflow-y:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .sbody::-webkit-scrollbar { display:none; }
  .scol { display:contents; }
  .photo { max-width:none; aspect-ratio:4/3; }
  .status { font-size:22px; }
  .acts { grid-template-columns:1fr 1fr; }
  .act { padding:14px 12px; font-size:14px; }
  .toast { bottom:calc(18px + env(safe-area-inset-bottom)); max-width:calc(100% - 32px); white-space:normal; text-align:center; }
}
`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const okId = (s) => s && !['', 'unknown', 'unavailable'].includes(s);
const hhmm = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const COND = { partlycloudy: 'partly cloudy', 'clear-night': 'clear', lightningrainy: 'thundery showers', snowyrainy: 'sleet' };

function daysAgo(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((t - d) / 86400000);
}
const agoText = (n) => (n == null ? 'not logged' : n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);

// care sensor text → urgency
function urgency(s) {
  if (/overdue|water now|mow now/i.test(s)) return 'over';
  if (/today|feed due|due/i.test(s)) return 'due';
  return '';
}
const stripEmoji = (s) => String(s || '').replace(/^💧\s*(in |tomorrow)/i, (m, w) => `Water ${w.toLowerCase()}`).replace(/^[^\p{L}\p{N}]+/u, '');

// The small markdown subset the plant guides use.
function md(src) {
  const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
  let out = '', para = [], list = [];
  const flush = () => {
    if (para.length) out += `<p>${para.map(inline).join('<br>')}</p>`;
    if (list.length) out += `<ul>${list.map((l) => `<li>${inline(l)}</li>`).join('')}</ul>`;
    para = []; list = [];
  };
  for (const raw of String(src).split('\n')) {
    const l = raw.trimEnd();
    if (/^#{1,6}\s/.test(l)) { flush(); out += `<h3>${inline(l.replace(/^#+\s*/, ''))}</h3>`; }
    else if (/^\s*[-*]\s+/.test(l)) { if (para.length) { const p = para; para = []; out += `<p>${p.map(inline).join('<br>')}</p>`; } list.push(l.replace(/^\s*[-*]\s+/, '')); }
    else if (!l.trim()) flush();
    else { if (list.length) flush(); para.push(l.trim()); }
  }
  flush();
  return out;
}

class PlantsPanelCard extends HTMLElement {
  setConfig(config) {
    if (!config || !Array.isArray(config.rooms)) throw new Error('rooms is required');
    this._c = { home_view: 'home', sun: 'sun.sun', weather: 'weather.forecast_home', ...config };
    this._plants = [];
    this._c.rooms.forEach((r) => (r.plants || []).forEach((p) => this._plants.push({ ...p, room: r.name })));
    this._parts = {};
    if (this._root) this._build();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._root) { this._root = this.attachShadow({ mode: 'open' }); this._build(); }
    this._render();
  }

  getCardSize() { return 12; }

  connectedCallback() {
    this._tick = setInterval(() => this._render(), 30000);
    this._onHash = () => this._fromHash();
    window.addEventListener('hashchange', this._onHash);
    window.addEventListener('location-changed', this._onHash);
    setTimeout(this._onHash, 0);
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    window.removeEventListener('hashchange', this._onHash);
    window.removeEventListener('location-changed', this._onHash);
  }

  _build() {
    this._root.innerHTML = `<style>${CSS}</style>
      <div class="wrap">
        <header class="top" data-part="top"></header>
        <main class="body" data-part="body"></main>
        <section class="sheet" data-part="sheet" hidden></section>
        <div class="toast"></div>
        <input type="file" accept="image/*" capture="environment" hidden>
        <div class="ed" hidden><div class="edbox">
          <h2>Nickname</h2>
          <p class="edreal"></p>
          <input type="text" maxlength="40" enterkeyhint="done" autocomplete="off" placeholder="e.g. Monty">
          <div class="edbtns">
            <button class="left" data-act="ed-clear">Use real name</button>
            <button data-act="ed-cancel">Cancel</button>
            <button class="primary" data-act="ed-save">Save</button>
          </div>
        </div></div>
      </div>`;
    this._wrap = this._root.querySelector('.wrap');
    this._sheet = this._root.querySelector('.sheet');
    this._parts = {};
    this._busy = this._busy || {};
    this._file = this._root.querySelector('input[type=file]');
    this._file.addEventListener('change', () => this._photoPicked());
    this._ed = this._root.querySelector('.ed');
    this._edIn = this._ed.querySelector('input');
    this._edIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') this._saveNick(this._edIn.value); else if (e.key === 'Escape') this._closeEd(); });
    this._ed.addEventListener('click', (e) => { if (e.target === this._ed) this._closeEd(); });
    this._root.addEventListener('click', (e) => this._click(e));
    // hold a care button → open its date helper
    this._root.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-hold]');
      if (!b) return;
      clearTimeout(this._holdT);
      this._held = false;
      this._holdT = setTimeout(() => { this._held = true; this._moreInfo(b.dataset.hold); }, 550);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => this._root.addEventListener(ev, () => clearTimeout(this._holdT)));
    let sw = null;
    this._wrap.addEventListener('touchstart', (e) => { sw = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; }, { passive: true });
    this._wrap.addEventListener('touchend', (e) => {
      if (!sw) return;
      const dx = e.changedTouches[0].clientX - sw.x, dy = e.changedTouches[0].clientY - sw.y;
      if (dx > 90 && Math.abs(dx) > 2 * Math.abs(dy) && Date.now() - sw.t < 900) (this._open ? this._close() : this._home());
      sw = null;
    }, { passive: true });
    if (!document.getElementById('home-panel-fonts')) {
      const l = document.createElement('link');
      l.id = 'home-panel-fonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500&family=Inter:wght@400;500;600&display=swap';
      document.head.appendChild(l);
    }
    const s0 = window.__hpSlide;
    if (s0 && Date.now() - s0.t < 1500) { window.__hpSlide = null; this._wrap.classList.add(`in-${s0.from}`); }
  }

  _set(part, html) {
    if (this._parts[part] === html) return;
    this._parts[part] = html;
    const el = this._root.querySelector(`[data-part="${part}"]`);
    if (el) el.innerHTML = html;
  }

  _st(id) { return id && this._hass.states[id]; }
  _sv(id) { const s = this._st(id); return s ? s.state : ''; }

  // Nickname helper for a plant, and the name to show (nickname if set, else the real name).
  _nickId(p) { return p.nickname || `input_text.${this._plantId(p)}_nickname`; }
  _nick(p) { const n = this._sv(this._nickId(p)).trim(); return okId(n) ? n : ''; }
  _label(p) { return this._nick(p) || p.name; }

  _render() {
    if (!this._hass || !this._root) return;
    let t = null;
    try { t = localStorage.getItem('home-panel-theme'); } catch (e) { /* storage blocked */ }
    this._wrap.classList.toggle('dark', t ? t === 'dark' : this._sv(this._c.sun) === 'below_horizon');
    this._set('top', this._top());
    this._set('body', this._body());
    if (this._open) this._set('sheet', this._sheetHtml(this._open));
  }

  _top() {
    const c = this._c, w = this._st(c.weather);
    const month = new Date().getMonth() + 1;
    const season = month >= 3 && month <= 9 ? 'Growing season' : 'Resting season';
    const wx = w ? `Outside ${Math.round(w.attributes.temperature)}° · ${COND[w.state] || String(w.state).replace(/-/g, ' ')} · ${w.attributes.humidity}% humidity · ` : '';
    const need = this._sv(c.needing);
    const status = need && need !== 'none'
      ? `<span class="pill warn"><ha-icon icon="mdi:watering-can"></ha-icon><span>Needs care: ${esc(this._nickList(need))}</span></span>`
      : `<span class="pill ok"><ha-icon icon="mdi:check-circle-outline"></ha-icon><span>All done · ${esc(this._sv(c.done) || 'nothing needs doing')}</span></span>`;
    let rain = '';
    if (c.rain) {
      const n = daysAgo(this._sv(c.rain.last));
      const next = parseFloat(this._sv(c.rain.next));
      rain = `<span class="pill rain"><ha-icon icon="mdi:weather-rainy"></ha-icon><span>${n == null ? 'No good rain logged' : `Last good rain ${agoText(n)}`}${isNaN(next) ? '' : ` · ${next.toFixed(1)} mm due`}</span></span>`;
    }
    return `<div class="title">
        <button class="iconbtn" data-act="home" title="Home"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
        <div><h1>Plants</h1><span>${esc(wx)}${season}</span></div>
      </div>
      <div class="right">${status}${rain}<div class="clock"><b>${hhmm()}</b><span>Swipe right for home</span></div></div>`;
  }

  _body() {
    const rooms = this._c.rooms;
    const small = rooms.filter((r) => (r.plants || []).length <= 6);
    const big = rooms.filter((r) => (r.plants || []).length > 6);
    const roomCard = (r) => {
      const ps = r.plants || [];
      const need = ps.filter((p) => urgency(this._sv(p.care))).length;
      return `<section class="card" style="order:${rooms.indexOf(r)}"><div class="hd"><span class="lbl"><ha-icon icon="${esc(r.icon || 'mdi:sprout')}"></ha-icon>${esc(r.name)}
          <span class="lbln">· ${need ? `${need} need${need > 1 ? '' : 's'} care` : `${ps.length} plant${ps.length > 1 ? 's' : ''}`}</span></span></div>
        <div class="pts">${ps.map((p) => this._tile(p)).join('')}</div></section>`;
    };
    if (!big.length) return `<div class="col">${small.map(roomCard).join('')}</div>`;
    return `<div class="col">${small.map(roomCard).join('')}</div><div class="col big">${big.map(roomCard).join('')}</div>`;
  }

  _photo(p, size) {
    const id = this._sv(p.photo);
    return okId(id) ? `/api/image/serve/${encodeURIComponent(id)}/${size}x${size}` : '';
  }

  _tile(p) {
    const care = this._sv(p.care);
    const [a, ...rest] = care.split(' · ');
    const b = rest.join(' · ');
    const u = urgency(care);
    const img = this._photo(p, 256);
    const q = (p.buttons || [])[0];
    const qDays = q ? daysAgo(this._sv(this._helperOf(q))) : null;
    return `<div class="pt ${u}">
      <button class="open" data-act="open" data-hash="${esc(p.hash)}">
        <span class="th ${img ? 'img' : ''}" style="${img ? `background-image:url('${img}')` : ''}"><ha-icon icon="${esc(p.icon || 'mdi:sprout')}"></ha-icon>${this._busy[p.hash] ? '<span class="spin"><ha-icon class="busyring" icon="mdi:loading"></ha-icon></span>' : ''}</span>
        <span class="nm"><b>${esc(this._label(p))}${this._nick(p) ? `<em>${esc(p.name)}</em>` : ''}</b><small>${esc(stripEmoji(a) || 'No status')}</small>${b ? `<small>${esc(b)}</small>` : ''}</span>
      </button>
      <button class="cam" data-act="cam" data-hash="${esc(p.hash)}" title="Take a photo"><ha-icon icon="mdi:camera"></ha-icon></button>
      ${q ? `<button class="quick ${qDays === 0 ? 'doneq' : ''}" data-act="run" data-hash="${esc(p.hash)}" data-i="0" data-hold="${esc(q.entity || '')}" title="${esc(q.name)}">
        <ha-icon icon="${qDays === 0 ? 'mdi:check' : esc(q.icon || 'mdi:water')}"></ha-icon></button>` : ''}
    </div>`;
  }

  _helperOf(btn) {
    const h = btn?.tap_action?.data?.helper;
    const list = Array.isArray(h) ? h : h ? [h] : [];
    return list.length === 1 ? list[0] : null;
  }

  _sheetHtml(p) {
    const care = this._sv(p.care);
    const [a, ...rest] = care.split(' · ');
    const b = rest.join(' · ');
    const u = urgency(care);
    const img = this._photo(p, 512);
    const hp = this._sv(p.health).split('|');
    const health = hp.length >= 4
      ? `<div class="health"><div class="hl"><span>${esc(hp[0])}</span><b>${esc(hp[1])}</b><span class="lbln">from your ${esc(new Date(hp[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))} photo</span></div><p>${esc(hp.slice(3).join('|'))}</p></div>`
      : '<div class="health"><p class="lbln">No photo check-up yet.</p></div>';
    const dates = (p.buttons || []).map((btn) => [btn.name, this._helperOf(btn)])
      .filter(([n, h]) => h && /_last_/.test(h))
      .map(([n, h], i) => `${i ? n.toLowerCase() : n} ${agoText(daysAgo(this._sv(h)))}`).join(' · ');
    return `<header class="top">
        <div class="title">
          <button class="iconbtn" data-act="close" title="Back"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
          <div><h1>${esc(this._label(p))}</h1><span>${this._nick(p) ? `${esc(p.name)} · ` : ''}${p.latin ? `<i>${esc(p.latin)}</i> · ` : ''}${esc(p.room)}</span></div>
          <button class="rename" data-act="rename" data-hash="${esc(p.hash)}" title="Change nickname"><ha-icon icon="mdi:pencil-outline"></ha-icon></button>
        </div>
        <div class="right"><div class="clock"><b>${hhmm()}</b><span>Swipe right to go back</span></div></div>
      </header>
      <div class="sbody">
        <div class="scol">
          <section class="card">
            <div class="photo ${img ? 'img' : ''}" style="${img ? `background-image:url('${img}')` : ''}">
              <ha-icon icon="mdi:camera-outline"></ha-icon><span>No photo yet. Tap the camera to add one.</span>
              ${this._busy[p.hash] ? `<span class="pbusy"><ha-icon class="busyring" icon="mdi:loading"></ha-icon>${esc(this._busy[p.hash])}</span>`
                : '<button class="pcam" data-act="cam" data-hash="' + esc(p.hash) + '"><ha-icon icon="mdi:camera"></ha-icon>Take photo</button>'}</div>
            ${health}
          </section>
        </div>
        <div class="scol">
          <section class="card">
            <div class="hd"><span class="lbl"><ha-icon icon="${esc(p.icon || 'mdi:sprout')}"></ha-icon>Care</span></div>
            <div class="status ${u}">${esc(stripEmoji(a) || 'No status')}</div>
            ${b ? `<div class="status2">${esc(b)}</div>` : ''}
            <div class="meta">${p.interval ? `${esc(p.interval)}<br>` : ''}${esc(dates)}</div>
            <div class="acts">${(p.buttons || []).map((btn, i) => `<button class="act ${i === 0 ? 'primary' : ''}" data-act="run" data-hash="${esc(p.hash)}" data-i="${i}"
                ${btn.entity && btn.tap_action?.action !== 'more-info' ? `data-hold="${esc(btn.entity)}"` : ''}><ha-icon icon="${esc(btn.icon || 'mdi:check')}"></ha-icon>${esc(btn.name)}</button>`).join('')}</div>
            <div class="note">Hold a care button to change its date by hand. <b>New photo</b> opens the camera; Google AI then compares it with the last photo and writes the check-up.</div>
          </section>
          ${(p.info || []).map((m) => `<section class="card md">${md(m)}</section>`).join('')}
        </div>
      </div>`;
  }

  _fromHash() {
    const h = location.hash;
    const p = h && this._plants.find((x) => x.hash === h);
    if (p && this._open !== p) this._show(p, false);
    else if (!p && this._open && this._viaHash) this._close(false);
  }

  _show(p, push = true) {
    this._open = p;
    this._viaHash = true;
    if (push && location.hash !== p.hash) history.pushState(null, '', `${location.pathname}${location.search}${p.hash}`);
    this._parts.sheet = null;
    this._sheet.hidden = false;
    this._render();
    this._sheet.querySelector('.scol:last-child')?.scrollTo(0, 0);
    this._idle();
  }

  _close(back = true) {
    this._open = null;
    this._sheet.hidden = true;
    clearTimeout(this._autoT);
    if (back && location.hash) history.replaceState(null, '', `${location.pathname}${location.search}`);
  }

  // close the sheet after 2 minutes without a tap, like the old pop-ups
  _idle() {
    clearTimeout(this._autoT);
    this._autoT = setTimeout(() => this._open && this._close(), 120000);
  }

  _home() {
    const dash = location.pathname.split('/').filter(Boolean)[0] || 'lovelace';
    window.__hpSlide = { from: 'left', t: Date.now() };
    history.pushState(null, '', `/${dash}/${this._c.home_view}`);
    window.dispatchEvent(new CustomEvent('location-changed'));
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }));
  }

  async _click(e) {
    if (this._open) this._idle();
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (this._held) { this._held = false; return; } // the hold already opened the helper
    const act = el.dataset.act;
    if (act === 'home') return this._home();
    if (act === 'close') return this._close();
    if (act === 'ed-cancel') return this._closeEd();
    if (act === 'ed-clear') return this._saveNick('');
    if (act === 'ed-save') return this._saveNick(this._edIn.value);
    const p = this._plants.find((x) => x.hash === el.dataset.hash);
    if (!p) return;
    if (act === 'open') return this._show(p);
    if (act === 'cam') return this._camera(p);
    if (act === 'rename') return this._openEd(p);
    if (act === 'run') {
      const btn = (p.buttons || [])[+el.dataset.i];
      const ta = btn && btn.tap_action;
      if (!ta) return;
      if (ta.action === 'more-info' && (ta.entity || btn.entity) === PHOTO_SCRIPT) return this._camera(p);
      if (ta.action === 'more-info') return this._moreInfo(ta.entity || btn.entity);
      if (ta.action === 'navigate') { history.pushState(null, '', ta.navigation_path); window.dispatchEvent(new CustomEvent('location-changed')); return; }
      const svc = ta.perform_action || ta.service;
      if (!svc) return;
      const [d, s] = svc.split('.');
      el.classList.add('busy');
      try {
        await this._hass.callService(d, s, ta.data || ta.service_data || {}, ta.target);
        this._toast(`${this._label(p)}: ${btn.name.toLowerCase()} ✓`);
      } catch (err) {
        this._toast(err.message || String(err));
      }
      el.classList.remove('busy');
    }
  }

  // 'Big Monstera, Ivy' (care sensor names) → the same list with nicknames swapped in
  _nickList(need) {
    const map = {};
    this._plants.forEach((p) => {
      const fn = this._st(p.care)?.attributes?.friendly_name;
      if (fn) map[String(fn).replace(/ care$/i, '')] = this._label(p);
      map[p.name] = this._label(p);
    });
    return String(need).split(', ').map((n) => map[n] || n).join(', ');
  }

  _openEd(p) {
    if (!this._st(this._nickId(p))) return this._toast(`${this._nickId(p)} doesn't exist yet`);
    this._edFor = p;
    this._ed.querySelector('.edreal').textContent = `${p.name}${p.latin ? ` · ${p.latin}` : ''} · ${p.room}. Leave blank to use the real name.`;
    this._edIn.value = this._nick(p);
    this._ed.hidden = false;
    clearTimeout(this._autoT);
    setTimeout(() => { this._edIn.focus(); this._edIn.select(); }, 50);
  }

  _closeEd() {
    this._ed.hidden = true;
    this._edFor = null;
    this._edIn.blur();
    if (this._open) this._idle();
  }

  async _saveNick(value) {
    const p = this._edFor;
    if (!p) return;
    const v = String(value || '').trim().slice(0, 40);
    try {
      await this._hass.callService('input_text', 'set_value', { entity_id: this._nickId(p), value: v });
      this._toast(v ? `${p.name} is now “${v}” ✓` : `${p.name}: nickname cleared ✓`);
      this._closeEd();
    } catch (err) {
      this._toast(err.message || String(err));
    }
  }

  _plantId(p) {
    return p.id || String(p.photo || '').replace(/^input_text\./, '').replace(/_photo$/, '');
  }

  _camera(p) {
    if (this._busy[p.hash]) return this._toast(`${p.name}: still working on the last photo`);
    this._camFor = p;
    this._file.value = '';
    this._file.click();
  }

  // Scale big phone photos down (and apply EXIF rotation) so uploads are quick and small.
  async _shrink(file) {
    try {
      let src, w, h;
      if (window.createImageBitmap) {
        src = await createImageBitmap(file, { imageOrientation: 'from-image' });
        w = src.width; h = src.height;
      } else {
        src = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = URL.createObjectURL(file); });
        w = src.naturalWidth; h = src.naturalHeight;
      }
      const k = Math.min(1, MAX_SIDE / Math.max(w, h));
      if (k === 1 && file.type === 'image/jpeg' && file.size < 2.5e6) return file;
      const c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
      return blob ? new File([blob], 'plant.jpg', { type: 'image/jpeg' }) : file;
    } catch (e) {
      return file;
    }
  }

  async _upload(file) {
    const fd = new FormData();
    fd.append('file', file);
    const init = { method: 'POST', body: fd };
    const res = this._hass.fetchWithAuth
      ? await this._hass.fetchWithAuth('/api/image/upload', init)
      : await fetch('/api/image/upload', { ...init, headers: { Authorization: `Bearer ${this._hass.auth.data.access_token}` } });
    if (!res.ok) throw new Error(res.status === 413 ? 'Photo is too big' : `Upload failed (${res.status})`);
    const j = await res.json();
    if (!j || !j.id) throw new Error('Upload failed');
    return j;
  }

  async _photoPicked() {
    const p = this._camFor, raw = this._file.files && this._file.files[0];
    this._camFor = null;
    if (!p || !raw) return;
    const step = (txt) => { this._busy[p.hash] = txt; this._parts.sheet = null; this._render(); };
    try {
      step('Uploading…');
      const file = await this._shrink(raw);
      const img = await this._upload(file);
      step('Checking with AI…');
      this._toast(`${p.name}: photo saved, checking it…`);
      const [d, s] = PHOTO_SCRIPT.split('.');
      await this._hass.callService(d, s, {
        plant: this._plantId(p),
        photo: { media_content_id: `media-source://image_upload/${img.id}`, media_content_type: img.content_type || file.type || 'image/jpeg' },
      });
      this._toast(`${p.name}: check-up ready ✓`);
    } catch (err) {
      this._toast(`${p.name}: ${err.message || err}`);
    }
    delete this._busy[p.hash];
    this._parts.sheet = null;
    this._parts.body = null;
    this._render();
  }

  _toast(msg) {
    const t = this._root.querySelector('.toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), 2600);
  }
}

if (!customElements.get('plants-panel-card')) {
  customElements.define('plants-panel-card', PlantsPanelCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'plants-panel-card', name: 'Plants panel', description: 'Plant care by room, with photo check-ups and care guides.' });
  console.info(`%c PLANTS-PANEL-CARD %c ${VERSION} `, 'background:#4f8a4b;color:#fff;font-weight:700', 'background:#222;color:#fff');
}
