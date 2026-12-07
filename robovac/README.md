# Robovac panel card

The Kitchen Tablet's **Robovac** tab: live status and progress, one-tap quick cleans, the week's schedule with skip / add, and manual controls.

Same paper-by-day / night-after-sunset style as the [home panel cards](../home-panel/), with a phone
layout below 700px.

## Install

Add `robovac-panel-card.js` as a dashboard resource (JavaScript module), for example pinned to a commit through jsDelivr:

```
https://cdn.jsdelivr.net/gh/killianhav/ha-cards@<commit>/robovac/robovac-panel-card.js
```

## Config

From the card's header comment:

```
Robovac panel card – the Kitchen Tablet's Robovac tab, in the same paper / night style as the
home panel cards (Home, Plants, Music, Subscriptions).

  type: custom:robovac-panel-card
  entity: vacuum.l40s_pro_ultra
  home_view: home                                   # back button / swipe right goes here
  sun: sun.sun                                      # dark palette after sunset (or the Home tab's day/night override)
  progress: input_number.robot_vacuum_daily_progress
  skipped: input_text.robot_vacuum_skipped_dates    # comma-separated YYYY-MM-DD
  extras: input_text.robot_vacuum_extra_cleans      # comma-separated YYYY-MM-DD|plan
  scheduled_flag: input_boolean.robot_vacuum_scheduled_clean_running
  map_select: select.l40s_pro_ultra_selected_map
  mode_select: select.l40s_pro_ultra_cleaning_mode   # used by Whole floor
  plans:                                            # must match script.robot_vacuum_run_plan
    vacuum: { name: Everyday vacuum, rooms: Hallway, Living Room & Kitchen, icon: mdi:robot-vacuum }
    deep:   { name: Deep clean, rooms: Vacuum then mop all downstairs, icon: mdi:water-outline }
  weekly:                                           # must match the schedule automations
    tue: { plan: vacuum, window: '07:00–16:00' }
    sat: { plan: deep, window: '09:00–17:00' }
  extra_window: '07:00–19:00'
  days: 7                                           # how many days the schedule shows
  quick:                                            # one-tap cleans
    - { name: Quick clean, sub: …, icon: mdi:flash, map: Downstairs, segments: [3, 2, 5], mode: sweeping, route: quick }
    - { name: Whole floor, icon: mdi:floor-plan, whole: true, mode: sweeping }

Schedule changes go through script.robot_vacuum_schedule_edit (skip / unskip / add / remove);
cleans go through script.robot_vacuum_clean_rooms. Scheduled cleans still start only when the
alarm is armed away, inside the day's window.

Phones (narrow screens) get a single scrolling column with a compact top bar.
```
