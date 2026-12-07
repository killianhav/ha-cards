/*
 * Spotify Player card – the Kitchen Tablet's Music tab, in the same paper / night style as the home panel cards.
 *
 *   type: custom:spotify-player-card
 *   entity: media_player.spotify_khaverty        # required
 *   sources: [Kitchen, Everywhere, ...]          # speakers to offer (default: all in source_list)
 *   default_source: Kitchen                      # used when nothing is playing
 *   names: { "Killian's Echo": Living room }     # optional display names for speakers (the real name is still used)
 *   script: script.spotify_play_on_alexa         # plays a URI, waking a speaker first
 *   home_view: home                              # back button / swipe right goes here
 *   sun: sun.sun                                 # dark palette after sunset (or the Home tab's day/night override)
 *   plus_entity: media_player.spotifyplus_x      # SpotifyPlus player: enables search, loads the
 *                                                # Liked songs list, starts playback on a named speaker
 *   liked_limit: 50                              # how many of the most recent liked songs to list
 *
 * The shelf lists your Liked songs (not your playlists). Tapping a song plays it within Liked songs,
 * so playback carries on through them; "Shuffle all" shuffles the whole collection. The list is
 * cached in localStorage so it shows straight away on the next load. Needs plus_entity.
 */
const F = { PAUSE: 1, SEEK: 2, VOLUME_SET: 4, PREV: 16, NEXT: 32, PLAY_MEDIA: 512, SELECT_SOURCE: 2048,
  PLAY: 16384, SHUFFLE: 32768, BROWSE: 131072, REPEAT: 262144 };
const CACHE = 'spotify-player-card:liked';
try { localStorage.removeItem('spotify-player-card:library'); } catch (e) { /* old playlist cache */ }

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
.wrap.in-left { animation:inl .28s ease-out; } .wrap.in-right { animation:inr .28s ease-out; }
@keyframes inl { from { transform:translateX(-40px); opacity:0; } } @keyframes inr { from { transform:translateX(40px); opacity:0; } }
button { font:inherit; color:inherit; background:none; border:0; padding:0; cursor:pointer; text-align:left; -webkit-tap-highlight-color:transparent; }
button:active { transform:scale(.96); }
button[disabled] { opacity:.35; pointer-events:none; }
svg { width:16px; height:16px; fill:currentColor; flex:none; }
ha-icon { --mdc-icon-size:18px; display:inline-flex; }
.top { display:flex; align-items:center; justify-content:space-between; gap:20px; min-height:52px; }
.title { display:flex; align-items:center; gap:12px; min-width:0; }
.title h1 { margin:0; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:28px; letter-spacing:-.5px; line-height:1; }
.title span { font-size:11px; color:var(--muted); }
.right { display:flex; align-items:center; gap:14px; }
.clock { text-align:right; line-height:1; }
.clock b { display:block; font-family:Fraunces, Georgia, serif; font-weight:400; font-size:30px; letter-spacing:-.5px; }
.clock span { font-size:11px; color:var(--muted); }
.iconbtn { width:34px; height:34px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:var(--card); border:1px solid var(--line); flex:none; }
.pill { display:inline-flex; align-items:center; gap:6px; padding:7px 14px; border-radius:999px; font-size:12px; font-weight:600; background:var(--card); border:1px solid var(--line); white-space:nowrap; }
.pill .dot { width:7px; height:7px; border-radius:50%; background:var(--ok); }
.playing .pill .dot { animation:pulse 1.6s infinite; }
@keyframes pulse { 50% { box-shadow:0 0 0 4px rgba(79,138,75,.2); } }
.card { background:var(--card); border:1px solid var(--line); border-radius:18px; padding:12px 14px; min-height:0; overflow:hidden;
  box-shadow:0 1px 0 rgba(255,255,255,.4) inset, 0 6px 20px rgba(60,40,10,.05); transition:background .6s; }
.hd { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; gap:8px; }
.lbl { display:flex; align-items:center; gap:7px; font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; color:var(--label); font-weight:600; }
.lbl ha-icon { --mdc-icon-size:15px; }
.lbln { letter-spacing:0; text-transform:none; color:var(--ink); font-weight:500; font-size:12px; }

.body { flex:1; min-height:0; display:grid; grid-template-columns:minmax(330px, 34%) 1fr; gap:12px; }
.now { display:flex; flex-direction:column; justify-content:center; gap:6px; padding:18px 20px; border-radius:22px; }
.art { width:min(100%, calc(100vh - 430px)); aspect-ratio:1; align-self:center; border-radius:16px; overflow:hidden; background:var(--chip) center/cover no-repeat;
  display:flex; align-items:center; justify-content:center; color:var(--muted); margin-bottom:8px; box-shadow:0 10px 30px rgba(60,40,10,.15); }
.art ha-icon { --mdc-icon-size:64px; }
.art.has-img ha-icon { display:none; }
.mtitle { font-family:Fraunces, Georgia, serif; font-weight:400; font-size:24px; line-height:1.15; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.artist { color:var(--muted); font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.track { height:22px; display:flex; align-items:center; cursor:pointer; margin-top:4px; }
.rail { position:relative; width:100%; height:4px; border-radius:2px; background:var(--chip); }
.fill { position:absolute; inset:0 auto 0 0; border-radius:2px; background:var(--label); width:0; }
.knob { position:absolute; top:50%; width:12px; height:12px; margin:-6px 0 0 -6px; border-radius:50%; background:var(--label); left:0; }
.times { display:flex; justify-content:space-between; font-size:11px; color:var(--muted); font-variant-numeric:tabular-nums; margin-top:-2px; }
.controls { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:6px; }
.controls .iconbtn { width:44px; height:44px; } .controls .iconbtn ha-icon { --mdc-icon-size:22px; }
.controls .iconbtn.sel { color:var(--label); border-color:var(--label); }
.controls .iconbtn.big { width:62px; height:62px; background:var(--on); color:var(--onink); border-color:var(--on); }
.controls .iconbtn.big ha-icon { --mdc-icon-size:30px; }
.vol { display:flex; align-items:center; gap:10px; color:var(--muted); margin-top:8px; }
.vol b { min-width:34px; text-align:right; font-weight:600; color:var(--ink); font-variant-numeric:tabular-nums; font-size:12px; }
.sl { -webkit-appearance:none; appearance:none; flex:1; height:22px; border-radius:11px; margin:0; outline:none; touch-action:none;
  background:linear-gradient(90deg, var(--on) 0 var(--p,50%), color-mix(in srgb, var(--ink) 10%, transparent) var(--p,50%) 100%); }
.sl::-webkit-slider-thumb { -webkit-appearance:none; width:22px; height:22px; border-radius:50%; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,.25); }
.sl::-moz-range-thumb { width:22px; height:22px; border:0; border-radius:50%; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,.25); }
.sl:disabled { opacity:.4; }

.side { min-height:0; display:flex; flex-direction:column; gap:12px; }
.devices { display:flex; flex-wrap:wrap; gap:8px; }
.spk { padding:10px 16px; border-radius:999px; background:var(--chip); border:1px solid var(--line); font-weight:600; display:inline-flex; align-items:center; gap:6px; }
.spk ha-icon { --mdc-icon-size:16px; color:var(--muted); }
.spk.sel { background:var(--on); color:var(--onink); border-color:var(--on); }
.spk.sel ha-icon { color:var(--onink); }
.spk.wait { animation:blink 1s infinite; }
@keyframes blink { 50% { opacity:.5 } }
.lists { flex:1; display:flex; flex-direction:column; }
.tiles { flex:1; min-height:0; overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fill, minmax(118px, 1fr)); gap:12px; align-content:start; scrollbar-width:none; }
.tiles::-webkit-scrollbar { display:none; }
.tile { display:flex; flex-direction:column; gap:6px; font-weight:600; font-size:12px; min-width:0; }
.tile .img { width:100%; aspect-ratio:1; border-radius:12px; background:var(--chip) center/cover; display:flex; align-items:center; justify-content:center; color:var(--muted); --mdc-icon-size:36px; }
.tile .nm { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tile .sub { color:var(--muted); font-weight:500; font-size:11px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-top:-4px; }
.tile.round .img { border-radius:50%; }
.tile.wait .img, .song.wait { animation:blink 1s infinite; }
.liked { flex:1; min-height:0; overflow-y:auto; scrollbar-width:none; }
.liked::-webkit-scrollbar { display:none; }
.shufall { display:inline-flex; align-items:center; gap:6px; padding:7px 14px; border-radius:999px; background:var(--on); color:var(--onink); font-weight:600; font-size:12px; }
.shufall ha-icon { --mdc-icon-size:16px; }
.shufall.wait { animation:blink 1s infinite; }
.empty { color:var(--muted); font-size:13px; padding:12px 0; grid-column:1 / -1; }

.overlay { position:absolute; inset:0; z-index:4; background:var(--bg); padding:14px 16px 16px; display:none; flex-direction:column; gap:12px; animation:afade .2s ease-out; }
.overlay.open { display:flex; }
@keyframes afade { from { opacity:0; } }
.sbox { flex:1; display:flex; align-items:center; gap:10px; background:var(--card); border:1px solid var(--line); border-radius:999px; padding:0 18px; height:52px; color:var(--muted); }
.sbox ha-icon { --mdc-icon-size:22px; }
.sbox input { all:unset; flex:1; font-size:18px; font-weight:500; color:var(--ink); }
.sbox input::placeholder { color:var(--muted); }
.results { flex:1; min-height:0; overflow-y:auto; scrollbar-width:none; display:flex; flex-direction:column; gap:12px; }
.results::-webkit-scrollbar { display:none; }
.results .card { flex:none; overflow:visible; }
.results .tiles { overflow:visible; grid-template-columns:repeat(auto-fill, minmax(120px, 1fr)); }
.songs { display:grid; grid-template-columns:1fr 1fr; gap:2px 16px; }
.song { display:flex; align-items:center; gap:12px; padding:6px; border-radius:10px; min-width:0; }
.song:active { background:var(--chip); }
.song .th { width:46px; height:46px; border-radius:8px; background:var(--chip) center/cover; flex:none; }
.song .tx { min-width:0; flex:1; display:flex; flex-direction:column; gap:2px; }
.song .t1 { font-size:14px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.song .t2 { font-size:12px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.song .tm { font-size:12px; color:var(--muted); font-variant-numeric:tabular-nums; }
.hint { color:var(--muted); font-size:14px; padding:24px 4px; }
.toast { position:absolute; left:50%; bottom:22px; transform:translate(-50%, 20px); background:var(--ink); color:var(--bg);
  padding:10px 18px; border-radius:999px; font-size:13px; font-weight:600; opacity:0; transition:.25s; pointer-events:none; z-index:5; }
.toast.show { opacity:1; transform:translate(-50%, 0); }
@media (max-aspect-ratio: 1/1) {
  .body { grid-template-columns:1fr; grid-template-rows:auto 1fr; }
  .art { width:min(52vw, 34vh); }
  .songs { grid-template-columns:1fr; }
}
/* Phones: one scrolling column, compact top bar, bigger tap targets. */
@media (max-width: 700px) {
  .wrap { height:calc(100dvh - var(--header-height, 56px)); min-height:0; padding:10px 12px calc(12px + env(safe-area-inset-bottom)); gap:10px; font-size:14px; }
  .top { gap:8px; min-height:0; }
  .title h1 { font-size:24px; }
  .clock { display:none; }
  .body { display:flex; flex-direction:column; gap:10px; overflow-y:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .body::-webkit-scrollbar { display:none; }
  .card { flex:none; overflow:visible; border-radius:16px; }
  .now { padding:14px 16px; }
  .art { width:min(72vw, 320px); }
  .mtitle { font-size:22px; }
  .controls .iconbtn { width:48px; height:48px; }
  .controls .iconbtn.big { width:66px; height:66px; }
  .side { display:contents; }
  .lists { flex:none; }
  .liked { overflow:visible; }
  .songs { grid-template-columns:1fr; }
  .song .th { width:44px; height:44px; }
  .spk { padding:12px 16px; }
  .overlay { padding:10px 12px calc(12px + env(safe-area-inset-bottom)); }
  .overlay .top { flex-wrap:wrap; }
  .overlay .sbox { flex:1 1 100%; height:48px; }
  .results .tiles { grid-template-columns:repeat(auto-fill, minmax(104px, 1fr)); }
  .toast { bottom:calc(18px + env(safe-area-inset-bottom)); max-width:calc(100% - 32px); white-space:normal; text-align:center; }
}
`;

const HTML = `
<div class="wrap">
  <header class="top">
    <div class="title">
      <button class="iconbtn back" title="Home"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
      <div><h1>Music</h1><span class="where">Nothing playing</span></div>
    </div>
    <div class="right">
      <button class="pill searchbtn" hidden><ha-icon icon="mdi:magnify"></ha-icon>Search</button>
      <div class="clock"><b class="time">--:--</b><span>Swipe right for home</span></div>
    </div>
  </header>
  <main class="body">
    <section class="card now">
      <div class="art"><ha-icon icon="mdi:music-note"></ha-icon></div>
      <div class="mtitle">Nothing playing</div>
      <div class="artist">Pick a speaker, then a song</div>
      <div class="track"><div class="rail"><div class="fill"></div><div class="knob"></div></div></div>
      <div class="times"><span class="pos">0:00</span><span class="dur">0:00</span></div>
      <div class="controls">
        <button class="iconbtn shuffle" title="Shuffle"><ha-icon icon="mdi:shuffle-variant"></ha-icon></button>
        <button class="iconbtn prev" title="Previous"><ha-icon icon="mdi:skip-previous"></ha-icon></button>
        <button class="iconbtn big play" title="Play"><ha-icon icon="mdi:play"></ha-icon></button>
        <button class="iconbtn next" title="Next"><ha-icon icon="mdi:skip-next"></ha-icon></button>
        <button class="iconbtn repeat" title="Repeat"><ha-icon icon="mdi:repeat"></ha-icon></button>
      </div>
      <div class="vol"><ha-icon icon="mdi:volume-high"></ha-icon><input class="sl volume" type="range" min="0" max="100" step="1"><b class="vv">–</b></div>
    </section>
    <div class="side">
      <section class="card">
        <div class="hd"><span class="lbl"><ha-icon icon="mdi:speaker"></ha-icon>Play on</span></div>
        <div class="devices"></div>
      </section>
      <section class="card lists">
        <div class="hd"><span class="lbl"><ha-icon icon="mdi:heart"></ha-icon>Liked songs <span class="lbln count"></span></span>
          <button class="shufall" hidden><ha-icon icon="mdi:shuffle-variant"></ha-icon>Shuffle all</button></div>
        <div class="liked shelf"></div>
      </section>
    </div>
  </main>
  <div class="overlay">
    <header class="top">
      <div class="title"><button class="iconbtn close" title="Back"><ha-icon icon="mdi:chevron-left"></ha-icon></button><h1>Search</h1></div>
      <label class="sbox"><ha-icon icon="mdi:magnify"></ha-icon>
        <input class="q" type="search" placeholder="Songs, artists, albums or playlists" autocomplete="off" enterkeyhint="search"></label>
    </header>
    <div class="results"><div class="hint">Search for songs, artists, albums or playlists.</div></div>
  </div>
  <div class="toast"></div>
</div>`;

const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, '0')}`; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uriOf = (id) => (String(id).match(/spotify:(playlist|album|artist|track|show|episode):[A-Za-z0-9]+/) || [id])[0];

class SpotifyPlayerCard extends HTMLElement {
  setConfig(config) {
    if (!config.entity) throw new Error('entity is required');
    this._c = { default_source: null, script: 'script.spotify_play_on_alexa', plus_entity: null, liked_limit: 50, ...config };
    this._lib = null;
    try { this._lib = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) { /* storage blocked */ }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._root) this._build();
    this._update();
  }

  getCardSize() { return 12; }
  getGridOptions() { return { columns: 'full' }; }

  connectedCallback() { this._timer = setInterval(() => { this._progress(); if (this.$ && this._hass) this._theme(); }, 1000); }
  disconnectedCallback() { clearInterval(this._timer); }

  get _st() { return this._hass && this._hass.states[this._c.entity]; }
  _has(bit) { const s = this._st; return !!s && ((s.attributes.supported_features || 0) & bit) === bit; }
  _active() { const s = this._st; return !!s && ['playing', 'paused', 'buffering'].includes(s.state); }

  _build() {
    const r = this._root = this.attachShadow({ mode: 'open' });
    r.innerHTML = `<style>${CSS}</style>${HTML}`;
    const $ = (q) => r.querySelector(q);
    this.$ = { wrap: $('.wrap'), art: $('.art'), where: $('.where'), title: $('.mtitle'), artist: $('.artist'), time: $('.time'),
      back: $('.back'), vv: $('.vv'), count: $('.count'),
      pos: $('.pos'), dur: $('.dur'), track: $('.track'), fill: $('.fill'), knob: $('.knob'), play: $('.play'),
      prev: $('.prev'), next: $('.next'), shuffle: $('.shuffle'), repeat: $('.repeat'), vol: $('.volume'),
      devices: $('.devices'), tiles: $('.shelf'), toast: $('.toast'), searchbtn: $('.searchbtn'), shufall: $('.shufall'),
      overlay: $('.overlay'), q: $('.q'), results: $('.results'), close: $('.close') };
    const $$ = this.$;
    $$.play.onclick = () => this._playPause();
    $$.prev.onclick = () => this._svc('media_previous_track');
    $$.next.onclick = () => this._svc('media_next_track');
    $$.shuffle.onclick = () => this._svc('shuffle_set', { shuffle: !this._st.attributes.shuffle });
    $$.repeat.onclick = () => {
      const order = ['off', 'all', 'one'];
      const cur = order.indexOf(this._st.attributes.repeat || 'off');
      this._svc('repeat_set', { repeat: order[(cur + 1) % 3] });
    };
    $$.vol.oninput = () => { this._dragVol = true; $$.vol.style.setProperty('--p', `${$$.vol.value}%`); $$.vv.textContent = `${$$.vol.value}%`; };
    $$.vol.onchange = () => { this._dragVol = false; this._svc('volume_set', { volume_level: $$.vol.value / 100 }); };
    $$.track.onclick = (e) => {
      const a = this._st && this._st.attributes;
      if (!a || !a.media_duration || !this._has(F.SEEK)) return;
      const b = $$.track.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
      this._seekTo = { pos: p * a.media_duration, at: Date.now() };
      this._progress();
      this._svc('media_seek', { seek_position: Math.round(p * a.media_duration) });
    };
    $$.back.onclick = () => this._home();
    let sw = null;
    $$.wrap.addEventListener('touchstart', (e) => { sw = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; }, { passive: true });
    $$.wrap.addEventListener('touchend', (e) => {
      if (!sw || e.target.closest('input, .overlay')) return;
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
    $$.searchbtn.hidden = !this._c.plus_entity;
    $$.shufall.hidden = !this._c.plus_entity;
    $$.shufall.onclick = () => this._shuffleLiked();
    $$.searchbtn.onclick = () => { $$.overlay.classList.add('open'); setTimeout(() => $$.q.focus(), 50); };
    $$.close.onclick = () => { $$.overlay.classList.remove('open'); $$.q.blur(); };
    $$.q.oninput = () => { clearTimeout(this._qt); this._qt = setTimeout(() => this._search(), 450); };
    $$.q.onkeydown = (e) => { if (e.key === 'Enter') { clearTimeout(this._qt); this._search(); $$.q.blur(); } };
    this._renderTiles();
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
    const sun = this._hass.states[this._c.sun || 'sun.sun'];
    this.$.wrap.classList.toggle('dark', t ? t === 'dark' : sun?.state === 'below_horizon');
    this.$.time.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }

  _update() {
    const s = this._st, $ = this.$;
    this._theme();
    if (!s) { $.title.textContent = 'Spotify not found'; $.artist.textContent = this._c.entity; return; }
    const a = s.attributes, active = this._active();
    $.wrap.classList.toggle('playing', s.state === 'playing');

    const pic = active && a.entity_picture ? (this._hass.hassUrl ? this._hass.hassUrl(a.entity_picture) : a.entity_picture) : '';
    if (pic !== this._pic) {
      this._pic = pic;
      $.art.style.backgroundImage = pic ? `url("${pic}")` : '';
      $.art.classList.toggle('has-img', !!pic);
    }
    $.title.textContent = active ? (a.media_title || 'Spotify') : 'Nothing playing';
    $.artist.textContent = active ? [a.media_artist, a.media_album_name].filter(Boolean).join(' • ')
      : 'Pick a speaker, then tap play or a song';
    $.where.textContent = active && a.source ? `${s.state === 'playing' ? 'Playing' : 'Paused'} on ${this._name(a.source)}` : 'Nothing playing';

    $.play.querySelector('ha-icon').setAttribute('icon', s.state === 'playing' ? 'mdi:pause' : 'mdi:play');
    $.prev.disabled = !this._has(F.PREV);
    $.next.disabled = !this._has(F.NEXT);
    $.shuffle.disabled = !this._has(F.SHUFFLE);
    $.repeat.disabled = !this._has(F.REPEAT);
    $.shuffle.classList.toggle('sel', !!a.shuffle);
    $.repeat.classList.toggle('sel', !!a.repeat && a.repeat !== 'off');
    $.repeat.querySelector('ha-icon').setAttribute('icon', a.repeat === 'one' ? 'mdi:repeat-once' : 'mdi:repeat');

    $.vol.disabled = !this._has(F.VOLUME_SET);
    if (!this._dragVol && a.volume_level != null) {
      const v = Math.round(a.volume_level * 100);
      $.vol.value = v; $.vol.style.setProperty('--p', `${v}%`); $.vv.textContent = `${v}%`;
    }
    if (this._lastUpdated !== s.last_updated) { this._lastUpdated = s.last_updated; this._seekTo = null; }
    this._progress();
    this._renderDevices();
    if (!this._loading && !this._libFresh && this._c.plus_entity) this._loadLibrary();
  }

  _position() {
    const a = this._st.attributes;
    if (this._seekTo) return this._seekTo.pos + (this._st.state === 'playing' ? (Date.now() - this._seekTo.at) / 1000 : 0);
    let p = a.media_position || 0;
    if (this._st.state === 'playing' && a.media_position_updated_at) p += (Date.now() - Date.parse(a.media_position_updated_at)) / 1000;
    return Math.min(p, a.media_duration || p);
  }

  _progress() {
    if (!this.$ || !this._st) return;
    const a = this._st.attributes, dur = this._active() ? a.media_duration || 0 : 0;
    const pos = dur ? this._position() : 0, pct = dur ? (pos / dur) * 100 : 0;
    this.$.fill.style.width = `${pct}%`; this.$.knob.style.left = `${pct}%`;
    this.$.knob.style.display = dur ? '' : 'none';
    this.$.pos.textContent = fmt(pos); this.$.dur.textContent = fmt(dur);
  }

  _speakers() {
    const list = (this._st && this._st.attributes.source_list) || [];
    return this._c.sources ? this._c.sources.filter((x) => !list.length || list.includes(x)) : list;
  }

  _renderDevices() {
    const cur = this._active() ? this._st.attributes.source : null;
    const sel = this._pending || cur;
    const key = JSON.stringify([this._speakers(), sel, this._pending]);
    if (key === this._devKey) return;
    this._devKey = key;
    this.$.devices.innerHTML = this._speakers().map((n) =>
      `<button class="spk ${n === sel ? 'sel' : ''} ${n === this._pending && n !== cur ? 'wait' : ''}" data-n="${esc(n)}">
        <ha-icon icon="${/everywhere|group/i.test(n) ? 'mdi:speaker-multiple' : /show/i.test(n) ? 'mdi:tablet' : /echo|dot/i.test(n) ? 'mdi:speaker' : 'mdi:speaker-wireless'}"></ha-icon>${esc(this._name(n))}</button>`).join('');
    this.$.devices.querySelectorAll('.spk').forEach((b) => { b.onclick = () => this._pickSpeaker(b.dataset.n); });
  }

  async _pickSpeaker(name) {
    this._pending = name; this._renderDevices();
    if (this._active() || this._has(F.SELECT_SOURCE)) {
      await this._svc('select_source', { source: name });
    }
    setTimeout(() => { if (this._active() && this._st.attributes.source === name) { this._pending = null; this._renderDevices(); } }, 4000);
  }

  _name(n) { return (this._c.names && this._c.names[n]) || n; }

  _target() { return this._pending || (this._active() && this._st.attributes.source) || this._c.default_source || this._speakers()[0]; }

  async _playPause() {
    const s = this._st;
    if (s.state === 'playing') return this._svc('media_pause');
    if (this._has(F.PLAY)) return this._svc('media_play');
    // Nothing active: wake a speaker first, then resume.
    const target = this._target();
    if (!target) return this._toast('Pick a speaker first');
    this._toast(`Starting on ${this._name(target)}…`);
    if (this._c.plus_entity) {
      return this._plus('player_transfer_playback', { device_id: target, play: true, force_activate_device: false });
    }
    await this._svc('select_source', { source: target });
    for (let i = 0; i < 40 && !this._has(F.PLAY) && !this._has(F.PAUSE); i++) await sleep(500);
    if (this._st.state !== 'playing' && this._has(F.PLAY)) this._svc('media_play');
  }

  async _playUri(item, tile) {
    const speaker = this._target();
    tile && tile.classList.add('wait');
    this._toast(`Playing ${item.name}${speaker ? ` on ${this._name(speaker)}` : ''}…`);
    try {
      const uri = uriOf(item.uri);
      if (this._c.plus_entity) {
        const dev = speaker ? { device_id: speaker } : {};
        if (/^spotify:track:/.test(uri) && item.context) {
          try {
            await this._plus('player_media_play_context', { context_uri: item.context, offset_uri: uri, ...dev }, true);
          } catch (e) { // context refused (e.g. Liked songs): just play the song
            await this._plus('player_media_play_tracks', { uris: uri, ...dev }, true);
          }
        } else if (/^spotify:(track|episode):/.test(uri)) {
          await this._plus('player_media_play_tracks', { uris: uri, ...dev }, true);
        } else {
          await this._plus('player_media_play_context', { context_uri: uri, ...dev }, true);
        }
      } else {
        const [d, n] = this._c.script.split('.');
        await this._hass.callService(d, n, { uri, media_type: 'playlist', ...(speaker ? { speaker } : {}) });
      }
    } catch (e) { this._toast(`Couldn't start: ${e.message || e}`); }
    tile && tile.classList.remove('wait');
  }

  // SpotifyPlus action; with resp=true, returns the action's response data.
  async _plus(service, data, raise = false) {
    try {
      const r = await this._hass.callWS({ type: 'call_service', domain: 'spotifyplus', service,
        service_data: { entity_id: this._c.plus_entity, ...data }, return_response: /^(get_|search_)/.test(service) });
      return r && r.response;
    } catch (e) {
      if (raise) throw e;
      this._toast(e.message || String(e));
      return null;
    }
  }

  async _search() {
    const q = this.$.q.value.trim(), out = this.$.results;
    if (q.length < 2) { out.innerHTML = '<div class="hint">Search for songs, artists, albums or playlists.</div>'; return; }
    const seq = (this._seq = (this._seq || 0) + 1);
    out.style.opacity = '.5';
    let res;
    try {
      res = await this._plus('search_all', { criteria: q, criteria_type: 'track,artist,album,playlist', limit_total: 12 }, true);
    } catch (e) { out.style.opacity = ''; out.innerHTML = `<div class="hint">Search failed: ${esc(e.message || e)}</div>`; return; }
    if (seq !== this._seq) return; // a newer search is running
    out.style.opacity = '';
    const r = (res && res.result) || {};
    const items = (k) => ((r[k] && r[k].items) || []).filter(Boolean);
    const img = (x) => x.image_url || (x.images && x.images[0] && x.images[0].url) || (x.album && x.album.image_url) || '';
    const names = (a) => (a || []).map((x) => x.name).join(', ');
    const tracks = items('tracks').map((t) => ({ name: t.name, uri: t.uri, image: img(t), sub: names(t.artists),
      dur: fmt((t.duration_ms || 0) / 1000), context: t.album && t.album.uri }));
    const groups = [
      ['Artists', items('artists').map((a) => ({ name: a.name, uri: a.uri, image: img(a), sub: 'Artist', round: true }))],
      ['Albums', items('albums').map((a) => ({ name: a.name, uri: a.uri, image: img(a), sub: `${(a.release_date || '').slice(0, 4)} • ${names(a.artists)}` }))],
      ['Playlists', items('playlists').map((p) => ({ name: p.name, uri: p.uri, image: img(p), sub: p.owner ? `By ${p.owner.display_name}` : '' }))],
    ];
    const all = [];
    const add = (x) => (all.push(x), all.length - 1);
    let html = '';
    if (tracks.length) {
      html += '<section class="card"><div class="hd"><span class="lbl"><ha-icon icon="mdi:music-note"></ha-icon>Songs</span></div><div class="songs">' + tracks.slice(0, 8).map((t) => `<button class="song" data-i="${add(t)}">
        <div class="th" style="${t.image ? `background-image:url('${esc(t.image)}')` : ''}"></div>
        <div class="tx"><div class="t1">${esc(t.name)}</div><div class="t2">${esc(t.sub)}</div></div>
        <div class="tm">${t.dur}</div></button>`).join('') + '</div></section>';
    }
    for (const [title, list] of groups) {
      if (!list.length) continue;
      html += `<section class="card"><div class="hd"><span class="lbl">${title}</span></div><div class="tiles">` + list.map((x) => `<button class="tile ${x.round ? 'round' : ''}" data-i="${add(x)}">
        <div class="img" style="${x.image ? `background-image:url('${esc(x.image)}')` : ''}">${x.image ? '' : '<ha-icon icon="mdi:music"></ha-icon>'}</div>
        <div class="nm">${esc(x.name)}</div><div class="sub">${esc(x.sub)}</div></button>`).join('') + '</div></section>';
    }
    out.innerHTML = html || `<div class="hint">Nothing found for “${esc(q)}”.</div>`;
    out.querySelectorAll('[data-i]').forEach((b) => {
      b.onclick = async () => {
        await this._playUri(all[+b.dataset.i], b);
        this.$.overlay.classList.remove('open');
      };
    });
  }

  // Liked songs (most recently added first). Each track plays within the Liked songs collection.
  async _loadLibrary() {
    this._loading = true;
    try {
      const res = await this._plus('get_track_favorites', { limit_total: this._c.liked_limit }, true);
      const list = res && res.result && res.result.items;
      if (list) {
        const user = res.user_profile && res.user_profile.uri;
        const context = user ? `${user}:collection` : null;
        const img = (t) => (t.album && (t.album.image_url || (t.album.images && t.album.images.length && t.album.images[t.album.images.length > 1 ? 1 : 0].url))) || t.image_url || '';
        this._lib = {
          total: res.result.total || list.length,
          items: list.map((x) => x && (x.track || x)).filter((t) => t && t.uri && !t.is_local)
            .map((t) => ({ name: t.name, uri: t.uri, image: img(t), sub: (t.artists || []).map((a) => a.name).join(', '),
              dur: fmt((t.duration_ms || 0) / 1000), context })),
        };
        try { localStorage.setItem(CACHE, JSON.stringify(this._lib)); } catch (e) { /* storage blocked */ }
        this._renderTiles();
      }
    } catch (e) { /* don't hammer; retried on next page load */ }
    this._libFresh = true;
    this._loading = false;
  }

  async _shuffleLiked() {
    const speaker = this._target(), b = this.$.shufall;
    b.classList.add('wait');
    this._toast(`Shuffling liked songs${speaker ? ` on ${this._name(speaker)}` : ''}…`);
    try {
      await this._plus('player_media_play_track_favorites', { shuffle: true, limit_total: 200, ...(speaker ? { device_id: speaker } : {}) }, true);
    } catch (e) { this._toast(`Couldn't start: ${e.message || e}`); }
    b.classList.remove('wait');
  }

  _renderTiles() {
    const lib = this._lib && Array.isArray(this._lib.items) ? this._lib : { total: 0, items: [] };
    const items = lib.items, t = this.$.tiles;
    this.$.count.textContent = lib.total ? `· ${lib.total}` : '';
    if (!items.length) {
      t.innerHTML = `<div class="empty">${this._c.plus_entity ? 'Your liked songs show up here once Spotify has loaded them.' : 'Liked songs need the SpotifyPlus player (plus_entity).'}</div>`;
      return;
    }
    t.innerHTML = '<div class="songs">' + items.map((s, i) => `<button class="song" data-i="${i}">
      <div class="th" style="${s.image ? `background-image:url('${esc(s.image)}')` : ''}"></div>
      <div class="tx"><div class="t1">${esc(s.name)}</div><div class="t2">${esc(s.sub)}</div></div>
      <div class="tm">${esc(s.dur)}</div></button>`).join('') + '</div>';
    t.querySelectorAll('.song').forEach((b) => { b.onclick = () => this._playUri(items[+b.dataset.i], b); });
  }

  async _svc(service, data = {}) {
    try {
      await this._hass.callService('media_player', service, { entity_id: this._c.entity, ...data });
    } catch (e) {
      this._toast(e.message || String(e));
    }
  }

  _toast(msg) {
    const t = this.$.toast;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), 3000);
  }
}

if (!customElements.get('spotify-player-card')) customElements.define('spotify-player-card', SpotifyPlayerCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'spotify-player-card')) {
  window.customCards.push({ type: 'spotify-player-card', name: 'Spotify Player', description: 'Full-screen Spotify-style player' });
}
