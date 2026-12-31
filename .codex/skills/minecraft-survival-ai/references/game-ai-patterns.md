# Autonomous Game-AI Patterns Reference

Engine-agnostic patterns distilled from Utility AI, AltoClef/Baritone task chains, and live autonomous survival runs.

## 1. Inventory-First Goal Pruning

Before executing any gather or craft sub-goal, inspect the live inventory blackboard:

- **Prune lower-tier work** when higher-tier items or raw materials are already held:
  - `cobblestone` / `cobbled_deepslate >= 3` -> skip `wooden_pickaxe`, craft `stone_pickaxe` directly.
  - `iron_pickaxe` or `diamond_pickaxe` held -> skip wooden/stone pickaxe crafting.
  - `iron_ingot` + `raw_iron` already satisfies target -> skip mining and jump straight to smelting/crafting.
- **Monotonic Skip Guards (`skip_if`)**: Once a progression milestone is passed (e.g., `iron_pickaxe` + `coal >= 4`), keep earlier bootstrap tasks skipped so the bot never regresses into early-game loops after partial deaths or restarts.

## 2. Priority-Based Survival Interrupts

Evaluate survival checks at a fixed cadence (e.g., every ~1.5s) and preempt lower-priority tasks cleanly:

1. **Dead / Respawn**: Highest priority. Send respawn immediately; never send `close_screen` while `screen == "dead"` or `health <= 0` (which can leave the client in a desynced `health=0` state).
2. **Drowning / Lava / Fire**: `air < 90` ticks or standing in lava -> immediate upward swim, water bucket, or block-off.
3. **Creeper Fuse**: Creeper `< 5` blocks -> place 1 solid blast-shield block at feet + 180-degree sprint to `> 7` blocks.
4. **Hostile Melee Threat**: Raise shield or retreat if unshielded/low HP; only counter-attack when equipped and safe.
5. **Food & Regen**: Eat immediately if `food <= 14` (or `health < 16 && food < 18`). If `food < 12` with 0 food items, surface and gather food before deep caving.
6. **Tool Breakage**: Detect tool breakage immediately from action/inventory state and swap to backup or trigger recraft before continuing.

## 3. Target Commitment, Hysteresis & Blacklisting

- **Never flip-flop** between two targets or retry an unreachable coordinate forever.
- **Progress Contract**: Track `(target_met, blocks_mined)` for every mining attempt. If pathfinding fails OR `blocks_mined == 0` after reaching the target radius, add `target_pos` to a session blacklist (`HashSet<BlockPos>`) and move to the next closest valid target.
- **Relocation Escalation**: When the local blacklist grows large (e.g., `>= 8` failed targets), abort local search and relocate to a fresh chunk/tunnel instead of spinning in place.

## 4. Line-of-Sight Occlusion Peeling & Protected Stations

- 3D voxel scans often detect ore 1–2 blocks behind stone or dirt.
- **Ray-Peel Before Blacklisting**: For nearby blocked targets (`dist^2 <= 18`), ray-step from player eye `(x+0.5, y+1.62, z+0.5)` to block center `(tx+0.5, ty+0.5, tz+0.5)`, break 1–2 safe non-liquid solid occluding blocks, and retry breaking the target ore.
- **Protected Stations Rule**: Never peel or auto-break `furnace`, `blast_furnace`, `smoker`, `crafting_table`, `chest`, `barrel`, or `*_bed` during occlusion peeling or tunneling. During smelt waits, poll the furnace block in short chunks (e.g., every 2s) so the bot never sleeps on a broken or missing furnace.

## 5. Opportunistic Multitasking & Zero-Waste Hygiene

- **Never stand idle during waits**: During long furnace smelts (`>= 14s`), chop nearby surface logs or vein-mine nearby `coal_ore`/`iron_ore` within 8 blocks, returning before completion.
- **Portable Station Reclaim**: Reclaim newly placed `crafting_table` and `furnace` once work finishes (when no hostile is within 10 blocks). For furnaces, extract output (`slot 2`), unused fuel (`slot 1`), and remaining input (`slot 0`) before breaking with a pickaxe.
- **Inventory Mind & Anti-Repickup Pruning**:
  - Never let mining clutter (`cobblestone`/`cobbled_deepslate` > 2 stacks, `diorite`/`granite`/`andesite`/`tuff`/`gravel`/`leaf_litter`, obsolete lower-tier tools) reach 0 free slots, or mined diamonds/obsidian will be lost.
  - When `free_slots < 6`, toss excess stacks into nearby `lava` or face 180 degrees away at `pitch = -18` so drops arc `> 3.5` blocks clear of the `+1.0 X/Z` pickup box, and walk directly over freshly mined drops instead of running broad area-collect over the trash pile.
- **Tunnel Pickup**: Mine exposed high-value ores (`coal_ore`, `iron_ore`, `diamond_ore`) along tunnel walls instead of walking past them.

## 6. Pathfinding & World-Query Invariants

- **Blockstate Normalization**: Normalize block IDs by stripping namespace prefixes (`minecraft:`) and blockstate properties (`[axis=y]`) before matching.
- **Step-Up Precision**: Coarse arrival radii (e.g., `near = 0.85`) can report arrival from an adjacent lower block without climbing. Single-block staircase step-ups require tight arrival (`near <= 0.3`) and explicit `after.y > cur.y` verification.
- **Canopy-Safe Surface Detection**: Under thick forest canopies, `sky_light` is `10..11` (not `15`), whereas caves are `0..3`. Treat `sky_light >= 8` plus at least 1 walkable/step-up cardinal neighbor (rejecting 1x1 pits) as open sky.
- **Aquifer & Lava Neighbor Check**: Before breaking any block in a staircase or vein, check all 6 cardinal neighbors in the cached voxel grid for `water`, `flowing_water`, `lava`, or `flowing_lava` so tunnels never flood or burn.
