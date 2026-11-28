# Title Screen & Character Entry (`packages/client/src/ui/title/`)

Pre-game entry overlay displayed over the live animated Verdant Overworld scene:

- **`titleScreen.ts`**: Centered two-screen Landing overlay (`Landing` shows Hero preview, Hero Name input, primary **Enter World** CTA, **Edit Appearance** button, and localhost dev footer; `reopen()` always returns to Landing).
- **`titleAppearanceView.ts`**: Dedicated Edit Appearance sub-screen with Body, Skin, Eyes, Hair Style pills and a compact popup `ColorSwatchPicker` for Hair Color, plus a Back/Done return path.
- **`titleStyles.ts`**: Fixed-size relative-unit (`dvw`/`dvh`/`clamp()`) glassmorphic styling sized identically across desktop and mobile portrait/landscape viewports with `[data-title-open="true"]` gameplay HUD suppression rules.
