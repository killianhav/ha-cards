# Spotify player card

The Kitchen Tablet's **Music** tab: now playing, transport and volume, a speaker picker, and your Liked songs (search and Liked songs need a SpotifyPlus player).

Same paper-by-day / night-after-sunset style as the [home panel cards](../home-panel/), with a phone
layout below 700px.

## Install

Add `spotify-player-card.js` as a dashboard resource (JavaScript module), for example pinned to a commit through jsDelivr:

```
https://cdn.jsdelivr.net/gh/killianhav/ha-cards@<commit>/music/spotify-player-card.js
```

## Config

From the card's header comment:

```
Spotify Player card – the Kitchen Tablet's Music tab, in the same paper / night style as the home panel cards.

  type: custom:spotify-player-card
  entity: media_player.spotify_khaverty        # required
  sources: [Kitchen, Everywhere, ...]          # speakers to offer (default: all in source_list)
  default_source: Kitchen                      # used when nothing is playing
  names: { "Killian's Echo": Living room }     # optional display names for speakers (the real name is still used)
  script: script.spotify_play_on_alexa         # plays a URI, waking a speaker first
  home_view: home                              # back button / swipe right goes here
  sun: sun.sun                                 # dark palette after sunset (or the Home tab's day/night override)
  plus_entity: media_player.spotifyplus_x      # SpotifyPlus player: enables search, loads the
                                               # Liked songs list, starts playback on a named speaker
  liked_limit: 50                              # how many of the most recent liked songs to list

The shelf lists your Liked songs (not your playlists). Tapping a song plays it within Liked songs,
so playback carries on through them; "Shuffle all" shuffles the whole collection. The list is
cached in localStorage so it shows straight away on the next load. Needs plus_entity.
```
