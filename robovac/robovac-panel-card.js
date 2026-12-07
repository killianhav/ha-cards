/*
 * Robovac panel card – the Kitchen Tablet's Robovac tab, in the same paper / night style as the
 * home panel cards (Home, Plants, Music, Subscriptions).
 *
 *   type: custom:robovac-panel-card
 *   entity: vacuum.l40s_pro_ultra
 *   home_view: home                                   # back button / swipe right goes here
 *   sun: sun.sun                                      # dark palette after sunset (or the Home tab's day/night override)
 *   progress: input_number.robot_vacuum_daily_progress
 *   skipped: input_text.robot_vacuum_skipped_dates    # comma-separated YYYY-MM-DD
 *   extras: input_text.robot_vacuum_extra_cleans      # comma-separated YYYY-MM-DD|plan
 *   scheduled_flag: input_boolean.robot_vacuum_scheduled_clean_running
 *   map_select: select.l40s_pro_ultra_selected_map
 *   mode_select: select.l40s_pro_ultra_cleaning_mode   # used by Whole floor
 *   plans:                                            # must match script.robot_vacuum_run_plan
 *     vacuum: { name: Everyday vacuum, rooms: Hallway, Living Room & Kitchen, icon: mdi:robot-vacuum }
 *     deep:   { name: Deep clean, rooms: Vacuum then mop all downstairs, icon: mdi:water-outline }
 *   weekly:                                           # must match the schedule automations
 *     tue: { plan: vacuum, window: '07:00–16:00' }
 *     sat: { plan: deep, window: '09:00–17:00' }
 *   extra_window: '07:00–19:00'
 *   days: 7                                           # how many days the schedule shows
 *   quick:                                            # one-tap cleans
 *     - { name: Quick clean, sub: …, icon: mdi:flash, map: Downstairs, segments: [3, 2, 5], mode: sweeping, route: quick }
 *     - { name: Whole floor, icon: mdi:floor-plan, whole: true, mode: sweeping }
 *
 * Schedule changes go through script.robot_vacuum_schedule_edit (skip / unskip / add / remove);
 * cleans go through script.robot_vacuum_clean_rooms. Scheduled cleans still start only when the
 * alarm is armed away, inside the day's window.
 *
 * Phones (narrow screens) get a single scrolling column with a compact top bar.
 */
const VERSION = '1.0.0';
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MODES = [
  ['sweeping', 'Vacuum', 'mdi:robot-vacuum'],
  ['sweeping_and_mopping', 'Vac + mop', 'mdi:robot-vacuum-variant'],
  ['mopping_after_sweeping', 'Vac, then mop', 'mdi:debug-step-over'],
  ['mopping', 'Mop', 'mdi:water-outline'],
];
const VERB = { sweeping: 'Vacuuming', mopping: 'Mopping', sweeping_and_mopping: 'Vacuuming and mopping', mopping_after_sweeping: 'Vacuuming, then mopping' };
const STATUS = {
  cleaning: 'Cleaning', docked: 'Docked', idle: 'Idle', paused: 'Paused', returning: 'Heading home', error: 'Needs help',
  unavailable: 'Offline', unknown: 'Unknown',
};

const CSS = `
:host { display:block; height:100%; }
[hidden] { display:none !important; }
* { box-sizing:border-box; }
.wrap {
  --bg:#ece6db; --card:#f8f4ec; --line:rgba(70,55,35,.09); --ink:#2a251f; --muted:#8c8273; --label:#9a7a52;
  --chip:#efe9de; --on:#f3c969; --onink:#3a2a05; --ok:#4f8a4b; --warn:#c07a2c; --bad:#c0463b; --info:#3f7a86;
  position:relative; height:calc(100vh - var(--header-height, 56px)); min-height:600px; padding:14px 16px 16px;
  background:var(--bg); color:var(--ink); font-family:Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; font-size:13px;
  display:flex; flex-direction:column; gap:12px; overflow:hidden; transition:background .6s, color .6s;
  user-select:none; -webkit-user-select:none; }
.wrap.dark { --bg:#14120f; --card:#1e1b17; --line:rgba(255,240,220,.07); --ink:#f1eadf; --muted:#9a8f80; --label:#c8a679; --chip:#2a2620; --on:#e7b955;
  --ok:#7fb878; --warn:#e0a04f; --bad:#e0705f; --info:#7cb5c0; }
.wrap.in-left { animation:inl .28s ease-out; } .wrap.in-right { animation:inr .28s ease-out; }
@keyframes inl { from { transform:translateX(-40px); opacity:0; } } @keyframes inr { from { transform:translateX(40px); opacity:0; } }
button { font:inherit; color:inherit; background:none; border:0; padding:0; cursor:pointer; text-align:left; -webkit-tap-highlight-color:transparent; }
button:active { transform:scale(.97); }
button[disabled] { opacity:.4; pointer-events:none; }
ha-icon { --mdc-icon-size:18px; display:inline-flex; }
.top { display:flex; align-items:center; justify-content:space-between; gap:16px; min-height:52px; }
.title { display:flex; align-items:center; gap:12px; min-width:0; }
.title > div { min-width:0; }
.title h1 { margin:0; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:28px; letter-spacing:-.5px; line-height:1; white-space:nowrap; }
.title span { display:block; margin-top:3px; font-size:11px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.right { display:flex; align-items:center; gap:10px; min-width:0; }
.clock { text-align:right; line-height:1; flex:none; margin-left:4px; }
.clock b { display:block; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:30px; letter-spacing:-.5px; }
.clock span { font-size:11px; color:var(--muted); }
.iconbtn { width:34px; height:34px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:var(--card); border:1px solid var(--line); flex:none; }
.pill { display:inline-flex; align-items:center; gap:6px; padding:7px 14px; border-radius:999px; font-size:12px; font-weight:600; background:var(--card); border:1px solid var(--line); white-space:nowrap; }
.pill ha-icon { --mdc-icon-size:15px; }
.pill.ok { color:var(--ok); } .pill.warn { color:var(--warn); } .pill.bad { color:var(--bad); } .pill.info { color:var(--info); }
.card { background:var(--card); border:1px solid var(--line); border-radius:18px; padding:12px 14px; min-height:0;
  box-shadow:0 1px 0 rgba(255,255,255,.4) inset, 0 6px 20px rgba(60,40,10,.05); transition:background .6s; }
.hd { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; gap:8px; }
.lbl { display:flex; align-items:center; gap:7px; font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; color:var(--label); font-weight:600; }
.lbl ha-icon { --mdc-icon-size:15px; }
.lbln { letter-spacing:0; text-transform:none; color:var(--muted); font-weight:500; font-size:12px; }

.body { flex:1; min-height:0; display:grid; grid-template-columns:minmax(320px, 38%) 1fr; gap:12px; }
.col { min-height:0; display:flex; flex-direction:column; gap:12px; overflow-y:auto; scrollbar-width:none; }
.col::-webkit-scrollbar { display:none; }
.col .card { flex:none; }

/* Status */
.st { display:flex; align-items:center; gap:14px; }
.bot { width:64px; height:64px; border-radius:20px; background:var(--chip); display:flex; align-items:center; justify-content:center; color:var(--label); flex:none; position:relative; }
.bot ha-icon { --mdc-icon-size:36px; }
.bot.run { background:color-mix(in srgb, var(--ok) 18%, var(--chip)); color:var(--ok); }
.bot.run ha-icon { animation:wob 2.4s ease-in-out infinite; }
@keyframes wob { 25% { transform:rotate(-8deg); } 75% { transform:rotate(8deg); } }
.bot.err { background:color-mix(in srgb, var(--bad) 16%, var(--chip)); color:var(--bad); }
.sttx { min-width:0; flex:1; }
.big { font-family:Fraunces, Georgia, serif; font-weight:400; font-size:26px; line-height:1.1; letter-spacing:-.3px; }
.sub2 { color:var(--muted); font-size:12.5px; margin-top:4px; line-height:1.4; }
.bar { position:relative; height:8px; border-radius:4px; background:var(--chip); overflow:hidden; margin-top:12px; }
.bar i { position:absolute; inset:0 auto 0 0; border-radius:4px; background:var(--ok); width:0; transition:width .6s; }
.barlbl { display:flex; justify-content:space-between; color:var(--muted); font-size:11.5px; margin-top:5px; font-variant-numeric:tabular-nums; }
.ctl { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; margin-top:14px; }
.cb { display:flex; flex-direction:column; align-items:center; gap:5px; padding:10px 4px; border-radius:14px; background:var(--chip); font-weight:600; font-size:12px; text-align:center; }
.cb ha-icon { --mdc-icon-size:22px; color:var(--label); }
.cb.primary { background:var(--on); color:var(--onink); }
.cb.primary ha-icon { color:var(--onink); }
.cb.stop ha-icon { color:var(--bad); }
.facts { display:flex; flex-wrap:wrap; gap:6px; margin-top:12px; }
.fact { display:inline-flex; align-items:center; gap:5px; padding:5px 10px; border-radius:999px; background:var(--chip); font-size:11.5px; color:var(--muted); }
.fact b { color:var(--ink); font-weight:600; }
.fact.low b { color:var(--warn); }
.fact ha-icon { --mdc-icon-size:14px; }

/* Quick clean */
.quick { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:8px; }
.qb { display:flex; align-items:center; gap:10px; padding:11px 12px; border-radius:14px; background:var(--chip); min-width:0; }
.qb .qi { width:36px; height:36px; border-radius:11px; background:var(--card); display:flex; align-items:center; justify-content:center; color:var(--label); flex:none; }
.qb .qi ha-icon { --mdc-icon-size:20px; }
.qb b { display:block; font-weight:600; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.qb small { display:block; color:var(--muted); font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.qb > div:last-child { min-width:0; }
.qb.first { background:var(--on); color:var(--onink); }
.qb.first .qi { color:var(--onink); background:color-mix(in srgb, #fff 45%, var(--on)); }
.qb.first small { color:color-mix(in srgb, var(--onink) 70%, transparent); }
.busy { animation:blink 1s infinite; }
@keyframes blink { 50% { opacity:.5 } }

/* Schedule */
.days { display:flex; flex-direction:column; gap:6px; }
.day { display:flex; align-items:center; gap:12px; padding:8px 10px 8px 8px; border-radius:16px; background:var(--chip); min-width:0; }
.dt { width:48px; height:48px; border-radius:13px; background:var(--card); display:flex; flex-direction:column; align-items:center; justify-content:center; flex:none; line-height:1; }
.dt small { font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:var(--muted); font-weight:600; }
.dt b { font-family:Fraunces, Georgia, serif; font-weight:400; font-size:21px; margin-top:3px; }
.day.today .dt { background:var(--ink); color:var(--bg); }
.day.today .dt small { color:color-mix(in srgb, var(--bg) 75%, transparent); }
.dx { min-width:0; flex:1; display:flex; flex-direction:column; gap:2px; }
.dx b { font-weight:600; font-size:13.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:flex; align-items:center; gap:6px; }
.dx small { color:var(--muted); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.tag { display:inline-flex; align-items:center; padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:700; letter-spacing:.02em; flex:none; }
.tag.sched { background:color-mix(in srgb, var(--label) 18%, transparent); color:var(--label); }
.tag.extra { background:color-mix(in srgb, var(--info) 18%, transparent); color:var(--info); }
.tag.skip { background:color-mix(in srgb, var(--warn) 18%, transparent); color:var(--warn); }
.tag.done { background:color-mix(in srgb, var(--ok) 18%, transparent); color:var(--ok); }
.tag.run { background:color-mix(in srgb, var(--ok) 18%, transparent); color:var(--ok); }
.tag.miss { background:color-mix(in srgb, var(--bad) 14%, transparent); color:var(--bad); }
.day.skipped .dx b span.pn { text-decoration:line-through; color:var(--muted); }
.day.none .dx b { color:var(--muted); font-weight:500; }
.da { display:flex; gap:6px; flex:none; }
.db { display:inline-flex; align-items:center; gap:5px; padding:9px 12px; border-radius:12px; background:var(--card); font-weight:600; font-size:12px; white-space:nowrap; }
.db ha-icon { --mdc-icon-size:16px; }
.db.skipb { color:var(--warn); }
.db.addb { color:var(--info); }
.db.undo { color:var(--label); }
.db.rm { color:var(--bad); }
.db.stopb { background:var(--bad); color:#fff; }
.note { color:var(--muted); font-size:11.5px; margin-top:10px; line-height:1.45; }

/* Manual */
.tabs { display:flex; gap:6px; flex-wrap:wrap; }
.seg { display:flex; background:var(--chip); border-radius:12px; padding:3px; gap:2px; flex-wrap:wrap; }
.seg button { padding:8px 12px; border-radius:9px; font-weight:600; font-size:12px; color:var(--muted); display:inline-flex; align-items:center; gap:5px; }
.seg button ha-icon { --mdc-icon-size:15px; }
.seg button.sel { background:var(--card); color:var(--ink); box-shadow:0 1px 4px rgba(0,0,0,.08); }
.rooms { display:flex; flex-wrap:wrap; gap:8px; margin:12px 0; }
.room { display:inline-flex; align-items:center; gap:6px; padding:10px 14px; border-radius:999px; background:var(--chip); border:1px solid var(--line); font-weight:600; }
.room ha-icon { --mdc-icon-size:16px; color:var(--muted); }
.room.sel { background:var(--on); color:var(--onink); border-color:var(--on); }
.room.sel ha-icon { color:var(--onink); }
.room.now { box-shadow:0 0 0 2px var(--ok); }
.opts { display:flex; flex-wrap:wrap; gap:8px 14px; align-items:center; }
.opt { display:flex; align-items:center; gap:8px; }
.opt > span { font-size:10.5px; letter-spacing:.12em; text-transform:uppercase; color:var(--muted); font-weight:600; }
.go { display:flex; gap:8px; margin-top:14px; flex-wrap:wrap; }
.gob { flex:1; min-width:150px; display:flex; align-items:center; justify-content:center; gap:8px; padding:13px 16px; border-radius:14px; background:var(--on); color:var(--onink); font-weight:700; font-size:14px; }
.gob.alt { background:var(--chip); color:var(--ink); font-weight:600; flex:0 1 auto; }
.gob ha-icon { --mdc-icon-size:20px; }
.link { color:var(--label); font-weight:600; font-size:12px; }

/* Sheet (add a clean / confirm) */
.ov { position:absolute; inset:0; z-index:8; background:rgba(0,0,0,.35); display:flex; align-items:flex-start; justify-content:center; padding:12vh 16px 16px; animation:afade .15s ease-out; }
@keyframes afade { from { opacity:0; } }
.box { width:100%; max-width:440px; background:var(--card); border:1px solid var(--line); border-radius:18px; padding:16px; display:flex; flex-direction:column; gap:10px; box-shadow:0 12px 40px rgba(0,0,0,.25); }
.box h2 { margin:0; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:22px; }
.box p { margin:0; color:var(--muted); font-size:12.5px; line-height:1.45; }
.choice { display:flex; align-items:center; gap:12px; padding:12px; border-radius:14px; background:var(--chip); }
.choice .qi { width:38px; height:38px; border-radius:11px; background:var(--card); display:flex; align-items:center; justify-content:center; color:var(--info); flex:none; }
.choice b { display:block; font-weight:600; font-size:14px; }
.choice small { display:block; color:var(--muted); font-size:12px; }
.bbtns { display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap; }
.bbtns button { padding:10px 14px; border-radius:12px; background:var(--chip); font-weight:600; }
.bbtns .primary { background:var(--on); color:var(--onink); }
.toast { position:absolute; left:50%; bottom:22px; transform:translate(-50%, 20px); background:var(--ink); color:var(--bg);
  padding:10px 18px; border-radius:999px; font-size:13px; font-weight:600; opacity:0; transition:.25s; pointer-events:none; z-index:9; }
.toast.show { opacity:1; transform:translate(-50%, 0); }

@media (max-aspect-ratio: 1/1) {
  .body { grid-template-columns:1fr; overflow-y:auto; scrollbar-width:none; }
  .col { overflow:visible; }
}
/* Phones: one scrolling column, compact header, bigger tap targets. */
@media (max-width: 700px) {
  .wrap { height:calc(100dvh - var(--header-height, 56px)); min-height:0; padding:10px 12px calc(12px + env(safe-area-inset-bottom)); gap:10px; font-size:14px; }
  .top { gap:8px; min-height:0; }
  .title h1 { font-size:24px; }
  .clock, .pill.bat { display:none; }
  .body { display:flex; flex-direction:column; gap:10px; overflow-y:auto; -webkit-overflow-scrolling:touch; }
  .body::-webkit-scrollbar { display:none; }
  .col { display:contents; }
  .card { padding:12px; border-radius:16px; }
  .big { font-size:23px; }
  .cb { padding:12px 4px; }
  .quick { grid-template-columns:1fr 1fr; }
  .qb { padding:10px; gap:8px; align-items:flex-start; }
  .qb b, .qb small { white-space:normal; }
  .seg.modes { display:grid; grid-template-columns:1fr 1fr; }
  .status { order:1; } .sched { order:2; } .quickc { order:3; } .manual { order:4; }
  .sched .hd { flex-wrap:wrap; }
  .day { flex-wrap:wrap; gap:8px 10px; }
  .dx { flex:1 1 170px; }
  .dx b { white-space:normal; flex-wrap:wrap; }
  .dx small { white-space:normal; }
  .da { margin-left:auto; }
  .db { padding:10px 12px; }
  .room { padding:11px 15px; }
  .opts { flex-direction:column; align-items:stretch; }
  .opt { flex-direction:column; align-items:stretch; gap:6px; }
  .seg button { flex:1; justify-content:center; padding:10px 8px; }
  .gob { min-width:0; }
  .ov { padding:10vh 12px 12px; }
  .toast { bottom:calc(18px + env(safe-area-inset-bottom)); max-width:calc(100% - 32px); white-space:normal; text-align:center; }
}
`;

const HTML = `
<div class="wrap">
  <header class="top">
    <div class="title">
      <button class="iconbtn back" title="Home"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
      <div><h1>Robovac</h1><span class="where">–</span></div>
    </div>
    <div class="right">
      <span class="pill state"><ha-icon icon="mdi:robot-vacuum"></ha-icon><span>–</span></span>
      <span class="pill bat"><ha-icon icon="mdi:battery"></ha-icon><span>–</span></span>
      <div class="clock"><b class="time">--:--</b><span>Swipe right for home</span></div>
    </div>
  </header>
  <main class="body">
    <div class="col">
      <section class="card status">
        <div class="hd"><span class="lbl"><ha-icon icon="mdi:robot-vacuum"></ha-icon>Right now</span><span class="lbln mapname"></span></div>
        <div class="st">
          <div class="bot"><ha-icon icon="mdi:robot-vacuum"></ha-icon></div>
          <div class="sttx"><div class="big stbig">–</div><div class="sub2 stsub"></div></div>
        </div>
        <div class="progress">
          <div class="bar"><i></i></div>
          <div class="barlbl"><span class="pl"></span><span class="pr"></span></div>
        </div>
        <div class="ctl">
          <button class="cb primary c-play"><ha-icon icon="mdi:play"></ha-icon><span>Start</span></button>
          <button class="cb stop c-stop"><ha-icon icon="mdi:stop"></ha-icon><span>Stop</span></button>
          <button class="cb c-dock"><ha-icon icon="mdi:home-import-outline"></ha-icon><span>Dock</span></button>
          <button class="cb c-find"><ha-icon icon="mdi:map-marker-radius-outline"></ha-icon><span>Find</span></button>
        </div>
        <div class="facts"></div>
      </section>
      <section class="card quickc">
        <div class="hd"><span class="lbl"><ha-icon icon="mdi:flash"></ha-icon>Quick clean</span><span class="lbln">One tap, starts now</span></div>
        <div class="quick"></div>
      </section>
      <section class="card manual">
        <div class="hd"><span class="lbl"><ha-icon icon="mdi:gesture-tap"></ha-icon>Manual clean</span><div class="tabs"></div></div>
        <div class="rooms"></div>
        <div class="opts">
          <div class="opt"><span>Mode</span><div class="seg modes"></div></div>
          <div class="opt"><span>Route</span><div class="seg routes"></div></div>
          <div class="opt"><span>Passes</span><div class="seg passes"></div></div>
        </div>
        <div class="go">
          <button class="gob go-rooms"><ha-icon icon="mdi:play"></ha-icon><span>Pick rooms</span></button>
          <button class="gob alt go-all"><ha-icon icon="mdi:floor-plan"></ha-icon><span>Whole floor</span></button>
        </div>
      </section>
    </div>
    <div class="col">
      <section class="card sched">
        <div class="hd"><span class="lbl"><ha-icon icon="mdi:calendar-clock"></ha-icon>Schedule</span><span class="lbln">Runs once you leave and arm the alarm</span></div>
        <div class="days"></div>
      </section>
    </div>
  </main>
  <div class="ovhost"></div>
  <div class="toast"></div>
</div>`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter((x) => /^\d{4}-\d{2}-\d{2}/.test(x));
const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

class RobovacPanelCard extends HTMLElement {
  setConfig(config) {
    if (!config.entity) throw new Error('entity is required');
    this._c = {
      home_view: 'home', sun: 'sun.sun', days: 7, extra_window: '07:00–19:00',
      progress: 'input_number.robot_vacuum_daily_progress',
      skipped: 'input_text.robot_vacuum_skipped_dates', extras: 'input_text.robot_vacuum_extra_cleans',
      scheduled_flag: 'input_boolean.robot_vacuum_scheduled_clean_running',
      map_select: null, mode_select: null, plans: {}, weekly: {}, quick: [],
      clean_script: 'script.robot_vacuum_clean_rooms', schedule_script: 'script.robot_vacuum_schedule_edit',
      ...config,
    };
    this._sel = new Set();
    this._mode = 'sweeping';
    this._route = 'standard';
    this._passes = 1;
    try {
      const saved = JSON.parse(localStorage.getItem('robovac-panel-card:manual') || 'null');
      if (saved) { this._mode = saved.mode || this._mode; this._route = saved.route || this._route; this._passes = saved.passes || 1; }
    } catch (e) { /* storage blocked */ }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._root) this._build();
    this._update();
  }

  getCardSize() { return 12; }
  getGridOptions() { return { columns: 'full' }; }
  connectedCallback() { this._timer = setInterval(() => { if (this.$ && this._hass) { this._theme(); this._renderDays(); } }, 30000); }
  disconnectedCallback() { clearInterval(this._timer); }

  get _st() { return this._hass && this._hass.states[this._c.entity]; }
  _state(id) { const s = id && this._hass.states[id]; return s ? s.state : undefined; }

  _build() {
    const r = this._root = this.attachShadow({ mode: 'open' });
    r.innerHTML = `<style>${CSS}</style>${HTML}`;
    const $ = (q) => r.querySelector(q);
    this.$ = { wrap: $('.wrap'), where: $('.where'), time: $('.time'), state: $('.pill.state'), bat: $('.pill.bat'),
      mapname: $('.mapname'), bot: $('.bot'), stbig: $('.stbig'), stsub: $('.stsub'), progress: $('.progress'), bar: $('.bar i'),
      pl: $('.pl'), pr: $('.pr'), play: $('.c-play'), stop: $('.c-stop'), dock: $('.c-dock'), find: $('.c-find'), facts: $('.facts'),
      quick: $('.quick'), days: $('.days'), tabs: $('.tabs'), rooms: $('.rooms'), modes: $('.modes'), routes: $('.routes'),
      passes: $('.passes'), goRooms: $('.go-rooms'), goAll: $('.go-all'), ov: $('.ovhost'), toast: $('.toast') };
    const $$ = this.$;
    $('.back').onclick = () => this._home();
    $$.play.onclick = () => {
      const s = this._st.state;
      if (s === 'cleaning') this._vac('pause');
      else if (s === 'paused') this._vac('start');
      else this._confirm('Clean the whole floor?', `Starts a full clean of the ${this._map() || 'current'} map now.`, 'Start', () => this._wholeFloor());
    };
    $$.stop.onclick = () => this._vac('stop');
    $$.dock.onclick = () => this._vac('return_to_base', 'Sending it home');
    $$.find.onclick = () => this._vac('locate', 'It should be saying hello');
    $$.goRooms.onclick = () => this._cleanSelected();
    $$.goAll.onclick = () => this._confirm('Clean the whole floor?', `Starts a ${this._modeName(this._mode).toLowerCase()} of every room on the ${this._map() || 'current'} map.`, 'Start', () => this._wholeFloor(this._mode));
    let sw = null;
    $$.wrap.addEventListener('touchstart', (e) => { sw = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; }, { passive: true });
    $$.wrap.addEventListener('touchend', (e) => {
      if (!sw || e.target.closest('.ov')) return;
      const dx = e.changedTouches[0].clientX - sw.x, dy = e.changedTouches[0].clientY - sw.y;
      if (dx > 90 && Math.abs(dx) > 2 * Math.abs(dy) && Date.now() - sw.t < 900) this._home();
      sw = null;
    }, { passive: true });
    if (!document.getElementById('home-panel-fonts')) {
      const l = document.createElement('link');
      l.id = 'home-panel-fonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500&family=Inter:wght@400;500;600&display=swap';
      document.head.appendChild(l);
    }
    const s0 = window.__hpSlide;
    if (s0 && Date.now() - s0.t < 1500) { window.__hpSlide = null; $$.wrap.classList.add(`in-${s0.from}`); }
    this._renderOpts();
  }

  _home() {
    const dash = location.pathname.split('/').filter(Boolean)[0] || 'lovelace';
    window.__hpSlide = { from: 'left', t: Date.now() };
    history.pushState(null, '', `/${dash}/${this._c.home_view || 'home'}`);
    window.dispatchEvent(new CustomEvent('location-changed'));
  }

  _theme() {
    let t = null;
    try { t = localStorage.getItem('home-panel-theme'); } catch (e) { /* storage blocked */ }
    const sun = this._hass.states[this._c.sun];
    this.$.wrap.classList.toggle('dark', t ? t === 'dark' : sun?.state === 'below_horizon');
    this.$.time.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }

  _map() { return this._state(this._c.map_select) || (this._st && this._st.attributes.selected_map) || ''; }
  _maps() {
    const sel = this._c.map_select && this._hass.states[this._c.map_select];
    return (sel && sel.attributes.options) || Object.keys((this._st && this._st.attributes.rooms) || {});
  }
  _rooms() { const r = (this._st && this._st.attributes.rooms) || {}; return r[this._map()] || []; }
  _modeName(m) { return (MODES.find((x) => x[0] === m) || [m, m])[1]; }

  _update() {
    const s = this._st;
    this._theme();
    if (!s) { this.$.stbig.textContent = 'Robot not found'; this.$.stsub.textContent = this._c.entity; return; }
    const key = JSON.stringify([s.last_updated, this._state(this._c.progress), this._state(this._c.skipped), this._state(this._c.extras),
      this._state(this._c.scheduled_flag), this._map(), this._busy]);
    if (key === this._key) return;
    this._key = key;
    this._renderStatus();
    this._renderQuick();
    this._renderDays();
    this._renderManual();
  }

  _renderStatus() {
    const s = this._st, a = s.attributes, $ = this.$;
    const st = s.state, running = st === 'cleaning' || st === 'returning';
    const rooms = this._rooms();
    const cur = rooms.find((r) => r.id === a.current_segment);
    const active = (a.active_segments || []).map((id) => (rooms.find((r) => r.id === id) || {}).name).filter(Boolean);
    let big = STATUS[st] || st;
    let sub = '';
    if (a.has_error && a.error && a.error !== 'No error') { big = 'Needs help'; sub = a.error; }
    else if (st === 'cleaning') { big = cur ? `Cleaning the ${cur.name}` : 'Cleaning'; sub = active.length ? `Rooms: ${active.join(', ')}` : (a.cleaning_mode || ''); }
    else if (st === 'docked') {
      big = a.washing ? 'Washing its mop' : a.drying ? 'Drying its mop' : a.charging ? 'Docked · charging' : 'Docked · ready';
      sub = a.drying ? `Drying, ${a.drying_left || 0} min left` : `Last clean: ${a.cleaned_area || 0} m² in ${mins(a.cleaning_time || 0)}`;
    } else if (st === 'returning') sub = 'On its way back to the dock';
    else if (st === 'paused') sub = 'Tap Resume to carry on, or Dock to send it home';
    $.stbig.textContent = big;
    $.stsub.textContent = sub;
    $.bot.classList.toggle('run', st === 'cleaning');
    $.bot.classList.toggle('err', !!a.has_error);
    $.mapname.textContent = this._map() ? `${this._map()} map` : '';
    $.where.textContent = `${STATUS[st] || st}${this._map() ? ` · ${this._map()} map` : ''}`;
    $.state.className = `pill state ${a.has_error ? 'bad' : st === 'cleaning' ? 'ok' : st === 'returning' || st === 'paused' ? 'warn' : ''}`;
    $.state.querySelector('span').textContent = STATUS[st] || st;
    const b = a.battery_level ?? a.battery;
    $.bat.querySelector('span').textContent = b != null ? `${b}%` : '–';
    $.bat.className = `pill bat ${b != null && b < 20 ? 'bad' : ''}`;
    $.bat.querySelector('ha-icon').setAttribute('icon', a.charging ? 'mdi:battery-charging' : b >= 90 ? 'mdi:battery' : `mdi:battery-${Math.max(10, Math.round((b || 0) / 10) * 10)}`);

    const cp = +a.cleaning_progress || 0, day = Math.round(+this._state(this._c.progress) || 0);
    const showLive = running && cp > 0;
    $.progress.hidden = !showLive && !day;
    $.bar.style.width = `${showLive ? cp : day}%`;
    $.pl.textContent = showLive ? `This clean ${cp}%` : "Today's scheduled clean";
    $.pr.textContent = showLive ? (day ? `Today ${day}%` : '') : `${day}% done`;

    const pi = $.play.querySelector('ha-icon'), pt = $.play.querySelector('span');
    if (st === 'cleaning') { pi.setAttribute('icon', 'mdi:pause'); pt.textContent = 'Pause'; }
    else if (st === 'paused') { pi.setAttribute('icon', 'mdi:play'); pt.textContent = 'Resume'; }
    else { pi.setAttribute('icon', 'mdi:play'); pt.textContent = 'Start'; }
    $.stop.disabled = !(running || st === 'paused');
    $.dock.disabled = st === 'docked';

    const fact = (icon, name, v, low) => `<span class="fact ${low ? 'low' : ''}"><ha-icon icon="${icon}"></ha-icon>${name} <b>${v}</b></span>`;
    const care = [['mdi:brush', 'Main brush', a.main_brush_left], ['mdi:fan', 'Side brush', a.side_brush_left],
      ['mdi:air-filter', 'Filter', a.filter_left], ['mdi:eye-outline', 'Sensors', a.sensor_dirty_left]]
      .filter((x) => x[2] != null).map(([i, n, v]) => fact(i, n, `${v}%`, v < 30));
    $.facts.innerHTML = care.join('') + (a.low_water ? fact('mdi:water-alert', 'Water', 'low', true) : '');
  }

  _renderQuick() {
    const q = this._c.quick || [];
    const key = JSON.stringify([q.length, this._busy]);
    if (key === this._qkey) return;
    this._qkey = key;
    this.$.quick.innerHTML = q.map((p, i) => `<button class="qb ${i === 0 ? 'first' : ''} ${this._busy === `q${i}` ? 'busy' : ''}" data-i="${i}">
      <div class="qi"><ha-icon icon="${esc(p.icon || 'mdi:robot-vacuum')}"></ha-icon></div>
      <div><b>${esc(p.name)}</b><small>${esc(p.sub || '')}</small></div></button>`).join('')
      || '<div class="note">Add one-tap cleans under <b>quick:</b> in the card config.</div>';
    this.$.quick.querySelectorAll('.qb').forEach((b) => { b.onclick = () => this._runQuick(q[+b.dataset.i], `q${b.dataset.i}`); });
  }

  async _runQuick(p, tag) {
    if (p.map && this._map() && p.map !== this._map()) {
      return this._confirm(`Switch to the ${p.map} map?`,
        `The robot is on the ${this._map()} map. Only switch if it is actually on the ${p.map} floor, then it will start straight away.`,
        'Switch and start', async () => { await this._selectMap(p.map); this._runQuick({ ...p, map: null }, tag); });
    }
    this._busy = tag; this._update();
    if (p.whole) await this._wholeFloor(p.mode);
    else await this._clean(p.segments || [], p.mode, p.route, p.repeats || 1, p.name);
    setTimeout(() => { this._busy = null; this._key = null; this._update(); }, 1500);
  }

  // ---- schedule ----
  _schedule() {
    const skipped = new Set(list(this._state(this._c.skipped)));
    const extras = {};
    for (const e of list(this._state(this._c.extras))) { const [d, p] = e.split('|'); extras[d] = p || 'vacuum'; }
    const out = [], now = new Date();
    for (let i = 0; i < (this._c.days || 7); i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const id = iso(d), wk = this._c.weekly[DAYS[d.getDay()]];
      const w = typeof wk === 'string' ? { plan: wk } : wk;
      out.push({ d, id, i, weekly: w || null, skipped: skipped.has(id), extra: extras[id] || null });
    }
    return out;
  }

  _plan(k) { return (this._c.plans && this._c.plans[k]) || { name: k }; }

  _renderDays() {
    if (!this.$ || !this._st) return;
    const rows = this._schedule(), st = this._st.state;
    const day = Math.round(+this._state(this._c.progress) || 0);
    const flag = this._state(this._c.scheduled_flag) === 'on';
    const nowHM = new Date().toTimeString().slice(0, 5);
    const html = rows.map((r) => {
      const dname = r.i === 0 ? 'Today' : r.i === 1 ? 'Tomorrow' : r.d.toLocaleDateString('en-GB', { weekday: 'long' });
      const date = r.d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      let cls = '', title, sub, tag = '', acts = '';
      const plan = r.extra || (r.weekly && !r.skipped ? r.weekly.plan : null);
      const p = plan ? this._plan(plan) : null;
      const win = r.extra ? this._c.extra_window : r.weekly && r.weekly.window;
      if (plan) {
        title = `<span class="pn">${esc(p.name)}</span>`;
        sub = `${esc(p.rooms || '')}${win ? ` · ${esc(win)}` : ''}`;
        tag = r.extra ? '<span class="tag extra">One-off</span>' : '<span class="tag sched">Weekly</span>';
        if (r.i === 0 && flag && (st === 'cleaning' || st === 'returning' || st === 'paused')) {
          tag = '<span class="tag run">Running</span>';
          acts = '<button class="db stopb" data-a="stop"><ha-icon icon="mdi:stop"></ha-icon>Stop &amp; dock</button>';
        } else if (r.i === 0 && day >= 100) {
          tag = '<span class="tag done">Done</span>';
        } else if (r.i === 0 && win && nowHM > win.slice(-5) && !day) {
          tag = '<span class="tag miss">Didn\'t run</span>';
        }
        if (!acts && !(r.i === 0 && day >= 100)) {
          acts = r.extra
            ? `<button class="db rm" data-a="remove" data-d="${r.id}"><ha-icon icon="mdi:close"></ha-icon>Remove</button>`
            : `<button class="db skipb" data-a="skip" data-d="${r.id}"><ha-icon icon="mdi:calendar-remove"></ha-icon>Skip</button>`;
        }
        if (r.extra && r.weekly && r.skipped) sub += ' · replaces the skipped weekly clean';
      } else if (r.weekly && r.skipped) {
        cls = 'skipped';
        const wp = this._plan(r.weekly.plan);
        title = `<span class="pn">${esc(wp.name)}</span>`;
        sub = 'Skipped this time';
        tag = '<span class="tag skip">Skipped</span>';
        acts = `<button class="db undo" data-a="unskip" data-d="${r.id}"><ha-icon icon="mdi:undo"></ha-icon>Undo</button>`
          + `<button class="db addb" data-a="add" data-d="${r.id}"><ha-icon icon="mdi:plus"></ha-icon>Other</button>`;
      } else {
        cls = 'none';
        title = 'No clean';
        sub = '';
        acts = `<button class="db addb" data-a="add" data-d="${r.id}"><ha-icon icon="mdi:plus"></ha-icon>Add</button>`;
      }
      return `<div class="day ${cls} ${r.i === 0 ? 'today' : ''}">
        <div class="dt"><small>${esc(r.d.toLocaleDateString('en-GB', { weekday: 'short' }))}</small><b>${r.d.getDate()}</b></div>
        <div class="dx"><b>${title}${tag}</b><small>${esc(dname)} · ${esc(date)}${sub ? ` · ${sub}` : ''}</small></div>
        <div class="da">${acts}</div></div>`;
    }).join('');
    if (html === this._dhtml) return;
    this._dhtml = html;
    this.$.days.innerHTML = html;
    this.$.days.querySelectorAll('.db').forEach((b) => { b.onclick = () => this._dayAction(b.dataset.a, b.dataset.d, b); });
  }

  _dayAction(op, date, btn) {
    if (op === 'stop') return this._vac('return_to_base', 'Stopping and sending it home');
    const when = new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
    if (op === 'add') {
      const plans = Object.entries(this._c.plans || {});
      return this._sheet(`<h2>Add a clean on ${esc(when)}</h2>
        <p>It starts once you leave and arm the alarm (${esc(this._c.extra_window)}), like the weekly cleans.</p>
        ${plans.map(([k, p]) => `<button class="choice" data-plan="${esc(k)}"><div class="qi"><ha-icon icon="${esc(p.icon || 'mdi:robot-vacuum')}"></ha-icon></div>
          <div><b>${esc(p.name)}</b><small>${esc(p.rooms || '')}</small></div></button>`).join('')}
        <div class="bbtns"><button data-x>Cancel</button></div>`, (box) => {
        box.querySelectorAll('[data-plan]').forEach((b) => {
          b.onclick = () => { this._closeSheet(); this._edit('add', date, b.dataset.plan, `Added a ${this._plan(b.dataset.plan).name.toLowerCase()} on ${when}`); };
        });
      });
    }
    const msg = { skip: `Skipped ${when}`, unskip: `${when} is back on`, remove: `Removed the clean on ${when}` }[op];
    btn && btn.classList.add('busy');
    this._edit(op, date, null, msg);
  }

  async _edit(op, date, plan, msg) {
    const [d, n] = this._c.schedule_script.split('.');
    try {
      await this._hass.callService(d, n, { op, date, ...(plan ? { plan } : {}) });
      this._toast(msg);
    } catch (e) { this._toast(`Couldn't change the schedule: ${e.message || e}`); }
  }

  // ---- manual ----
  _renderOpts() {
    const seg = (el, items, cur, set) => {
      el.innerHTML = items.map(([v, n, i]) => `<button class="${v === cur ? 'sel' : ''}" data-v="${v}">${i ? `<ha-icon icon="${i}"></ha-icon>` : ''}${n}</button>`).join('');
      el.querySelectorAll('button').forEach((b) => { b.onclick = () => { set(b.dataset.v); this._saveOpts(); this._renderOpts(); this._renderGo(); }; });
    };
    seg(this.$.modes, MODES, this._mode, (v) => { this._mode = v; });
    seg(this.$.routes, [['standard', 'Standard'], ['quick', 'Quick']], this._route, (v) => { this._route = v; });
    seg(this.$.passes, [['1', '1×'], ['2', '2×'], ['3', '3×']], String(this._passes), (v) => { this._passes = +v; });
  }

  _saveOpts() {
    try { localStorage.setItem('robovac-panel-card:manual', JSON.stringify({ mode: this._mode, route: this._route, passes: this._passes })); } catch (e) { /* storage blocked */ }
  }

  _renderManual() {
    const map = this._map(), maps = this._maps(), a = this._st.attributes;
    if (this._lastMap !== map) { this._sel.clear(); this._lastMap = map; }
    this.$.tabs.innerHTML = maps.length > 1 ? `<div class="seg">${maps.map((m) => `<button class="${m === map ? 'sel' : ''}" data-m="${esc(m)}">${esc(m)}</button>`).join('')}</div>` : '';
    this.$.tabs.querySelectorAll('[data-m]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.m === map) return;
        this._confirm(`Switch to the ${b.dataset.m} map?`, `Only do this when the robot is actually on the ${b.dataset.m} floor – it cleans using whichever map is selected.`,
          'Switch', () => this._selectMap(b.dataset.m));
      };
    });
    const rooms = this._rooms();
    this.$.rooms.innerHTML = rooms.length ? rooms.map((r) => `<button class="room ${this._sel.has(r.id) ? 'sel' : ''} ${this._st.state === 'cleaning' && a.current_segment === r.id ? 'now' : ''}" data-id="${r.id}">
      <ha-icon icon="${esc(r.icon || 'mdi:home-outline')}"></ha-icon>${esc(r.name)}</button>`).join('')
      : '<div class="note">No rooms on this map yet.</div>';
    this.$.rooms.querySelectorAll('.room').forEach((b) => {
      b.onclick = () => { const id = +b.dataset.id; this._sel.has(id) ? this._sel.delete(id) : this._sel.add(id); b.classList.toggle('sel'); this._renderGo(); };
    });
    this._renderGo();
  }

  _renderGo() {
    const n = this._sel.size, t = this.$.goRooms.querySelector('span');
    t.textContent = n ? `${this._modeName(this._mode)} ${n} room${n === 1 ? '' : 's'}` : 'Pick rooms';
    this.$.goRooms.disabled = !n || this._st.state === 'cleaning';
    this.$.goAll.disabled = this._st.state === 'cleaning';
  }

  async _cleanSelected() {
    const rooms = this._rooms(), order = (this._st.attributes.cleaning_sequence || []);
    const ids = [...this._sel].sort((x, y) => (order.indexOf(x) + 1 || 99) - (order.indexOf(y) + 1 || 99));
    const names = ids.map((id) => (rooms.find((r) => r.id === id) || {}).name).filter(Boolean);
    this.$.goRooms.classList.add('busy');
    const ok = await this._clean(ids, this._mode, this._route, this._passes, names.join(', '));
    this.$.goRooms.classList.remove('busy');
    if (ok) { this._sel.clear(); this._renderManual(); }
  }

  async _clean(segments, mode = 'sweeping', route = 'standard', repeats = 1, what = '') {
    if (!segments.length) return false;
    const [d, n] = this._c.clean_script.split('.');
    try {
      await this._hass.callService(d, n, { segments, mode, route, repeats });
      this._toast(`${VERB[mode] || 'Cleaning'}${what ? `: ${what}` : ''}`);
      return true;
    } catch (e) { this._toast(`Couldn't start: ${e.message || e}`); return false; }
  }

  async _wholeFloor(mode) {
    try {
      if (mode && this._c.mode_select) await this._hass.callService('select', 'select_option', { entity_id: this._c.mode_select, option: mode });
      await this._hass.callService('vacuum', 'start', { entity_id: this._c.entity });
      this._toast(`Cleaning the whole ${this._map() || ''} floor`.replace('  ', ' '));
    } catch (e) { this._toast(`Couldn't start: ${e.message || e}`); }
  }

  async _selectMap(m) {
    try {
      await this._hass.callService('select', 'select_option', { entity_id: this._c.map_select, option: m });
      this._toast(`Switched to the ${m} map`);
      for (let i = 0; i < 20 && this._map() !== m; i++) await new Promise((r) => setTimeout(r, 300));
    } catch (e) { this._toast(`Couldn't switch map: ${e.message || e}`); }
  }

  async _vac(service, msg) {
    try {
      await this._hass.callService('vacuum', service, { entity_id: this._c.entity });
      if (msg) this._toast(msg);
    } catch (e) { this._toast(e.message || String(e)); }
  }

  // ---- overlays ----
  _sheet(inner, wire) {
    this.$.ov.innerHTML = `<div class="ov"><div class="box">${inner}</div></div>`;
    const ov = this.$.ov.firstElementChild;
    ov.onclick = (e) => { if (e.target === ov || e.target.closest('[data-x]')) this._closeSheet(); };
    wire && wire(ov.querySelector('.box'));
  }

  _closeSheet() { this.$.ov.innerHTML = ''; }

  _confirm(title, text, yes, fn) {
    this._sheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="bbtns"><button data-x>Cancel</button><button class="primary" data-y>${esc(yes)}</button></div>`,
      (box) => { box.querySelector('[data-y]').onclick = () => { this._closeSheet(); fn(); }; });
  }

  _toast(msg) {
    const t = this.$.toast;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), 3000);
  }
}

if (!customElements.get('robovac-panel-card')) customElements.define('robovac-panel-card', RobovacPanelCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'robovac-panel-card')) {
  window.customCards.push({ type: 'robovac-panel-card', name: 'Robovac panel', description: 'Robot vacuum status, schedule, quick and manual cleans' });
}
console.info(`%c ROBOVAC-PANEL %c ${VERSION} `, 'background:#9a7a52;color:#fff', 'background:#14120f;color:#fff');
