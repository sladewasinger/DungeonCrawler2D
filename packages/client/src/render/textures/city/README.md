# Blender 3D Havenhold City Prop Sprites (`packages/client/src/render/textures/city`)

Manifest-backed registry and asset parity tests for all 31 Havenhold architectural & prop assets baked under `public/assets/city/*.webp`:

- `citySpriteRegistry.ts`: Maps `CITY_PROP_KINDS` (`31` `PropKind`s) to `sprite-manifest.json` lossless `.webp` textures and anchor/scale metadata with procedural Canvas2D fallbacks.
- `cityManifest.test.ts`: Verifies 100% manifest and on-disk `.webp` asset parity (`[REQ-P9-20]`).
