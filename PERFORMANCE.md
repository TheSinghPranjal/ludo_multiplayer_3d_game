# Performance

| Technique | Where |
|---|---|
| Quality levels Low, Medium, High, chosen per device | `stage.js` `TIERS`, `main.js` `pickTier` |
| Slow frames lower resolution first, then ambient occlusion, reflections and particles | `main.js` `gov` |
| Frustum culling per tree, level of detail, billboard impostors | `plants.js` `update`, `impostors` |
| Occlusion by shot: sky and distant rocks are off in the match view, where they can't be seen | `stage.js` `tick` |
| Static batching: rocks, board and plinth are merged | `lagoon.js`, `materials.js` `Kit` |
| Instancing: leaves, grass, lanterns, tokens, markers | `plants.js`, `lanterns.js`, `tokens.js` |
| Baked light: occlusion, warm bounce and lantern pools stored in vertices | `lagoon.js` `bake` |
| Planar reflection draws a simpler world | `water.js`, `mirror rocks` in `lagoon.js` |
| Dice physics recorded in advance and played back | `tool/record_throws.mjs`, `dice.js` |
| Pooled effect particles, and mist computed on the GPU | `fx.js` |
| All shaders compiled behind the loading bar | `stage.js` `load` |

## Measured load in the match view, phone portrait
Counts include every pass: scene, shadows, reflection and post effects.

| | Low | Medium | High |
|---|---|---|---|
| Draw calls | 40 | 71 | 77 |
| Triangles | 249,000 | 357,000 | 415,000 |
| Reflection | Sky only | 35% size | 50% size |
| Shadow map | 1024 | 1024 | 2048 |

These are counts from the real game, not frame rates. **No phone was available, so frame rate, heat and battery are unmeasured.** To measure, connect a phone, run `flutter run --profile` and open Flutter DevTools, or inspect the page through `chrome://inspect`.
