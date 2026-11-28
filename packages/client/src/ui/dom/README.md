# DOM Helpers (`packages/client/src/ui/dom`)

Shared DOM-level UI helpers decoupled from Pixi and world state:

- `staticSvg.ts`: Safe `DOMParser`-based static SVG parser avoiding `innerHTML` sinks.
- `gameCursor.ts`: Custom 2D pixel-art cursor URIs (`default`, `bow`, `melee`, `consumable`, `interact`).
- `pagedGrid.ts`: Zero-scrollbar pagination bar & responsive 2-col desktop / 1-col mobile card grid helper.
- `modalNotice.ts`: Shared timed notice controller (`createTimedNotice`) & hub modal chrome builder (`buildHubModalChrome`).
- `colorSwatchPicker.ts`: Compact trigger + floating viewport-clamped swatch grid popover for color selection without vertical form bloat.
