# Soundtrack: Music & Ambience Playlists (`packages/client/src/audio/music/`)

Streams authored town audio (`TownMapDocument.audio`, edited in the Town Editor) through the `Music` and `Ambient` mixer buses:

- `musicPlaylist.ts`: Pure queueing — the primary track always opens a playlist, then non-repeating random picks from the whole pool (primary included).
- `musicMood.ts`: Pure `explore` / `combat` / `boss` mood with `COMBAT_RELEASE_SEC` hysteresis; combat = a live hostile in `chase`/`flank`/`charge`/`ambush` within 16 tiles, boss = active boss health bar.
- `audioScene.ts`: Pure scene resolution — interior (building linked via door `interiorId`) → town → wilderness place playlists, with boss/combat music overrides (an empty combat playlist keeps the exploration music). Unauthored interior slots fall back to town audio.
- `audioDeck.ts`: One streaming `<audio>` element routed through a `GainNode` for crossfades, autoplay-retry, and pause on mute/hidden tab.
- `playlistChannel.ts`: Two-deck channel that starts the next track `trackCrossfadeSec` before the current one ends (seamless overlap) and crossfades on playlist changes; gives up on repeatedly failing files.
- `musicDirector.ts`: Per-frame driver owned by `AudioEngine`; door/zone changes switch instantly, town-gate crossings settle for `1.2s` first.

Audio files live in the repo-root `assets/music/` library, **not** `public/`. `packages/client/viteMusicLibrary.ts` serves the whole library at `/assets/music/` in dev (so the Town Editor can audition unused tracks), while `vite build` emits only tracks the saved map references (`listTownAudioTracks`), so unused drafts stay in the repo but never ship. Shipped defaults are `DEFAULT_TOWN_AUDIO` in `@dc2d/content` (`maps/townAudio.ts`), used until the map saves its own `audio` block.
