# Deco network map card

A live radial map of every client on a TP-Link Deco mesh (`tplink_deco` integration), grouped under the Deco it is connected to, with zoom / pan and per-Deco focus.

Same paper-by-day / night-after-sunset style as the [home panel cards](../home-panel/), with a phone
layout below 700px.

## Install

Add `deco-network-map-card.js` as a dashboard resource (JavaScript module), for example pinned to a commit through jsDelivr:

```
https://cdn.jsdelivr.net/gh/killianhav/ha-cards@<commit>/deco-network/deco-network-map-card.js
```

## Config

From the card's header comment:

```
Deco Network Map card
A live radial map of every client on a TP-Link Deco mesh (tplink_deco integration),
grouped under the Deco it is connected to.

  green = online      amber = seen in the last 24 h      brick red = not seen for 24 h+
  plum ring = no DHCP reservation (entity lacks the `reserved_label` label)      teal = Deco mesh links

  Styled like the Kitchen Tablet panel cards: warm paper by day, night palette after sunset
  (or whatever the Home tab's day/night override says), full-height panel, phone layout.

  Scroll / pinch to zoom, drag to pan, +/- buttons to zoom, the frame button to reset.
  Tap a Deco to focus on it: the map redraws with only that Deco, its upstream link and
  everything connected to it. "Whole network" goes back.

Config: type: custom:deco-network-map-card
        title: Home Network          (optional)
        sun: sun.sun                 (optional, dark palette after sunset)
        reserved_label: dhcp_reserved (optional, label id that marks a DHCP reservation)
        switches:                    (optional, wired switches behind a Deco)
          - entity: device_tracker.office_cabin_deco_tl_sg105e   (optional, the switch's own tracker)
            name: Hallway switch                                  (optional)
            deco: device_tracker.hallway_deco                    (optional, defaults to the Deco the
                                                                   switch reports, else the main Deco)
            icon: mdi:switch                                      (optional)
            clients:                                              (devices plugged into the switch)
              - device_tracker.hallway_hallway_deco_doorbell
```
