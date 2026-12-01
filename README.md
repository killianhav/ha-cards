# ha-cards

Custom Lovelace cards for my Home Assistant dashboards. Home Assistant loads them straight from this
repo through [jsDelivr](https://www.jsdelivr.com/), pinned to a commit:

```
https://cdn.jsdelivr.net/gh/killianhav/ha-cards@<commit>/home-panel/home-panel-card.js
https://cdn.jsdelivr.net/gh/killianhav/ha-cards@<commit>/floorplan-3d/floorplan-3d-card.js
```

| Folder | Card | Dashboard screens |
|--------|------|-------------------|
| `home-panel/` | `home-panel-card`, `transport-panel-card`, `climate-panel-card`, `lights-panel-card` | Home, Transport, Climate, Lights |
| `floorplan-3d/` | `floorplan-3d-card` | 3D Home |

Each folder has its own README and a `demo.html` that renders the card with made-up data.
This repo holds only card code; the dashboard config lives in Home Assistant.

After changing a card: commit, push, then point the dashboard resource
(Settings → Dashboards → ⋮ → Resources) at the new commit hash. A pinned commit never changes,
so the tablet always gets exactly that version.
