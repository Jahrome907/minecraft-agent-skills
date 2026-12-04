---
name: minecraft-structure-templates
description: "Generate Minecraft structure templates (.nbt) from code, wire them as single-piece jigsaw structures, and keep them working once placed: block entities, connections, waterlogging floods, rotation, and in-game checks. For 26.x, 1.21.x, and Forge 1.20.1."
---

# Minecraft Structure Templates

Use this skill when a structure is built by a script instead of by hand in a
structure block: a ruin, shrine, dungeon or puzzle site written as code, saved
as a vanilla template, and placed by worldgen or `/place`.

## Routing Boundaries
- `Use when`: the task is writing, saving, inspecting or debugging structure template `.nbt` files, or placing generated templates as jigsaw structures.
- `Use when`: a placed structure floods, loses its wall or fence connections, comes out rotated, or its block entities lose their data.
- `Do not use when`: the task is biome, feature, noise or dimension design, or multi-piece jigsaw pools in general (`minecraft-world-generation`).
- `Do not use when`: the task is editing an existing world with WorldEdit selections or schematics (`minecraft-worldedit-ops`).
- `Do not use when`: the task is the mod code behind a structure's blocks (`minecraft-modding`).

## Versions

| Lane | Template folder | Waterlogging control |
| --- | --- | --- |
| 26.x and 1.21.x | `data/<ns>/structure/` | `liquid_settings` on the jigsaw structure (added in 1.21-pre1) |
| Forge 1.20.1 | `data/<ns>/structures/` | none in data: use a structure processor (see `references/waterlogging.md`) |

The template format is the same across these versions apart from its
`DataVersion`. Forge 1.20.1 is `3465`. For any other version, read the number
from a template that version saved, for example with
`node ./scripts/inspect-template.mjs <vanilla-template.nbt>`.

## Workflow

1. Build on a canvas in a local frame: y `0` is the terrain's top, y `1` the
   ground floor, north is `-z`. `./scripts/voxel-canvas.mjs` is a dependency-free
   canvas; `./scripts/example-shrine.mjs` is a complete small example.
2. Clear and support the site yourself. Blocks you never set keep whatever
   terrain is there, so set `minecraft:air` over the footprint and fill a
   footing under it. With `terrain_adaptation: none` nothing else does it.
3. Put puzzle and loot data in block entities on the canvas, not in a later
   pass: a template carries each block entity's NBT with its block.
4. Save with the target `DataVersion`. `save()` fills in wall, fence and pane
   connections, because jigsaw placement is "known shape" and never updates
   neighbours. Anything dug below y `0` is shifted up by `normalise()`; sink
   the structure's `start_height` by the same amount.
5. Run `node ./scripts/inspect-template.mjs <file.nbt>` before placing it: it
   lists block entities and warns about unconnected walls and dry
   waterloggable blocks. `--be <id> --radius <block-id>=<n>` checks that every
   input block lies within a controller's reach.
6. Wire it as a single-piece jigsaw structure (`references/jigsaw-single-piece.md`).
7. Place it in a dev world and look at it (`references/verification.md`).
   Static checks cannot show what terrain, water and chunk order do to it.

## Traps that look like game bugs

- A site cut into wet ground floods. When a template places a waterloggable
  block (slab, stair, wall, chain, lantern, dripstone, ladder) where the world
  had water, the block comes out waterlogged and becomes a water source. The
  world's water is read per chunk while it is placed, so a block on a chunk seam
  also waterlogs from the next chunk's water, which is not placed yet. See
  `references/waterlogging.md`.
- Walls and fences render as lone posts: their connection properties were not
  in the file.
- Camera, entrance or "north" is wrong in game: jigsaw starts pick a random
  rotation. Find the turn by comparing two known blocks (`references/verification.md`).
- Villages or trees overwrite the site: a structure in an earlier generation
  step is overwritten by later ones. Put a site that must win in a later step,
  such as `top_layer_modification`.
- Explicit air over a large footprint also cuts away trees around the site, and
  water next to the cleared area flows in. Keep a dry rim (walls or slabs) round
  any shaft or stairwell that leads underground.

## References

- `references/jigsaw-single-piece.md`: structure, structure set and pool JSON for one template.
- `references/waterlogging.md`: why sites flood and how to stop it on each version.
- `references/verification.md`: contract checks, in-game placement, rotation, and scanning a saved world.
