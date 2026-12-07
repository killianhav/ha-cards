# Home panel card

A one-screen wall-tablet home page for Home Assistant (designed for the kitchen Galaxy Tab A9+,
1280 × 800 CSS px in landscape). Cream "paper" cards with serif numerals in the day; switches to a
dark palette after sunset (tap the half-moon button to override).

- **Top bar** – word of the day, who's home, a **Guests** toggle (`input_boolean.guest_mode`, highlighted when on), an *All clear* / *x open* / *Armed* status pill, clock.
- **People pop-over** – tap the avatars for who's home (tap a person for their details) and two bedroom switches: **Sleep mode** (`input_boolean.bedroom_sleep_mode`, the bed light only gives a short dim glow when someone comes upstairs) and **Pause motion light** (`input_boolean.bedroom_motion_light_paused`, motion never turns it on; cleared at noon). A small moon (sleep) or pause mark (paused) shows beside the avatars while either is on. Closes itself after a minute.
- **To do** – everything that needs doing, collected from the other tabs, most urgent first (red edge =
  overdue or today). Tap a row to open its tab; the tick does the same thing as that tab's button and
  shows an *Undo* strip for 8 seconds.
  - **Bins** (`calendar.bins`) the evening before and on the day; the tick stores the collection in
    `input_datetime.bins_put_out`. A footer shows the next collection after that.
  - **Plants** due water, feed or mowing (*Water now / today*, *Mow now / today*, *Feed due* on the
    plant's care sensor); the tick runs that plant's own Watered / Fed / Both / Mowed button.
  - **Robovac**: a weekly or one-off clean planned today that hasn't run; the tick (*floors are clear*)
    hides it for the day, **Skip** skips it through `script.robot_vacuum_schedule_edit`.
  - **Contracts** ending within `todo_contract_days` (30), or ended in the last 30 days; the tick
    (*sorted*) hides that end date's reminder.
  - **Jobs**: open items in `todo.home_jobs`; the tick completes them.

  Plants, contracts and the robovac plan are read from the `plants-panel-card`,
  `subscriptions-panel-card` and `robovac-panel-card` config on the same dashboard (`lovelace/config`),
  so new ones show up with nothing to change here. Ticked robovac and contract reminders are kept in
  `input_text.kitchen_todo_dismissed` (`todo_dismissed`) as dated keys; ones over 40 days old are dropped.
- **Home** – robot vacuum (start/pause, dock, room progress) with a **today's clean** progress bar
  (`input_number.robot_vacuum_daily_progress`, reset at midnight, scheduled Tue/Thu/Sat, minus
  skipped dates in `vacuum_skipped` and plus one-off cleans in `vacuum_extras`). Tap the vacuum row
  to open the hidden Robovac view (`vacuum_view`, default `robovac`), alarm Off/Home/Away, and people.
  Open jobs from `todo.home_jobs` are in the To do card.
- **Today** – current weather, high/low, sunrise/sunset, humidity/wind/UV, 8-hour forecast.
- **Climate** – moved to its own Climate view (swipe left, or the thermometer tab on the right edge).
- **Lights & blinds** – only the lights that are on (inside and out); tap the card for the Lights
  view. *All off* turns off the house; blinds toggle in place.
- **Cameras** – doorbell, cabin and vacuum map snapshots (refresh every 10 s, tap for live view).
- **Garden & cabin** – cabin and shed door contacts, cabin lights.
- **Music** – a Spotify pill in the top bar (shows the track while something plays) opens a
  full-screen player: artwork, play/pause/skip, shuffle, volume, a *Play on* speaker picker (the
  Spotify Connect devices, e.g. the Echos; `music_speakers` sets their order) and your playlists.
  Uses the first `media_player.spotify_*` unless `music:` is set; closes itself after 3 minutes.
- **Camera pop-ups** – a doorbell press, or motion at the cabin, opens a full-screen live feed (HA's
  own player, so WebRTC / HLS) for 30 seconds, on both the home and transport views. *+30 s* keeps
  it open, × closes it; the doorbell takes over from a cabin pop-up but not the other way round.
  Configure with `alerts:` (`trigger`, `camera`, `title`, `seconds`, `aspect`, `priority`, and
  `require`: an attribute that must be `true`, used for Ring's `personDetected` on the cabin).
- **Cameras** tiles grey out and say *Offline* when a camera drops off.
- **Commute pill** (top bar) – drive time to work and the next bus; tap it, the bus tab on the left
  edge, or **swipe left → right** anywhere to open the Transport view.

## Phones

Below 700px wide the Home, Transport, Climate and Lights views switch to one scrolling column
(`PHONE_STYLE`): the top bar wraps and drops the clock, cards take their natural height, the music
player and people pop-over fill the width, the Transport map gets a fixed height and the Climate
dial shrinks to fit. Wider screens (the kitchen tablet) are unchanged.

## Install

Add `home-panel-card.js` as a dashboard resource (JavaScript module) and put the card in a
**panel** view:

```yaml
type: custom:home-panel-card
```

Every entity is overridable in the card config (see `DEFAULTS` at the top of the file). Fonts
(Fraunces, Inter) load from Google Fonts. `demo.html` renders it with simulated states.

## Transport view

`transport-panel-card` (same file) is the commute page. Put it in a second panel view with path
`transport`; swipe right → left (or the ‹ button) to go back to `home_view`.

```yaml
type: custom:transport-panel-card
```

- **Journey** – Google Maps directions Home → Work (`zone.home` → `zone.work`) with the live traffic
  layer. Switch Drive / Bus / Cycle / Walk, reverse the trip, or send the route to a phone
  (`notify.mobile_app_*`, tap the notification to open Google Maps). Set `maps_api_key` to use
  the Maps Embed API instead of the classic embed.
- **Drive to work** – a travel-time sensor (`drive_time`, minutes): time now, arrival time, traffic
  level against the free-flow time, and a bar chart of the usual weekday morning (06:30–09:30,
  averaged from the sensor's last 3 weeks of history) with the quickest time to leave.
  `drive_forecast` can point at a second sensor with a fixed departure time.
- **Bus** – departures from the TFI GTFS stop sensor(s) in `bus_stops` (live / late / timetable),
  and *Leave in x min* allowing for the `walk` to the stop.
- **This / tomorrow morning** – hourly weather across the next weekday commute with rain chance,
  plus warnings for rain, frost and strong wind.

`transport-demo.html` renders it with simulated states.

## Climate view

`climate-panel-card` (same file) is the heating page. Put it in a panel view with path `climate`;
swipe left → right (or the ‹ button) to go back to `home_view`.

```yaml
type: custom:climate-panel-card
```

- **Ring dial** – Nest-style tick ring for the thermostat: the set point in the middle, ticks lit
  between the room temperature and the set point, orange while the boiler is firing. − / + change
  the set point (sent once you stop tapping, as the Nest API is rate-limited); Heat / Eco / Off.
- **Boost** – pick a temperature and 30 min / 1 hr / 2 hrs. Runs `script.heating_boost`, which
  remembers the current set point / mode and starts `timer.heating_boost`; the *Heating boost – End*
  automation puts it back when the timer finishes or the boost is cancelled.
- **Gas** – the estimate from the gas template helpers: today so far, this month, the month projected at
  the current rate, boiler gas today and heating time, and the rates in use (from the SSE Airtricity bill:
  unit rate + carbon tax + VAT, daily standing charge, €/m³). Tap for the sensor's history. Set with `gas:`.
- **Rooms** – collapsible: each room is a row with its temperature, humidity and comfort label; tap to open
  it (one at a time). Kitchen (the thermostat) and Bedroom: temperature, trend over the last hour,
  humidity with a comfort label, 24 h low / high, and a 24 h graph with time and value axes,
  humidity on its own scale, and for the thermostat room the set point and when the heating ran.
  `climate-demo.html` renders it with simulated history.

## Lights view

`lights-panel-card` (same file), in a panel view with path `lights`. Every light by floor and room
(`LIGHT_GROUPS`, overridable with `groups:`): tap a tile to toggle, drag the slider for brightness,
a warm ↔ cool slider for white-spectrum bulbs and colour dots for RGB strips. Each floor has its
own *Off*, and *Everything off* covers inside and out. The four cabin up/down lights are also
controlled together through the `light.cabin_wall_lights` group.
