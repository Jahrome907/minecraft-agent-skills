# Minecraft 1.21–26.x Survival Mechanics Reference

Authoritative vanilla Java mechanics for autonomous survival bots (`1.21+` through `26.x`).

## 1. Harvest Tiers & Tool Matching

Breaking a block below its minimum pickaxe tier **destroys the block with zero drops**:

| Minimum Tool Tier | Blocks Requiring This Tier |
| :--- | :--- |
| **Hand (Any)** | Logs, planks, dirt, grass, sand, gravel, clay, wool, leaves, crops, `snow` |
| **Wooden Pickaxe+** | Stone, cobblestone, `coal_ore`, deepslate, furnace, sandstone, netherrack, basalt, blackstone |
| **Stone Pickaxe+** | `iron_ore`, `deepslate_iron_ore`, `copper_ore`, `deepslate_copper_ore`, `lapis_ore`, `deepslate_lapis_ore` |
| **Iron Pickaxe+** | `diamond_ore`, `deepslate_diamond_ore`, `gold_ore`, `deepslate_gold_ore`, `redstone_ore`, `deepslate_redstone_ore`, `emerald_ore`, `deepslate_emerald_ore` |
| **Diamond Pickaxe+** | `obsidian`, `crying_obsidian`, `ancient_debris`, `netherite_block`, `respawn_anchor` |

**Fastest Tool Class:**

- **Axe**: `*_log`, `*_planks`, `crafting_table`, `chest`, `bookshelf`, `fence`, `door`, `pumpkin`, `melon`.
- **Shovel**: `dirt`, `grass_block`, `coarse_dirt`, `rooted_dirt`, `podzol`, `mycelium`, `sand`, `red_sand`, `gravel`, `clay`, `soul_sand`, `soul_soil`, `snow_block`, `mud`.
- **Pickaxe**: All stone, ore, deepslate, tuff, andesite, diorite, granite, netherrack, obsidian, furnace, and brick variants.
- **Non-Solid Passable Blocks (zero collision, never block pathing)**: `leaf_litter`, `wildflowers`, `bush`, `short_grass`, `tall_grass`, `fern`, `large_fern`, `dead_bush`, `dandelion`, `poppy`, `torch`, `wall_torch`, `snow` (1-layer), `vine`, `glow_lichen`.

## 2. Ore Distribution Y-Levels

World height spans `Y: -64` to `Y: 320`. Bedrock occupies `Y: -64` to `-60`. Deepslate begins below `Y: 0` and takes **1.5x longer** to mine than stone. Global cave lava aquifers flood caves at `Y <= -55`.

| Ore | Optimal Y-Level | Full Range | Key Notes |
| :--- | :--- | :--- | :--- |
| **Coal** | `Y: 96` (hills) or `Y: 45` | `Y: 0..320` | Reduced air-exposure penalty at high Y; zero coal below `Y: 0`. |
| **Iron** | `Y: 16` (underground) or `Y: 232` (peaks) | `Y: -64..320` | Large tuff/raw-iron mega-veins spawn below `Y: 0`. |
| **Copper** | `Y: 48` | `Y: -16..112` | Abundant in Dripstone Caves. |
| **Lapis Lazuli** | `Y: 0` | `Y: -64..64` | Peaks at stone/deepslate transition. |
| **Gold** | `Y: -16` (Overworld), `Y: 15..117` (Nether) | `Y: -64..32` | Badlands spawns gold up to `Y: 256`; `nether_gold_ore` drops nuggets. |
| **Redstone** | `Y: -59` | `Y: -64..15` | Co-located with diamonds. |
| **Diamond** | `Y: -59` | `Y: -64..16` | Strong air-exposure penalty: enclosed 1x2 branch mines spaced 2 blocks apart beat open caves per block, though deep caverns yield fast early grabs. |
| **Ancient Debris** | `Y: 15` (Nether) | `Y: 8..119` | Blast-resistant and lava-proof; bed-mining or TNT at `Y: 15` is fastest. |

## 3. Smelting & Fuel Economy

- **Smelt duration**: **10 seconds (200 ticks)** per item in a standard Furnace (`5s` in Blast Furnace / Smoker).
- **Fuel capacities**:
  - `coal` / `charcoal` = **8 items** (1600 ticks / 80s)
  - Overworld `planks` / `logs` / `crafting_table` = **1.5 items** (300 ticks / 15s) — Crimson/Warped Nether wood = **0 ticks** (non-burnable)
  - `stick` / `sapling` = **0.5 items** (100 ticks / 5s)
  - `dried_kelp_block` = **20 items** (4000 ticks / 200s)
  - `blaze_rod` = **12 items** (2400 ticks / 120s)
  - `coal_block` = **80 items** (16000 ticks / 800s)
  - `lava_bucket` = **100 items** (20000 ticks / 1000s; leaves empty `bucket` in fuel slot)
- **Rule**: Never wait a hardcoded 160s when smelting 3 items, and never break a furnace before extracting output (slot `2`), unused fuel (slot `1`), and remaining input (slot `0`).

## 4. Survival, Light, Oxygen & Combat Physics

- **Health & Hunger**: Max HP = `20.0`, max food = `20`. Natural regeneration requires **`food >= 18`**; sprinting is disabled at **`food <= 6`**.
- **Oxygen / Drowning**: Max `air = 300` ticks (15s). Drowning damage (2 HP/s) starts at `air == 0`. Trigger emergency swim-up / air-pocket escape at **`air < 90`** (4.5s margin).
- **Light & Hostile Spawning**: Hostile Overworld mobs spawn on solid blocks where **`block_light == 0`**. Place a `torch` (light level 14) every ~10–12 blocks in tunnels to prevent rear spawns.
- **Shield & Mob Counterplay**:
  - Using `shield` in offhand blocks 100% of frontal melee, arrows, and creeper blasts (axes disable shields for 5s).
  - **Creeper**: Fuse is **1.5s** at `< 3` blocks; cancels if player retreats **`> 7` blocks**. Place 1 solid block at feet height between bot and creeper (~90% damage reduction) and sprint away 180 degrees.
  - **Skeleton**: Strafe laterally or close distance with shield raised; never walk straight forward unshielded.
  - **Enderman**: Neutral unless looked at in the eyes; build a 2-block-high roof (`2` air tall, ceiling on 3rd block) so 3-tall Endermen cannot reach the bot.
  - **Piglin (Nether)**: Wear at least 1 piece of **Gold Armor** (boots = 4 gold ingots) to prevent Piglin aggro; never open chests or mine gold near Piglins without cover.

## 5. Progression Milestones (Iron -> Nether -> End)

1. **Iron Kit Budget**:
   - Survival core: `iron_pickaxe` (3) + `shield` (1) = **4 ingots**.
   - Full progression kit: `bucket` (3) + `iron_sword` (2) + `flint_and_steel` (1) + full iron armor (24) = **30 ingots** (34 total).
2. **Nether Portal Casting (Water + Lava Pool Method)**:
   - Minimum outer frame = `4 wide x 5 tall` (interior `2 wide x 3 tall` = **10 obsidian** skipping corners).
   - **Fluid Source Rules**: Only **`water[level=0]`** can be scooped with a `bucket`, and only **`lava[level=0]`** + water produces **`obsidian`** (flowing lava produces cobblestone). Never place water directly onto a lava source block (it replaces the source with water); place water on an adjacent solid guide block.
   - **Dry-Obsidian Mining**: Re-scoop `water[level=0]` back into `water_bucket` **before** mining obsidian (submerged/airborne mining imposes a 5x–25x speed penalty on a `9.40s` Diamond Pickaxe break). Verify `Y-1` is solid (`!lava`) before breaking crust so drops do not burn during the `10-tick` pickup delay.
   - **Ignition**: Clear all 6 interior voxels to `air`, detect existing unlit 4x5 frames on restart so completed frames are not re-mined, and use `flint_and_steel` on an inner frame face (e.g., top face of bottom obsidian).
3. **Nether & End Objectives**:
   - Nether Fortress -> **6–7 `blaze_rod`** (12–14 `blaze_powder`) + **12+ `ender_pearl`** -> **12–14 `ender_eye`**.
   - Stronghold -> triangulate with `ender_eye`, fill portal frames (watch for lava under portal).
   - The End -> bring `water_bucket`, 64+ blocks, bow/arrows (or pillaring blocks), and shield/pumpkin; destroy all **10 End Crystals** (2 inside iron-bar cages), then damage the Dragon on the fountain perch (immune to arrows while perched; use melee crits or shielded beds).
