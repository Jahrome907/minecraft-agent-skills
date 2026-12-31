---
name: minecraft-survival-ai
description: "Design, debug, and optimize autonomous Minecraft 1.21-26.x survival bots with exact game mechanics, pathfinding safety, resource economy, and anti-thrashing AI patterns."
---

# Minecraft Survival AI Skill

Use this skill when building or debugging autonomous survival bots (Mineflayer,
Baritone/AltoClef, or custom Rust/Python/Java agents) for Minecraft Java 1.21.x
through 26.x. It pairs exact vanilla game mechanics with proven Utility-AI and
HTN patterns so bots survive, avoid infinite loops, and progress cleanly from
wood to The End.

## Routing Boundaries

- `Use when`: designing, debugging, or optimizing autonomous survival bot logic, pathfinding safety, mining, crafting, smelting, inventory pruning, Nether portal casting, or combat/survival reflexes.
- `Do not use when`: building Forge/Fabric/NeoForge mods (`minecraft-modding`), Paper/Spigot plugins (`minecraft-plugin-dev`), datapacks (`minecraft-datapack`), or scripted server QA menu walkthroughs (`minecraft-testing`).

## Reference Modules (Load On Demand)

- **Minecraft 1.21–26.x Survival Mechanics**: [references/mc-survival-mechanics.md](references/mc-survival-mechanics.md)
  - Harvest tiers, tool matching, MC 26.x passable blocks, ore Y-level distributions, smelting/fuel math, light/oxygen/combat/shield/creeper physics, Nether portal casting, and Blaze/Stronghold/End Dragon progression.
- **Autonomous Game-AI Patterns**: [references/game-ai-patterns.md](references/game-ai-patterns.md)
  - Inventory-first goal pruning, priority survival interrupts, target blacklisting hysteresis, line-of-sight occlusion peeling, protected stations, opportunistic multitasking, clutter pruning, and fluid/death-screen safety.

## Mandatory Pre-Change Checklist

Verify all 6 gates before shipping autonomous survival or pathfinding changes:

1. **Inventory-First Goal Pruning**: Check the live inventory before gathering or crafting. Skip lower tiers when materials for a superior tier or the target item are already held (e.g., `cobblestone >= 3` skips `wooden_pickaxe`; holding `iron_pickaxe` skips `stone_pickaxe`).
2. **Harvest-Tier & Tool Matching**: Never mine a block with a tool tier below its drop threshold (`iron_ore` requires stone+, `diamond_ore`/`gold_ore` require iron+, `obsidian` requires diamond+). Select and lock the matching tool before starting the break.
3. **Priority Survival Interrupts**: Long-running loops (tunneling, mining, smelting, walking) must yield to reactive safety checks:
   - `dead` screen -> respawn immediately (never send `close_screen` while dead).
   - Drowning (`air < 90` ticks) or lava/fire contact -> immediate upward escape / block-off.
   - Creeper fuse (`< 5` blocks) -> place 1 solid blast-shield block at feet and sprint `> 7` blocks away.
   - Food/regen -> `food < 18` halts natural regen; `food <= 6` disables sprint.
4. **Anti-Thrashing Hysteresis & Occlusion Peeling**: Never retry the same unreachable coordinate after 0 progress. If line-of-sight to a nearby block is blocked, ray-peel 1–2 safe non-liquid occluding blocks (never breaking `furnace`, `crafting_table`, `chest`, or `bed`) and retry; if still 0 progress, blacklist the coordinate.
5. **Zero-Waste Resource & Time Economy**:
   - Reclaim newly placed `crafting_table` and `furnace` when no hostile is within 10 blocks (extract output, unused fuel, and remaining input first).
   - Scale smelt waits to actual input count (`10s * count + 3s` buffer) and opportunistically chop nearby wood or vein-mine nearby ores during long smelts (`>= 14s`).
   - Place torches in dark tunnels (`block_light == 0`) to prevent rear mob spawns.
6. **Fluid & Portal Casting Safety**:
   - Only `water[level=0]` can be scooped into a bucket, and only `lava[level=0]` + water produces `obsidian` (flowing lava produces cobblestone).
   - Re-scoop water **before** mining obsidian so flowing water does not impose a 5x–25x mining speed penalty, and verify solid `Y-1` before breaking pool crust.
   - Detect existing unlit 4x5 frames on restart and ignite the interior bottom face (`flint_and_steel`) instead of re-mining the finished frame.

## Quick Reference: Tool Tiers & Smelt Math

| Resource / Action | Exact Requirement / Timing |
| :--- | :--- |
| `iron_ore`, `copper_ore`, `lapis_ore` | Stone Pickaxe+ |
| `diamond_ore`, `gold_ore`, `redstone_ore`, `emerald_ore` | Iron Pickaxe+ |
| `obsidian`, `crying_obsidian`, `ancient_debris` | Diamond Pickaxe+ (`9.40s` dry on ground) |
| Furnace smelt time | `10s` (`200` ticks) per item |
| Fuel: `coal` / `charcoal` | `8` items (`1600` ticks) |
| Fuel: Overworld `planks` / `logs` | `1.5` items (`300` ticks); Nether stems/planks = `0` |
| Fuel: `lava_bucket` | `100` items (`20000` ticks); leaves `bucket` in fuel slot |
