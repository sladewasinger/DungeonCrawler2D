# Cinematic Dialogue UI (`packages/client/src/ui/dialogue`)

Letterboxed RPG dialogue box with animated pixel-art NPC portraits, Animalese typewriter playback, Affinity meter, Gift dispatch, and service jumps:

- `dialogueStyles.ts`: Letterbox bars and responsive mobile/desktop dialogue box styles.
- `dialoguePortrait.ts`: 32×32 canvas portrait baker driven by each `CityNpcDef` appearance and mouth lip-sync.
- `dialogueModal.ts`: Synchronizes character-by-character typewriter + `voiceSynth`, Affinity progress (`Stranger -> Honored`), Gift button, and `~1.45×` camera focus callbacks (`[REQ-P9-26]`, `[REQ-P9-27]`).
