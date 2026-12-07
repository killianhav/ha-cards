/*
 * Subscriptions panel card – the Kitchen Tablet's Subscriptions tab, in the same paper / night style as
 * the home panel cards (Home, Plants, Transport, Climate, Lights, Music).
 *
 *   type: custom:subscriptions-panel-card
 *   home_view: home                     # back button / swipe right goes here
 *   sun: sun.sun                        # dark palette after sunset (or the Home tab's day/night override)
 *   checked: '2026-11-20'               # when the offers below were last read from the provider sites
 *   categories:
 *     - id: broadband                   # sheet opens on #sub-broadband (the reminder notifications link here)
 *       name: Broadband & TV
 *       icon: mdi:router-wireless
 *       baseline: [input_number.virgin_media_cost, input_number.netflix_cost]   # € a month the offers replace
 *       baseline_label: Virgin + Netflix
 *       # or, for energy: baseline_annual: 2869 and offers with `annual` instead of `monthly`
 *       current:
 *         - name: Virgin Media
 *           plan: 1Gb broadband + Loaded TV
 *           icon: mdi:router-wireless
 *           cost: input_number.virgin_media_cost          # € a month (tap to edit)
 *           end: input_datetime.virgin_media_contract_end # contract end (tap to set; 2000-01-01 = not set)
 *           rolling: false                                # true = no contract, no end date
 *           offer: input_text.virgin_media_best_offer     # one-line best offer, also used in notifications
 *           notes: ["…"]
 *       offers:
 *         - provider: Sky
 *           plan: Ultimate TV & 500Mb
 *           monthly: 50                 # comparable € a month (what you'd pay to replace the baseline)
 *           price: '€50/mo for 12 months, then standard price'
 *           tags: [Netflix included, Black Friday]
 *           notes: '…'
 *           url: https://www.sky.com/ie/deals
 *           vs: [input_number.sinead_mobile_cost]   # optional: compare against these instead of baseline
 *           excluded: '4G only'         # optional: shown greyed out with the reason
 *       advice: "### What to do\n…"     # simple markdown: ###, -, **bold**, *italic*
 *
 * Phones (narrow screens) get a single-column layout with a compact top bar.
 */
const VERSION = '1.2.0';
const UNSET_YEAR = 2000; // input_datetime set to 2000-01-01 means "no end date yet"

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
a { color:inherit; }
ha-icon { --mdc-icon-size:18px; display:inline-flex; }
.top { display:flex; align-items:center; justify-content:space-between; gap:16px; min-height:52px; }
.title { display:flex; align-items:center; gap:12px; min-width:0; }
.title h1 { margin:0; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:28px; letter-spacing:-.5px; line-height:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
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
.card { background:var(--card); border:1px solid var(--line); border-radius:18px; padding:12px 14px; min-height:0;
  box-shadow:0 1px 0 rgba(255,255,255,.4) inset, 0 6px 20px rgba(60,40,10,.05); transition:background .6s; }
.hd { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; gap:8px; }
.lbl { display:flex; align-items:center; gap:7px; font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; color:var(--label); font-weight:600; }
.lbl ha-icon { --mdc-icon-size:15px; }
.lbln { letter-spacing:0; text-transform:none; color:var(--muted); font-weight:500; font-size:12px; }

.body { flex:1; min-height:0; display:grid; grid-template-columns:repeat(auto-fit, minmax(min(330px, 100%), 1fr)); grid-auto-rows:min-content; gap:12px; overflow-y:auto; scrollbar-width:none; align-content:start; }
.body::-webkit-scrollbar { display:none; }
.cat { display:flex; flex-direction:column; gap:8px; text-align:left; width:100%; min-width:0; overflow:hidden; }
.cur { display:flex; align-items:center; gap:10px; background:var(--chip); border-radius:16px; padding:8px 10px; min-width:0; }
.cur.due { background:color-mix(in srgb, var(--on) 30%, var(--chip)); }
.cur.over { background:color-mix(in srgb, var(--bad) 16%, var(--chip)); }
.th { width:40px; height:40px; border-radius:12px; background:var(--card); display:flex; align-items:center; justify-content:center; color:var(--label); flex:none; }
.th ha-icon { --mdc-icon-size:21px; }
.nm { min-width:0; flex:1; display:flex; flex-direction:column; gap:1px; }
.nm b { font-weight:600; font-size:13.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.nm small { color:var(--muted); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.cur.due .nm small.when { color:var(--warn); font-weight:600; }
.cur.over .nm small.when { color:var(--bad); font-weight:600; }
.amt { text-align:right; flex:none; }
.amt b { display:block; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:20px; line-height:1; }
.amt small { color:var(--muted); font-size:10.5px; }
.best { display:flex; align-items:flex-start; gap:8px; padding:8px 10px; border-radius:14px; border:1px dashed var(--line); line-height:1.4; }
.best ha-icon { color:var(--ok); --mdc-icon-size:17px; margin-top:1px; flex:none; }
.best.none ha-icon { color:var(--muted); }
.best span { flex:1; min-width:0; }
.save { display:inline-flex; align-items:center; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:700; background:color-mix(in srgb, var(--ok) 16%, transparent); color:var(--ok); white-space:nowrap; }
.save.neg { background:color-mix(in srgb, var(--muted) 16%, transparent); color:var(--muted); }
.more { display:flex; align-items:center; justify-content:space-between; color:var(--label); font-weight:600; font-size:12px; padding:2px 2px 0; }

.sheet { position:absolute; inset:0; z-index:6; background:var(--bg); padding:14px 16px 16px; display:flex; flex-direction:column; gap:12px; animation:afade .2s ease-out; }
@keyframes afade { from { opacity:0; } }
.sbody { flex:1; min-height:0; display:grid; grid-template-columns:minmax(320px, 38%) 1fr; gap:12px; }
.scol { min-height:0; display:flex; flex-direction:column; gap:12px; overflow-y:auto; scrollbar-width:none; }
.scol::-webkit-scrollbar { display:none; }
.scol .card { flex:none; }
.big { font-family:Fraunces, Georgia, serif; font-weight:400; font-size:26px; line-height:1.15; letter-spacing:-.3px; }
.big.due { color:var(--warn); } .big.over { color:var(--bad); }
.meta { color:var(--muted); font-size:12px; margin-top:6px; line-height:1.5; }
.acts { display:grid; grid-template-columns:repeat(auto-fill, minmax(140px, 1fr)); gap:8px; margin-top:12px; }
.act { display:flex; align-items:center; gap:8px; padding:11px 13px; border-radius:14px; background:var(--chip); font-weight:600; font-size:13px; }
.act ha-icon { --mdc-icon-size:19px; color:var(--label); }
.act.primary { background:var(--on); color:var(--onink); }
.act.primary ha-icon { color:var(--onink); }
.notes { margin:10px 0 0; padding-left:18px; line-height:1.5; }
.notes li { margin:2px 0; }
.ctr + .ctr { margin-top:14px; padding-top:14px; border-top:1px solid var(--line); }
.offers { display:flex; flex-direction:column; gap:8px; }
.of { display:grid; grid-template-columns:1fr auto; gap:4px 12px; background:var(--chip); border-radius:16px; padding:10px 12px; }
.of.top { background:color-mix(in srgb, var(--ok) 13%, var(--chip)); }
.of.x { opacity:.55; }
.of .pv { font-size:10.5px; letter-spacing:.12em; text-transform:uppercase; color:var(--label); font-weight:600; }
.of .pl { font-weight:600; font-size:14px; }
.of .pr { color:var(--ink); }
.of .nt { color:var(--muted); font-size:12px; line-height:1.4; grid-column:1 / -1; }
.of .rt { text-align:right; display:flex; flex-direction:column; align-items:flex-end; gap:4px; grid-row:1 / span 3; grid-column:2; }
.of .rt b { font-family:Fraunces, Georgia, serif; font-weight:400; font-size:22px; line-height:1; }
.tags { display:flex; flex-wrap:wrap; gap:4px; grid-column:1 / -1; }
.tag { font-size:10.5px; font-weight:600; padding:2px 8px; border-radius:999px; background:var(--card); color:var(--muted); }
.link { display:inline-flex; align-items:center; gap:4px; font-size:12px; font-weight:600; color:var(--label); text-decoration:none; grid-column:1 / -1; }
.link ha-icon { --mdc-icon-size:14px; }
.note { color:var(--muted); font-size:11.5px; margin-top:10px; line-height:1.4; }
.md h3 { margin:14px 0 6px; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:19px; }
.md h3:first-child { margin-top:0; }
.md p { margin:0 0 8px; line-height:1.5; }
.md ul { margin:0 0 8px; padding-left:18px; line-height:1.5; }
.md li { margin:2px 0; }
.md b { font-weight:600; }
/* ---- spending chart ---- */
.wrap { --s-switch:#2a78d6; --s-stay:#eb6834; --grid:rgba(70,55,35,.10); }
.wrap.dark { --s-switch:#3987e5; --s-stay:#d95926; --grid:rgba(255,240,220,.08); }
.chart { grid-column:1 / -1; position:relative; }
.chart .hd { flex-wrap:wrap; }
.seg { display:inline-flex; background:var(--chip); border-radius:999px; padding:3px; gap:2px; }
.seg button { padding:5px 12px; border-radius:999px; font-size:12px; font-weight:600; color:var(--muted); }
.seg button.on { background:var(--card); color:var(--ink); box-shadow:0 1px 3px rgba(0,0,0,.08); }
.ctrls { display:flex; gap:8px; flex-wrap:wrap; }
.stats { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px; margin-bottom:10px; }
.stat { background:var(--chip); border-radius:14px; padding:8px 12px; min-width:0; }
.stat small { display:block; color:var(--muted); font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.stat b { font-family:Fraunces, Georgia, serif; font-weight:400; font-size:22px; line-height:1.15; }
.stat span { color:var(--muted); font-size:11.5px; }
.legend { display:flex; flex-wrap:wrap; gap:4px 14px; font-size:11.5px; color:var(--muted); margin:2px 0 4px; }
.legend i { display:inline-block; width:12px; height:10px; border-radius:3px; margin-right:6px; vertical-align:-1px; }
.legend i.ln { height:2px; border-radius:1px; vertical-align:3px; width:16px; }
.chartbox { position:relative; width:100%; touch-action:pan-y; }
.chartbox svg { display:block; width:100%; overflow:visible; }
.chartbox text { font-family:Inter, system-ui, sans-serif; }
.tip { position:absolute; top:0; z-index:3; pointer-events:none; background:var(--card); border:1px solid var(--line); border-radius:12px;
  padding:8px 10px; font-size:12px; min-width:190px; box-shadow:0 8px 24px rgba(0,0,0,.14); }
.tip b { display:block; font-size:12.5px; margin-bottom:4px; }
.tip .r { display:flex; justify-content:space-between; gap:12px; line-height:1.55; }
.tip .r em { font-style:normal; color:var(--muted); }
.tip .r i { display:inline-block; width:8px; height:8px; border-radius:2px; margin-right:6px; }
.tip .sv { margin-top:4px; padding-top:4px; border-top:1px solid var(--line); font-weight:600; }
.tip .br { margin-top:4px; padding-top:4px; border-top:1px solid var(--line); color:var(--muted); font-size:11.5px; }
.assume { margin-top:6px; color:var(--muted); font-size:11.5px; }
.assume summary { cursor:pointer; font-weight:600; color:var(--label); }
.assume ul { margin:6px 0 0; padding-left:18px; line-height:1.5; }
@media (max-width: 700px) {
  .stats { grid-template-columns:1fr 1fr; }
  .stats .stat:first-child { grid-column:1 / -1; }
  .stat b { font-size:19px; }
}
/* ---- sign-up / cancel / parts ---- */
.comps { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-bottom:12px; }
.comps .lbln { margin-right:4px; }
.chip { display:inline-flex; align-items:center; gap:4px; padding:6px 12px; border-radius:999px; font-size:12.5px; font-weight:600; background:var(--chip); color:var(--muted); }
.chip.on { background:color-mix(in srgb, var(--ok) 16%, var(--chip)); color:var(--ink); }
.chip ha-icon { --mdc-icon-size:15px; }
.cov { display:flex; gap:8px; align-items:flex-start; padding:8px 10px; margin-bottom:8px; border-radius:12px; line-height:1.4;
  background:color-mix(in srgb, var(--on) 28%, var(--chip)); }
.cov ha-icon { color:var(--warn); --mdc-icon-size:18px; flex:none; }
.of.my { background:color-mix(in srgb, var(--s-switch) 12%, var(--chip)); }
.ofa { grid-column:1 / -1; display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:2px; }
.sign { display:inline-flex; align-items:center; gap:6px; padding:8px 12px; border-radius:12px; background:var(--card); font-weight:600; font-size:12.5px; flex:none; }
.sign ha-icon { --mdc-icon-size:17px; color:var(--ok); }
.ed { position:absolute; inset:0; z-index:8; background:rgba(0,0,0,.35); display:flex; align-items:flex-start; justify-content:center; padding:10vh 16px 16px; animation:afade .15s ease-out; }
.edbox { width:100%; max-width:440px; background:var(--card); border:1px solid var(--line); border-radius:18px; padding:16px; display:flex; flex-direction:column; gap:10px; box-shadow:0 12px 40px rgba(0,0,0,.25); }
.edbox h2 { margin:0; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:22px; }
.edbox p { margin:0; color:var(--muted); font-size:12.5px; line-height:1.4; }
.edbox .f { display:flex; flex-direction:column; gap:4px; font-size:12px; color:var(--muted); font-weight:600; }
.edbox input, .edbox select { font:inherit; font-size:16px; color:var(--ink); background:var(--chip); border:1px solid var(--line); border-radius:12px; padding:10px 12px; outline:none; width:100%; user-select:text; -webkit-user-select:text; }
.edbox input:focus, .edbox select:focus { border-color:var(--label); }
.edbtns { display:flex; gap:8px; justify-content:flex-end; }
.edbtns button { padding:10px 16px; border-radius:12px; background:var(--chip); font-weight:600; }
.edbtns .primary { background:var(--on); color:var(--onink); }
.toast { position:absolute; left:50%; bottom:22px; transform:translate(-50%, 20px); background:var(--ink); color:var(--bg);
  padding:10px 18px; border-radius:999px; font-size:13px; font-weight:600; opacity:0; transition:.25s; pointer-events:none; z-index:9; }
.toast.show { opacity:1; transform:translate(-50%, 0); }
@media (max-aspect-ratio: 1/1) {
  .sbody { grid-template-columns:1fr; overflow-y:auto; }
  .scol { overflow:visible; }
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
  .body { grid-template-columns:minmax(0, 1fr); gap:10px; -webkit-overflow-scrolling:touch; }
  .ctr .hd { flex-wrap:wrap; }
  .card { padding:10px 12px; border-radius:16px; }
  .nm b { font-size:14.5px; }
  .nm small { font-size:12px; }
  .sheet { padding:10px 12px calc(12px + env(safe-area-inset-bottom)); gap:10px; }
  .sheet .top { flex-wrap:nowrap; }
  .sheet .right { display:none; }
  .sbody { display:flex; flex-direction:column; gap:10px; overflow-y:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .sbody::-webkit-scrollbar { display:none; }
  .scol { display:contents; }
  .big { font-size:22px; }
  .acts { grid-template-columns:1fr 1fr; }
  .act { padding:14px 12px; font-size:14px; }
  .toast { bottom:calc(18px + env(safe-area-inset-bottom)); max-width:calc(100% - 32px); white-space:normal; text-align:center; }
}
`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const okId = (s) => s && !['', 'unknown', 'unavailable'].includes(s);
const hhmm = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const eur = (n, dp) => {
  if (n == null || isNaN(n)) return '–';
  const d = dp ?? (Math.abs(n) >= 1000 || Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2);
  return `€${Number(n).toLocaleString('en-IE', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
};
const dateText = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const parseDate = (str) => { const m = String(str || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(); };
const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addMonths = (str, k) => { const d = parseDate(str); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + k); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return isoDate(d); };
// first month a change counts in: the month after the date (or that month if it's the 1st)
const effMonth = (str) => { const d = parseDate(str); if (d.getDate() !== 1) d.setMonth(d.getMonth() + 1, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

// input_datetime state → { date, days } or null when not set
function endInfo(state) {
  const m = String(state || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m || +m[1] <= UNSET_YEAR) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return { date: d, days: Math.round((d - t) / 86400000) };
}
const urgency = (e) => (!e ? '' : e.days < 0 ? 'over' : e.days <= 60 ? 'due' : '');
function whenText(e, rolling) {
  if (rolling) return 'Rolling monthly · leave any time';
  if (!e) return 'End date not set · tap to add';
  if (e.days < 0) return `Ended ${dateText(e.date)} · out of contract`;
  if (e.days === 0) return 'Contract ends today';
  if (e.days === 1) return 'Contract ends tomorrow';
  if (e.days <= 60) return `Ends in ${e.days} days · ${dateText(e.date)}`;
  const mo = Math.round(e.days / 30.4);
  return `Ends ${dateText(e.date)} · ${mo} month${mo === 1 ? '' : 's'}`;
}

// The small markdown subset the advice blocks use.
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

class SubscriptionsPanelCard extends HTMLElement {
  setConfig(config) {
    if (!config || !Array.isArray(config.categories)) throw new Error('categories is required');
    this._c = { home_view: 'home', sun: 'sun.sun', ...config };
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
        <div class="ed" hidden><div class="edbox">
          <h2></h2><p class="edsub"></p>
          <label class="f" data-f="row"><span>Replaces</span><select></select></label>
          <label class="f" data-only="signup"><span>Monthly cost (€)</span><input type="number" step="0.01" min="0" inputmode="decimal" data-f="m"></label>
          <label class="f" data-only="signup"><span>Contract length (months, 0 = rolling)</span><input type="number" step="1" min="0" inputmode="numeric" data-f="k"></label>
          <label class="f"><span>Date</span><input type="date" data-f="d"></label>
          <div class="edbtns"><button data-act="ed-cancel">Cancel</button><button class="primary" data-act="ed-save">Save</button></div>
        </div></div>
      </div>`;
    this._wrap = this._root.querySelector('.wrap');
    this._sheet = this._root.querySelector('.sheet');
    this._parts = {};
    this._ed = this._root.querySelector('.ed');
    this._ed.addEventListener('click', (e) => { if (e.target === this._ed) this._closeEd(); });
    this._root.addEventListener('click', (e) => this._click(e));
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
    // chart: hover / tap a month for its tooltip; redraw at the real width
    this._cmode = this._cmode || 'monthly';
    try { this._crange = this._crange || localStorage.getItem('subs-chart-range') || 'year'; } catch (e) { this._crange = 'year'; }
    const tipAt = (e) => {
      const box = e.target.closest && e.target.closest('.chartbox');
      if (!box) return this._hideTip();
      this._showTip(box, e.clientX);
    };
    this._root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') tipAt(e); });
    this._root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') tipAt(e); });
    this._wrap.addEventListener('pointerleave', () => this._hideTip());
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => {
        const box = this._root.querySelector('.chartbox');
        if (box && Math.abs(box.clientWidth - (this._chartW || 0)) > 4) { this._chartW = box.clientWidth; this._render(); }
      });
      this._ro.observe(this._wrap);
    }
  }

  // ---- spending chart --------------------------------------------------------------------------
  _months() {
    const t = this._c.timeline;
    const [y0, m0] = t.start.split('-').map(Number);
    return Array.from({ length: t.months }, (_, i) => {
      const y = y0 + Math.floor((m0 - 1 + i) / 12), m = ((m0 - 1 + i) % 12) + 1;
      return { y, m, key: `${y}-${String(m).padStart(2, '0')}`, i };
    });
  }

  // timeline services with sign-ups and cancellations applied to the 'switch' line
  _services() {
    const t = this._c.timeline;
    const months = this._months();
    const svc = t.services.map((s) => ({ ...s, switch: s.switch.slice() }));
    const from = (d) => { const k = effMonth(d); const i = months.findIndex((mo) => mo.key >= k); return i < 0 ? months.length : i; };
    this._c.categories.forEach((cat) => {
      const st = this._st(cat);
      (cat.current || []).forEach((r) => {
        if (!r.id) return;
        const sign = st.s[r.id], off = st.o[r.id];
        if (!sign && !off) return;
        const offAt = off ? from(off[0]) : months.length;
        const zeroAt = Math.min(sign ? from(sign.d) : months.length, offAt);
        svc.filter((s) => s.row === r.id).forEach((s) => { for (let i = zeroAt; i < s.switch.length; i++) s.switch[i] = 0; });
        if (sign) {
          const a = from(sign.d);
          svc.push({ id: `plan-${r.id}`, name: `${sign.p} ${sign.n}`, stay: months.map(() => 0), switch: months.map((_, i) => (i >= a && i < offAt ? sign.m : 0)) });
        }
      });
    });
    return svc;
  }

  _chartData() {
    const t = this._c.timeline;
    const months = this._months();
    const services = this._services();
    const sum = (k, i) => services.reduce((a, s) => a + (s[k][i] || 0), 0);
    const now = new Date();
    const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rows = months.map((mo) => ({ ...mo, stay: sum('stay', mo.i), sw: sum('switch', mo.i),
      past: mo.key <= nowKey, est: mo.key > (t.actual_until || '9999') || mo.key > (t.energy_billed_until || '9999') }));
    const n = this._crange === 'all' ? rows.length : Math.min(24, rows.length);
    return { rows: rows.slice(0, n), all: rows, nowKey, services };
  }

  _chartCard() {
    const t = this._c.timeline;
    if (!t || !t.services) return '';
    const { rows, all } = this._chartData();
    const past = all.filter((r) => r.past);
    const next = all.filter((r) => !r.past).slice(0, 12);
    const tot = (a, k) => a.reduce((x, r) => x + r[k], 0);
    const paid12 = tot(past.slice(-12), 'sw');
    const n12s = tot(next, 'sw'), n12x = tot(next, 'stay');
    const save3 = tot(all, 'stay') - tot(all, 'sw');
    const saved = tot(past, 'stay') - tot(past, 'sw');
    const yrs = Math.round(all.length / 12);
    const seg = (act, cur, opts) => `<span class="seg">${opts.map(([v, l]) => `<button data-act="${act}" data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</span>`;
    return `<section class="card chart">
      <div class="hd"><span class="lbl"><ha-icon icon="mdi:chart-bar"></ha-icon>Spending over time</span>
        <span class="ctrls">${seg('cmode', this._cmode, [['monthly', 'Monthly'], ['cumulative', 'Running total']])}${seg('crange', this._crange, [['year', '2 years'], ['all', `${yrs} years`]])}</span></div>
      <div class="stats">
        <div class="stat"><small>Last 12 months</small><b>${eur(paid12, 0)}</b> <span>${saved > 0.5 ? `· ${eur(saved, 0)} saved so far by switching` : ''}</span></div>
        <div class="stat"><small>Next 12 months, switching</small><b>${eur(n12s, 0)}</b> <span>vs ${eur(n12x, 0)}</span></div>
        <div class="stat"><small>Saved over ${yrs} years</small><b>${eur(save3, 0)}</b> <span>≈ ${eur(save3 / yrs, 0)} a year</span></div>
      </div>
      <div class="legend">${this._cmode === 'monthly'
        ? '<span><i style="background:var(--s-switch)"></i>Paid</span><span><i style="background:var(--s-switch);opacity:.45"></i>Projected, if you switch</span><span><i class="ln" style="background:var(--s-stay)"></i>If you don\'t switch</span>'
        : '<span><i class="ln" style="background:var(--s-switch)"></i>If you switch</span><span><i class="ln" style="background:var(--s-stay)"></i>If you don\'t switch</span><span><i style="background:var(--s-stay);opacity:.18"></i>Saving</span>'}</div>
      <div class="chartbox" data-n="${rows.length}">${this._chartSvg(rows)}<div class="tip" hidden></div></div>
      <details class="assume"><summary>How this is worked out</summary><ul>${(t.assumptions || []).map((a) => `<li>${esc(a)}</li>`).join('')}</ul></details>
    </section>`;
  }

  _chartSvg(rows) {
    const W = Math.max(280, this._chartW || 900);
    const phone = W < 520;
    const H = phone ? 210 : 240, L = 46, R = phone ? 70 : 118, T = 12, B = 26;
    const pw = W - L - R, ph = H - T - B, n = rows.length, slot = pw / n;
    const cum = this._cmode === 'cumulative';
    let cs = 0, cx = 0;
    const pts = rows.map((r) => (cum ? { ...r, a: (cs += r.sw), b: (cx += r.stay) } : { ...r, a: r.sw, b: r.stay }));
    const max = Math.max(...pts.map((p) => Math.max(p.a, p.b))) || 1;
    const step = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].find((s) => max / s <= 4) || 20000;
    const top = Math.ceil(max / step) * step;
    const y = (v) => T + ph - (v / top) * ph;
    const xc = (i) => L + slot * i + slot / 2;
    let g = '';
    for (let v = 0; v <= top; v += step) {
      g += `<line x1="${L}" x2="${L + pw}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)" stroke-width="1"/>`
        + `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="10.5" fill="var(--muted)">${v >= 1000 ? `€${v / 1000}k` : `€${v}`}</text>`;
    }
    const every = n > 24 ? 6 : phone ? 6 : 3;
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    rows.forEach((r, i) => {
      if (i % every === 0) g += `<text x="${xc(i)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${MON[r.m - 1]} ${String(r.y).slice(2)}</text>`;
    });
    // "Now" divider between the last paid month and the first projected one
    const lastPast = pts.reduce((a, p, i) => (p.past ? i : a), -1);
    if (lastPast >= 0 && lastPast < n - 1) {
      const xn = L + slot * (lastPast + 1);
      g += `<line x1="${xn}" x2="${xn}" y1="${T}" y2="${T + ph}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3"/>`
        + `<text x="${xn + 4}" y="${T + 10}" font-size="10.5" fill="var(--muted)">Now</text>`;
    }
    const path = (k) => pts.map((p, i) => `${i ? 'L' : 'M'}${xc(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join('');
    let marks = '';
    if (cum) {
      const area = `${path('b')}${pts.slice().reverse().map((p, j) => `L${xc(n - 1 - j).toFixed(1)},${y(p.a).toFixed(1)}`).join('')}Z`;
      marks += `<path d="${area}" fill="var(--s-stay)" opacity=".16"/>`
        + `<path d="${path('a')}" fill="none" stroke="var(--s-switch)" stroke-width="2" stroke-linejoin="round"/>`
        + `<path d="${path('b')}" fill="none" stroke="var(--s-stay)" stroke-width="2" stroke-linejoin="round"/>`;
    } else {
      const bw = Math.max(2, Math.min(18, slot - 2));
      pts.forEach((p, i) => {
        const h = Math.max(0, T + ph - y(p.a)), x0 = xc(i) - bw / 2, y0 = y(p.a), r = Math.min(4, bw / 2, h);
        marks += `<path d="M${x0},${T + ph}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${T + ph}Z" fill="var(--s-switch)" opacity="${p.past ? 1 : 0.45}"/>`;
      });
      marks += `<path d="${path('b')}" fill="none" stroke="var(--s-stay)" stroke-width="2" stroke-linejoin="round"/>`;
    }
    // direct end labels (identity never by colour alone)
    const last = pts[n - 1];
    let la = y(last.a) + 4, lb = y(last.b) + 4;
    if (Math.abs(la - lb) < 14) { const mid = (la + lb) / 2, up = lb <= la ? -1 : 1; lb = mid + 7 * up; la = mid - 7 * up; }
    const lbl = (yy, txt, val, col) => `<text x="${L + pw + 8}" y="${yy}" font-size="11" fill="var(--ink)"><tspan font-weight="600">${val}</tspan>${phone ? '' : `<tspan fill="var(--muted)"> ${txt}</tspan>`}</text>`
      + `<line x1="${L + pw + 1}" x2="${L + pw + 5}" y1="${yy - 4}" y2="${yy - 4}" stroke="${col}" stroke-width="2"/>`;
    const labels = lbl(lb, "don't switch", eur(last.b, 0), 'var(--s-stay)')
      + lbl(la, 'switch', eur(last.a, 0), 'var(--s-switch)');
    return `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Monthly household subscription costs, if you switch versus if you don't">${g}${marks}${labels}`
      + `<line class="hair" x1="0" x2="0" y1="${T}" y2="${T + ph}" stroke="var(--muted)" stroke-width="1" opacity="0"/></svg>`;
  }

  _showTip(box, clientX) {
    const { rows, services } = this._chartData();
    const W = Math.max(280, this._chartW || 900), phone = W < 520, L = 46, R = phone ? 70 : 118;
    const rect = box.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const slot = (W - L - R) / rows.length;
    const i = Math.floor((x - L) / slot);
    if (i < 0 || i >= rows.length) return this._hideTip();
    const r = rows[i];
    const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    let cs = 0, cx = 0;
    rows.slice(0, i + 1).forEach((q) => { cs += q.sw; cx += q.stay; });
    const cum = this._cmode === 'cumulative';
    const a = cum ? cs : r.sw, b = cum ? cx : r.stay;
    const diff = services.filter((s) => Math.abs((s.stay[r.i] || 0) - (s.switch[r.i] || 0)) > 0.005);
    const tip = box.querySelector('.tip');
    tip.innerHTML = `<b>${MONL[r.m - 1]} ${r.y} · ${r.past ? (r.est ? 'paid (partly estimated)' : 'paid') : 'projected'}${cum ? ' · running total' : ''}</b>
      <div class="r"><span><i style="background:var(--s-switch)"></i>${r.past ? 'Paid' : 'If you switch'}</span><span>${eur(a, 2)}</span></div>
      <div class="r"><span><i style="background:var(--s-stay)"></i>If you don't switch</span><span>${eur(b, 2)}</span></div>
      ${b - a > 0.005 ? `<div class="r sv"><span>${r.past ? 'Saved' : 'Saving'}</span><span>${eur(b - a, 2)}</span></div>` : ''}
      ${!cum && diff.length ? `<div class="br">${diff.map((s) => `${esc(s.name)}: ${eur(s.stay[r.i], 2)} → ${eur(s.switch[r.i], 2)}`).join('<br>')}</div>` : ''}`;
    tip.hidden = false;
    const px = (L + slot * i + slot / 2) / W * rect.width;
    const tw = tip.offsetWidth;
    tip.style.left = `${Math.min(Math.max(0, px + 12 + tw > rect.width ? px - tw - 12 : px + 12), rect.width - tw)}px`;
    const hair = box.querySelector('.hair');
    if (hair) { const hx = L + slot * i + slot / 2; hair.setAttribute('x1', hx); hair.setAttribute('x2', hx); hair.setAttribute('opacity', '.5'); }
  }

  _hideTip() {
    const tip = this._root && this._root.querySelector('.chartbox .tip');
    if (tip) tip.hidden = true;
    const hair = this._root && this._root.querySelector('.chartbox .hair');
    if (hair) hair.setAttribute('opacity', '0');
  }

  _set(part, html) {
    if (this._parts[part] === html) return;
    this._parts[part] = html;
    const el = this._root.querySelector(`[data-part="${part}"]`);
    if (el) el.innerHTML = html;
  }

  _sv(id) { const s = id && this._hass.states[id]; return s ? s.state : ''; }
  _num(id) { const v = parseFloat(this._sv(id)); return isNaN(v) ? null : v; }

  _render() {
    if (!this._hass || !this._root) return;
    let t = null;
    try { t = localStorage.getItem('home-panel-theme'); } catch (e) { /* storage blocked */ }
    this._wrap.classList.toggle('dark', t ? t === 'dark' : this._sv(this._c.sun) === 'below_horizon');
    this._set('top', this._top());
    this._set('body', this._body());
    const box = this._root.querySelector('.chartbox');
    if (box && box.clientWidth && Math.abs(box.clientWidth - (this._chartW || 0)) > 4) { this._chartW = box.clientWidth; this._set('body', this._body()); }
    if (this._open) this._set('sheet', this._sheetHtml(this._open));
  }

  // ---- state: sign-ups, cancellations and removed parts (one input_text per category) -----------
  //   { s: { <rowId>: { p, n, m, d, k, c, w, e } },   signed up: provider, plan, €/month, start, months, covers, was-cost, was-end
  //     o: { <rowId>: [date, wasCost, wasEnd] },        cancelled
  //     x: [<componentId>] }                            parts you no longer have (e.g. 'tv', 'gas')
  _st(cat) {
    const raw = this._sv(cat.state);
    let st = {};
    if (okId(raw)) { try { st = JSON.parse(raw) || {}; } catch (e) { st = {}; } }
    return { s: { ...(st.s || {}) }, o: { ...(st.o || {}) }, x: [...(st.x || [])] };
  }

  async _saveSt(cat, st) {
    if (!cat.state) throw new Error('This section has no state helper');
    const clean = {};
    if (Object.keys(st.s).length) clean.s = st.s;
    if (Object.keys(st.o).length) clean.o = st.o;
    if (st.x.length) clean.x = st.x;
    const v = Object.keys(clean).length ? JSON.stringify(clean) : '';
    if (v.length > 255) throw new Error('Too much to save for this section (255 characters max)');
    await this._hass.callService('input_text', 'set_value', { entity_id: cat.state, value: v });
  }

  // rowId → provider whose plan already includes it (e.g. Netflix inside a Sky TV plan)
  _covered() {
    const out = {};
    this._c.categories.forEach((cat) => {
      const st = this._st(cat);
      Object.entries(st.s).forEach(([rid, p]) => { if (!st.o[rid]) (p.c || []).forEach((id) => { out[id] = p.p; }); });
    });
    return out;
  }

  // a category's rows as they stand now: the config rows with sign-ups and cancellations applied
  _rows(cat) {
    const st = this._st(cat);
    return (cat.current || []).map((r) => {
      const sign = r.id ? st.s[r.id] : null;
      const off = r.id ? st.o[r.id] : null;
      const v = { ...r, sign, off };
      if (sign) Object.assign(v, { name: sign.p, plan: sign.n, rolling: !sign.k, notes: [], cost_note: '' });
      return v;
    });
  }

  _endOf(r) {
    if (r.rolling) return null;
    const e = endInfo(this._sv(r.end));
    if (e) return e;
    return r.sign && r.sign.k ? endInfo(addMonths(r.sign.d, r.sign.k)) : null;
  }

  _comps(cat) { const x = this._st(cat).x; return (cat.components || []).filter((c) => !x.includes(c.id)); }

  // offers that match the parts you still have (all offers when the category has no parts)
  _offersFor(cat) {
    if (!cat.components) return cat.offers || [];
    const have = this._comps(cat).map((c) => c.id).sort().join(',');
    return (cat.offers || []).filter((o) => !o.has || [...o.has].sort().join(',') === have);
  }

  // ---- numbers -------------------------------------------------------------------------------
  _baseline(cat, offer) {
    if (offer && offer.vs) return offer.vs.reduce((a, id) => a + (this._num(id) || 0), 0);
    if (cat.baseline_annual) return cat.baseline_annual;
    return (cat.baseline || (cat.current || []).map((c) => c.cost)).reduce((a, id) => a + (this._num(id) || 0), 0);
  }

  // € saved per month (positive = cheaper than what you pay now)
  _saving(cat, o) {
    if (o.excluded) return null;
    if (o.annual != null && cat.baseline_annual) return (cat.baseline_annual - o.annual) / 12;
    if (o.monthly == null) return null;
    const base = this._baseline(cat, o);
    return base > 0 ? base - o.monthly : null; // nothing to compare with until a cost is entered
  }

  _ranked(cat) {
    return this._offersFor(cat).map((o) => ({ o, s: this._saving(cat, o) }))
      .sort((a, b) => (a.o.excluded ? 1 : 0) - (b.o.excluded ? 1 : 0) || (b.s ?? -1e9) - (a.s ?? -1e9));
  }

  _allCurrent() { return this._c.categories.flatMap((cat) => this._rows(cat).filter((r) => !r.off).map((c) => ({ ...c, cat }))); }

  _top() {
    const all = this._allCurrent();
    const total = all.reduce((a, c) => a + (this._num(c.cost) || 0), 0);
    const next = all.map((c) => ({ c, e: this._endOf(c) })).filter((x) => x.e && x.e.days >= 0)
      .sort((a, b) => a.e.days - b.e.days)[0];
    const save = this._c.categories.reduce((a, cat) => {
      const best = this._ranked(cat)[0];
      return a + (best && best.s > 0.5 ? best.s : 0);
    }, 0);
    const checked = this._c.checked ? new Date(this._c.checked) : null;
    const nextPill = next
      ? `<span class="pill ${next.e.days <= 60 ? 'warn' : ''}"><ha-icon icon="mdi:calendar-clock"></ha-icon><span>Next: ${esc(next.c.name)} in ${next.e.days} day${next.e.days === 1 ? '' : 's'}</span></span>`
      : '';
    return `<div class="title">
        <button class="iconbtn" data-act="home" title="Home"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
        <div><h1>Subscriptions</h1><span>${eur(total, 2)} a month across ${all.length} services${checked ? ` · offers checked ${esc(dateText(checked))}` : ''}</span></div>
      </div>
      <div class="right">${nextPill}${save > 0.5 ? `<span class="pill ok"><ha-icon icon="mdi:piggy-bank-outline"></ha-icon><span>Could save ~${eur(save, 0)}/mo</span></span>` : ''}
        <div class="clock"><b>${hhmm()}</b><span>Swipe right for home</span></div></div>`;
  }

  _when(c) {
    const e = this._endOf(c);
    if (c.sign && !e) return `Since ${dateText(parseDate(c.sign.d))} · ${c.rolling ? 'rolling monthly' : 'contract'}`;
    return whenText(e, c.rolling);
  }

  _curRow(c, cov) {
    const e = this._endOf(c);
    const u = cov ? 'due' : urgency(e);
    const cost = this._num(c.cost);
    return `<div class="cur ${u}">
      <span class="th"><ha-icon icon="${esc(c.icon || 'mdi:file-sign')}"></ha-icon></span>
      <span class="nm"><b>${esc(c.name)}</b><small>${esc(c.plan || '')}</small><small class="when">${esc(cov ? `Included in your ${cov} plan · cancel it` : this._when(c))}</small></span>
      <span class="amt"><b>${cost ? eur(cost) : '–'}</b><small>${cost ? 'a month' : 'add cost'}</small></span>
    </div>`;
  }

  _savePill(s) {
    if (s == null) return '';
    if (s > 0.5) return `<span class="save">save ${eur(s, 0)}/mo</span>`;
    if (s < -0.5) return `<span class="save neg">${eur(-s, 0)}/mo more</span>`;
    return '<span class="save neg">about the same</span>';
  }

  _body() {
    const cov = this._covered();
    return this._chartCard() + this._c.categories.map((cat) => {
      const rows = this._rows(cat).filter((r) => !r.off);
      const best = this._ranked(cat)[0];
      const own = rows.map((c) => this._sv(c.offer)).find(okId);
      const bestLine = own
        ? `<div class="best"><ha-icon icon="mdi:tag-heart-outline"></ha-icon><span>${esc(own)}</span></div>`
        : best && !best.o.excluded
          ? `<div class="best"><ha-icon icon="mdi:tag-heart-outline"></ha-icon><span><b>${esc(best.o.provider)}</b> · ${esc(best.o.plan)} ${this._savePill(best.s)}</span></div>`
          : `<div class="best none"><ha-icon icon="mdi:information-outline"></ha-icon><span>${esc(cat.empty || 'No offers to compare yet')}</span></div>`;
      const n = this._offersFor(cat).filter((o) => !o.excluded).length;
      return `<button class="card cat" data-act="open" data-id="${esc(cat.id)}">
        <div class="hd" style="margin:0"><span class="lbl"><ha-icon icon="${esc(cat.icon || 'mdi:file-sign')}"></ha-icon>${esc(cat.name)}</span></div>
        ${rows.length ? rows.map((c) => this._curRow(c, cov[c.id])).join('') : '<div class="cur"><span class="nm"><b>Nothing active</b><small>Tap to see offers</small></span></div>'}
        ${bestLine}
        <span class="more"><span>${n ? `${n} offer${n === 1 ? '' : 's'} compared` : 'Details'}</span><ha-icon icon="mdi:chevron-right"></ha-icon></span>
      </button>`;
    }).join('');
  }

  _sheetHtml(cat) {
    const st = this._st(cat);
    const cov = this._covered();
    const ranked = this._ranked(cat);
    const rows = this._rows(cat);
    const base = cat.baseline_annual && !st.x.length ? `${eur(cat.baseline_annual, 0)} a year` : `${eur(this._baseline(cat), 2)} a month`;
    const cid = esc(cat.id);
    const comps = cat.components ? `<div class="comps"><span class="lbln">What you have</span>${cat.components.map((k) => {
      const on = !st.x.includes(k.id);
      return `<button class="chip ${on ? 'on' : ''}" data-act="comp" data-cat="${cid}" data-v="${esc(k.id)}"><ha-icon icon="${on ? 'mdi:check' : 'mdi:close'}"></ha-icon>${esc(k.name)}</button>`;
    }).join('')}</div>` : '';
    const contracts = rows.map((c) => {
      const rid = esc(c.id || '');
      if (c.off) {
        return `<div class="ctr"><div class="hd"><span class="lbl"><ha-icon icon="${esc(c.icon || 'mdi:file-sign')}"></ha-icon>${esc(c.name)}</span><span class="lbln">${esc(c.plan || '')}</span></div>
          <div class="big">Cancelled ${esc(dateText(parseDate(c.off[0])))}</div>
          <div class="meta">${c.off[1] ? `Was ${eur(c.off[1], 2)} a month` : ''}</div>
          <div class="acts"><button class="act" data-act="undo-off" data-cat="${cid}" data-row="${rid}"><ha-icon icon="mdi:undo"></ha-icon>Undo</button></div></div>`;
      }
      const e = this._endOf(c);
      const u = urgency(e);
      const cv = cov[c.id];
      return `<div class="ctr">
        <div class="hd"><span class="lbl"><ha-icon icon="${esc(c.icon || 'mdi:file-sign')}"></ha-icon>${esc(c.name)}</span><span class="lbln">${esc(c.plan || '')}</span></div>
        ${cv ? `<div class="cov"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><span>Included in your <b>${esc(cv)}</b> plan. Cancel your own ${esc(c.name)} subscription, then tap <b>Cancelled</b>.</span></div>` : ''}
        <div class="big ${u}">${esc(this._when(c).replace(' · tap to add', ''))}</div>
        <div class="meta">${this._num(c.cost) ? `${eur(this._num(c.cost), 2)} a month` : 'Monthly cost not set'}${c.sign ? ` · signed up ${esc(dateText(parseDate(c.sign.d)))}` : ''}${c.cost_note ? ` · ${esc(c.cost_note)}` : ''}</div>
        <div class="acts">
          ${c.rolling || !c.end ? '' : `<button class="act ${e ? '' : 'primary'}" data-act="more" data-entity="${esc(c.end)}"><ha-icon icon="mdi:calendar-edit"></ha-icon>${e ? 'Change end date' : 'Set end date'}</button>`}
          <button class="act ${this._num(c.cost) ? '' : 'primary'}" data-act="more" data-entity="${esc(c.cost)}"><ha-icon icon="mdi:currency-eur"></ha-icon>Edit cost</button>
          ${c.id && c.sign ? `<button class="act" data-act="undo-sign" data-cat="${cid}" data-row="${rid}"><ha-icon icon="mdi:undo"></ha-icon>Undo sign-up</button>` : ''}
          ${c.id && cat.state ? `<button class="act ${cv ? 'primary' : ''}" data-act="cancel" data-cat="${cid}" data-row="${rid}"><ha-icon icon="mdi:close-circle-outline"></ha-icon>Cancelled</button>` : ''}
        </div>
        ${c.notes && c.notes.length ? `<ul class="notes">${c.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      </div>`;
    }).join('');
    const mine = (o) => rows.some((r) => r.sign && !r.off && r.sign.p === o.provider && r.sign.n === String(o.plan).slice(0, 44));
    const offers = ranked.map(({ o, s }, i) => {
      const oi = (cat.offers || []).indexOf(o);
      const my = mine(o);
      return `<div class="of ${i === 0 && !o.excluded && s > 0.5 && !my ? 'top' : ''} ${o.excluded ? 'x' : ''} ${my ? 'my' : ''}">
        <div><div class="pv">${esc(o.provider)}</div><div class="pl">${esc(o.plan)}</div></div>
        <div class="rt"><b>${o.annual != null ? eur(o.annual, 0) : o.monthly != null ? eur(o.monthly) : ''}</b><small class="lbln">${o.annual != null ? 'a year' : o.monthly != null ? 'a month' : ''}</small>${my ? '<span class="save">your plan</span>' : o.excluded ? `<span class="save neg">${esc(o.excluded)}</span>` : this._savePill(s)}</div>
        ${o.price ? `<div class="pr">${esc(o.price)}</div>` : ''}
        ${o.tags && o.tags.length ? `<div class="tags">${o.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
        ${o.notes ? `<div class="nt">${esc(o.notes)}</div>` : ''}
        <div class="ofa">${o.url ? `<a class="link" href="${esc(o.url)}" target="_blank" rel="noopener"><ha-icon icon="mdi:open-in-new"></ha-icon>${esc(o.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : '<span></span>'}
          ${o.excluded || my || !cat.state || o.monthly == null ? '' : `<button class="sign" data-act="signup" data-cat="${cid}" data-i="${oi}"><ha-icon icon="mdi:check-circle-outline"></ha-icon>Signed up</button>`}</div>
      </div>`;
    }).join('');
    const none = cat.components && st.x.length
      ? `<p class="lbln">No offers checked yet for just ${esc(this._comps(cat).map((k) => k.name.toLowerCase()).join(' and ') || 'nothing')}. They'll be added at the next offers refresh.</p>`
      : '<p class="lbln">No offers yet.</p>';
    const checked = this._c.checked ? new Date(this._c.checked) : null;
    return `<header class="top">
        <div class="title">
          <button class="iconbtn" data-act="close" title="Back"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
          <div><h1>${esc(cat.name)}</h1><span>Compared with ${esc(cat.baseline_label || 'what you pay now')}: ${base}</span></div>
        </div>
        <div class="right"><div class="clock"><b>${hhmm()}</b><span>Swipe right to go back</span></div></div>
      </header>
      <div class="sbody">
        <div class="scol">
          <section class="card">${comps}${st.x.length ? '<p class="lbln" style="margin:-4px 0 10px">Dropped something? Use <b>Edit cost</b> to enter what you pay now, so the savings compare against it.</p>' : ''}${contracts}</section>
          ${cat.advice ? `<section class="card md">${md(cat.advice)}</section>` : ''}
        </div>
        <div class="scol">
          <section class="card">
            <div class="hd"><span class="lbl"><ha-icon icon="mdi:tag-multiple-outline"></ha-icon>Latest offers</span><span class="lbln">best saving first</span></div>
            <div class="offers">${offers || none}</div>
            <div class="note">${checked ? `Read from the providers' own websites on ${esc(dateText(checked))}. ` : ''}${esc(cat.offers_note || 'Prices change often, so check the link before you switch.')} Tap <b>Signed up</b> on an offer once you've switched and this page, the totals, the chart and the renewal reminder all update.</div>
          </section>
        </div>
      </div>`;
  }

  // ---- sign-up / cancel dialog ------------------------------------------------------------------
  _openEd(mode, cat, rowId, offer) {
    const rows = this._rows(cat).filter((r) => r.id && !r.off);
    const ed = this._ed;
    const q = (s) => ed.querySelector(s);
    let row = rows.find((r) => r.id === rowId);
    if (!row && offer) row = rows.find((r) => (offer.vs || []).includes(r.cost)) || rows[0];
    if (!row && offer) row = (cat.current || [])[0];
    this._edCtx = { mode, cat, offer, rowId: row ? row.id : null };
    q('h2').textContent = mode === 'signup' ? `Signed up to ${offer.provider}?` : `Cancelled ${row ? row.name : ''}?`;
    q('.edsub').textContent = mode === 'signup'
      ? `${offer.plan}. The cost, contract end date and chart update from the start date.`
      : 'It stops counting in the totals and chart from this date. You can undo it.';
    const sel = q('select');
    sel.innerHTML = (rows.length ? rows : (cat.current || [])).map((r) => `<option value="${esc(r.id)}" ${row && r.id === row.id ? 'selected' : ''}>${esc(r.name)}${r.plan ? ` · ${esc(r.plan)}` : ''}</option>`).join('');
    ed.querySelectorAll('[data-only=signup]').forEach((el) => { el.hidden = mode !== 'signup'; });
    q('[data-f=row]').hidden = mode !== 'signup' || rows.length < 2;
    q('[data-f=m]').value = offer && offer.monthly != null ? offer.monthly : '';
    q('[data-f=k]').value = offer ? (offer.months ?? 12) : 12;
    q('[data-f=d]').value = isoDate(new Date());
    ed.hidden = false;
    clearTimeout(this._autoT);
  }

  _closeEd() { this._ed.hidden = true; this._edCtx = null; if (this._open) this._idle(); }

  async _saveEd() {
    const ctx = this._edCtx;
    if (!ctx) return;
    const q = (s) => this._ed.querySelector(s);
    const d = q('[data-f=d]').value || isoDate(new Date());
    try {
      if (ctx.mode === 'signup') {
        const m = parseFloat(q('[data-f=m]').value);
        const k = Math.max(0, parseInt(q('[data-f=k]').value || '0', 10) || 0);
        if (isNaN(m)) return this._toast('Enter the monthly cost');
        await this._signup(ctx.cat, ctx.offer, q('select').value, m, k, d);
        this._toast(`${ctx.offer.provider}: signed up ✓`);
      } else {
        await this._cancel(ctx.cat, ctx.rowId, d);
        this._toast('Marked as cancelled ✓');
      }
      this._closeEd();
    } catch (err) {
      this._toast(err.message || String(err));
    }
  }

  async _signup(cat, o, rowId, m, k, d) {
    const st = this._st(cat);
    const row = (cat.current || []).find((r) => r.id === rowId);
    if (!row) throw new Error('Pick what this replaces');
    const prev = st.s[rowId];
    const rec = { p: o.provider, n: String(o.plan).slice(0, 44), m, d, k };
    if (o.covers && o.covers.length) rec.c = o.covers;
    rec.w = prev ? prev.w : (this._num(row.cost) || 0);
    if (row.end) rec.e = prev ? prev.e : (this._sv(row.end) || '');
    st.s[rowId] = rec;
    delete st.o[rowId];
    await this._saveSt(cat, st);
    const calls = [this._hass.callService('input_number', 'set_value', { entity_id: row.cost, value: m })];
    const end = k ? addMonths(d, k) : null;
    if (row.end) calls.push(this._hass.callService('input_datetime', 'set_datetime', { entity_id: row.end, date: end || '2000-01-01' }));
    if (row.offer) {
      const txt = `You're on ${o.provider} ${rec.n} since ${dateText(parseDate(d))} at ${eur(m, 2)}/mo${end ? `, contract ends ${dateText(parseDate(end))}` : ', rolling'}. Compare again before it renews.`;
      calls.push(this._hass.callService('input_text', 'set_value', { entity_id: row.offer, value: txt.slice(0, 255) }));
    }
    await Promise.all(calls);
  }

  async _undoSign(cat, rowId) {
    const st = this._st(cat);
    const row = (cat.current || []).find((r) => r.id === rowId);
    const rec = st.s[rowId];
    if (!row || !rec) return;
    delete st.s[rowId];
    await this._saveSt(cat, st);
    const calls = [this._hass.callService('input_number', 'set_value', { entity_id: row.cost, value: rec.w || 0 })];
    if (row.end) calls.push(this._hass.callService('input_datetime', 'set_datetime', { entity_id: row.end, date: /^\d{4}-\d{2}-\d{2}/.test(rec.e || '') ? rec.e.slice(0, 10) : '2000-01-01' }));
    if (row.offer) calls.push(this._hass.callService('input_text', 'set_value', { entity_id: row.offer, value: '' }));
    await Promise.all(calls);
    this._toast('Sign-up undone ✓');
  }

  async _cancel(cat, rowId, d) {
    const st = this._st(cat);
    const row = (cat.current || []).find((r) => r.id === rowId);
    if (!row) return;
    st.o[rowId] = [d, this._num(row.cost) || 0, row.end ? this._sv(row.end) : ''];
    await this._saveSt(cat, st);
    const calls = [this._hass.callService('input_number', 'set_value', { entity_id: row.cost, value: 0 })];
    if (row.end) calls.push(this._hass.callService('input_datetime', 'set_datetime', { entity_id: row.end, date: '2000-01-01' }));
    await Promise.all(calls);
  }

  async _undoCancel(cat, rowId) {
    const st = this._st(cat);
    const row = (cat.current || []).find((r) => r.id === rowId);
    const off = st.o[rowId];
    if (!row || !off) return;
    delete st.o[rowId];
    await this._saveSt(cat, st);
    const calls = [this._hass.callService('input_number', 'set_value', { entity_id: row.cost, value: off[1] || 0 })];
    if (row.end && /^\d{4}-\d{2}-\d{2}/.test(off[2] || '')) calls.push(this._hass.callService('input_datetime', 'set_datetime', { entity_id: row.end, date: off[2].slice(0, 10) }));
    await Promise.all(calls);
    this._toast('Cancellation undone ✓');
  }

  async _toggleComp(cat, id) {
    const st = this._st(cat);
    st.x = st.x.includes(id) ? st.x.filter((k) => k !== id) : [...st.x, id];
    await this._saveSt(cat, st);
  }

  _fromHash() {
    const m = location.hash.match(/^#sub-(.+)$/);
    const cat = m && this._c.categories.find((c) => c.id === m[1]);
    if (cat && this._open !== cat) this._show(cat, false);
    else if (!cat && this._open && this._viaHash) this._close(false);
  }

  _show(cat, push = true) {
    this._open = cat;
    this._viaHash = true;
    const h = `#sub-${cat.id}`;
    if (push && location.hash !== h) history.pushState(null, '', `${location.pathname}${location.search}${h}`);
    this._parts.sheet = null;
    this._sheet.hidden = false;
    this._render();
    this._sheet.querySelectorAll('.scol').forEach((s) => s.scrollTo(0, 0));
    this._idle();
  }

  _close(back = true) {
    this._open = null;
    this._sheet.hidden = true;
    clearTimeout(this._autoT);
    if (back && location.hash) history.replaceState(null, '', `${location.pathname}${location.search}`);
  }

  // close the sheet after 3 minutes without a tap
  _idle() {
    clearTimeout(this._autoT);
    this._autoT = setTimeout(() => this._open && this._close(), 180000);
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

  _click(e) {
    if (this._open) this._idle();
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'home') return this._home();
    if (act === 'close') return this._close();
    if (act === 'more') return this._moreInfo(el.dataset.entity);
    if (act === 'cmode' || act === 'crange') {
      this[`_${act}`] = el.dataset.v;
      if (act === 'crange') { try { localStorage.setItem('subs-chart-range', el.dataset.v); } catch (err) { /* storage blocked */ } }
      return this._render();
    }
    if (act === 'open') {
      const cat = this._c.categories.find((c) => c.id === el.dataset.id);
      if (cat) this._show(cat);
      return;
    }
    if (act === 'ed-cancel') return this._closeEd();
    if (act === 'ed-save') return this._saveEd();
    const cat = this._c.categories.find((c) => c.id === el.dataset.cat);
    if (!cat) return;
    const run = (p) => p.catch((err) => this._toast(err.message || String(err)));
    if (act === 'signup') return this._openEd('signup', cat, null, (cat.offers || [])[+el.dataset.i]);
    if (act === 'cancel') return this._openEd('cancel', cat, el.dataset.row);
    if (act === 'undo-sign') return run(this._undoSign(cat, el.dataset.row));
    if (act === 'undo-off') return run(this._undoCancel(cat, el.dataset.row));
    if (act === 'comp') return run(this._toggleComp(cat, el.dataset.v));
  }

  _toast(msg) {
    const t = this._root.querySelector('.toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), 2600);
  }
}

if (!customElements.get('subscriptions-panel-card')) {
  customElements.define('subscriptions-panel-card', SubscriptionsPanelCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'subscriptions-panel-card', name: 'Subscriptions panel', description: 'Household contracts, renewal dates and the latest offers to compare.' });
  console.info(`%c SUBSCRIPTIONS-PANEL-CARD %c ${VERSION} `, 'background:#9a7a52;color:#fff;font-weight:700', 'background:#222;color:#fff');
}
