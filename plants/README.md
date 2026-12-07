# Plants panel card

The Kitchen Tablet's **Plants** tab: plants grouped by room with a care status line each, a needs-care / all-done banner, rain info, and a sheet per plant with care buttons, health notes, a photo check-up (camera → `script.plant_photo_checkup`) and nicknames.

Same paper-by-day / night-after-sunset style as the [home panel cards](../home-panel/), with a phone
layout below 700px.

## Install

Add `plants-panel-card.js` as a dashboard resource (JavaScript module), for example pinned to a commit through jsDelivr:

```
https://cdn.jsdelivr.net/gh/killianhav/ha-cards@<commit>/plants/plants-panel-card.js
```

## Config

From the card's header comment:

```
Plants panel card – the Kitchen Tablet's Plants tab, in the same paper / night style as the
home panel cards (Home, Transport, Climate, Lights, Music).

  type: custom:plants-panel-card
  home_view: home                       # back button / swipe right goes here
  sun: sun.sun                          # dark palette after sunset (or the Home tab's day/night override)
  weather: weather.forecast_home
  needing: sensor.plants_needing_care   # 'none' or a list of plant names
  done: sensor.plants_looked_after_today
  rain: { last: input_datetime.garden_last_rain, today: input_number.garden_rain_today, next: input_number.garden_rain_next_24h }
  rooms:
    - name: Living room
      icon: mdi:sofa
      plants:
        - name: Big Monstera
          icon: mdi:leaf
          hash: '#plant-big-monstera'          # opens this plant's sheet (also from links elsewhere)
          care: sensor.big_monstera_care       # status line
          photo: input_text.big_monstera_photo # image id from the photo check-up
          health: input_text.big_monstera_health  # "emoji|label|YYYY-MM-DD|text"
          nickname: input_text.big_monstera_nickname  # optional; defaults to input_text.<id>_nickname
          latin: Monstera deliciosa
          interval: Water every ~7 days in summer · ~12 in winter
          buttons: [{ name, icon, entity, tap_action }]   # tap runs the action, hold opens `entity`
          info: ["### 💧 Watering\n…"]                     # simple markdown: ###, -, **bold**, *italic*

Camera: the 📷 button on each tile and on the plant sheet (and any button that opens
script.plant_photo_checkup) opens the phone's camera, uploads the photo to Home Assistant's image
store and runs script.plant_photo_checkup for that plant. The plant id comes from `id`, or from
the `photo` helper (input_text.<id>_photo).

Nicknames: tap the pencil next to a plant's name on its sheet to give it a nickname. The nickname
is stored in input_text.<id>_nickname and shown instead of `name`; the real name stays visible
next to it (greyed on tiles, in the subtitle on the sheet). Clear it to go back to the real name.

Phones (narrow screens) get a single-column layout with a compact top bar.
```
