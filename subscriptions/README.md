# Subscriptions panel card

The Kitchen Tablet's **Subscriptions** tab: what each service costs, contract end dates, the best current offers and savings per category, a spending chart, and *Signed up* / cancel tracking.

Same paper-by-day / night-after-sunset style as the [home panel cards](../home-panel/), with a phone
layout below 700px.

## Install

Add `subscriptions-panel-card.js` as a dashboard resource (JavaScript module), for example pinned to a commit through jsDelivr:

```
https://cdn.jsdelivr.net/gh/killianhav/ha-cards@<commit>/subscriptions/subscriptions-panel-card.js
```

## Config

From the card's header comment:

```
Subscriptions panel card – the Kitchen Tablet's Subscriptions tab, in the same paper / night style as
the home panel cards (Home, Plants, Transport, Climate, Lights, Music).

  type: custom:subscriptions-panel-card
  home_view: home                     # back button / swipe right goes here
  sun: sun.sun                        # dark palette after sunset (or the Home tab's day/night override)
  checked: '2026-11-20'               # when the offers below were last read from the provider sites
  categories:
    - id: broadband                   # sheet opens on #sub-broadband (the reminder notifications link here)
      name: Broadband & TV
      icon: mdi:router-wireless
      baseline: [input_number.virgin_media_cost, input_number.netflix_cost]   # € a month the offers replace
      baseline_label: Virgin + Netflix
      # or, for energy: baseline_annual: 2869 and offers with `annual` instead of `monthly`
      current:
        - name: Virgin Media
          plan: 1Gb broadband + Loaded TV
          icon: mdi:router-wireless
          cost: input_number.virgin_media_cost          # € a month (tap to edit)
          end: input_datetime.virgin_media_contract_end # contract end (tap to set; 2000-01-01 = not set)
          rolling: false                                # true = no contract, no end date
          offer: input_text.virgin_media_best_offer     # one-line best offer, also used in notifications
          notes: ["…"]
      offers:
        - provider: Sky
          plan: Ultimate TV & 500Mb
          monthly: 50                 # comparable € a month (what you'd pay to replace the baseline)
          price: '€50/mo for 12 months, then standard price'
          tags: [Netflix included, Black Friday]
          notes: '…'
          url: https://www.sky.com/ie/deals
          vs: [input_number.sinead_mobile_cost]   # optional: compare against these instead of baseline
          excluded: '4G only'         # optional: shown greyed out with the reason
      advice: "### What to do\n…"     # simple markdown: ###, -, **bold**, *italic*

Phones (narrow screens) get a single-column layout with a compact top bar.
```
