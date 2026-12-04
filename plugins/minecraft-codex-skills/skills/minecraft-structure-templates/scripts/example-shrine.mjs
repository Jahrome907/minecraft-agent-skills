#!/usr/bin/env node
// A worked example: a small ruined shrine built on the canvas and saved as a template.
//
//   node ./scripts/example-shrine.mjs <out.nbt> --data-version <n>
//
// Local frame: y 0 is the terrain's top (the structure is placed with project_start_to_heightmap),
// y 1 the ground floor, north is -z. Everything dug below y 0 is shifted up by normalise(), so the
// structure's start_height must sink it by the printed amount.
import { Canvas } from "./voxel-canvas.mjs";

const args = process.argv.slice(2);
const out = args[0];
const dv = Number(args[args.indexOf("--data-version") + 1]);
if (!out || !Number.isInteger(dv)) {
  console.error("usage: example-shrine.mjs <out.nbt> --data-version <n>");
  process.exit(2);
}

let seed = 1234;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (xs) => xs[Math.floor(rand() * xs.length)];
const ruin = ["minecraft:stone_bricks", "minecraft:mossy_stone_bricks", "minecraft:cracked_stone_bricks"];

const c = new Canvas();
const [cx, cz, R] = [8, 8, 7];
// footing so a dip never leaves the floor floating, then the floor and air over it
for (let x = cx - R - 1; x <= cx + R + 1; x++)
  for (let z = cz - R - 1; z <= cz + R + 1; z++) {
    if (Math.hypot(x - cx, z - cz) > R + 1.3) continue;
    for (let y = -3; y < 0; y++) c.set(x, y, z, "minecraft:dirt");
    c.set(x, 0, z, Math.hypot(x - cx, z - cz) <= R ? pick(ruin) : "minecraft:grass_block[snowy=false]");
  }
c.disc(cx, 1, cz, 2.5, "minecraft:polished_andesite");
// eight pillars, some broken, with a wall post and lantern on the whole ones
for (let i = 0; i < 8; i++) {
  const a = (i * Math.PI) / 4;
  const [x, z] = [Math.round(cx + Math.cos(a) * (R - 1)), Math.round(cz + Math.sin(a) * (R - 1))];
  const h = rand() < 0.3 ? 2 + Math.floor(rand() * 3) : 6;
  for (let y = 1; y <= h; y++) c.set(x, y, z, pick(ruin));
  if (h === 6) {
    c.set(x, 7, z, "minecraft:stone_brick_wall");
    c.set(x, 8, z, "minecraft:lantern[hanging=false,waterlogged=false]");
  }
}
// a low wall ring with a gap to the south; save() fills in the wall connections
for (let i = 0; i < 64; i++) {
  const a = (i * Math.PI * 2) / 64;
  const [x, z] = [Math.round(cx + Math.cos(a) * R), Math.round(cz + Math.sin(a) * R)];
  if (Math.abs(x - cx) <= 1 && z > cz) continue;
  if (c.empty(x, 1, z)) c.set(x, 1, z, "minecraft:mossy_stone_brick_wall");
}
// a sealed chest under the floor: a block entity rides along in the template
c.set(cx, -1, cz, "minecraft:chest[facing=south,type=single,waterlogged=false]", { id: "minecraft:chest", LootTable: "minecraft:chests/simple_dungeon" });
// explicit air so a hillside or a tree never buries the shrine
for (let x = cx - R; x <= cx + R; x++)
  for (let z = cz - R; z <= cz + R; z++)
    if (Math.hypot(x - cx, z - cz) <= R + 1) for (let y = 1; y <= 10; y++) c.setIfEmpty(x, y, z, "minecraft:air");

const [, sunk] = c.normalise();
const r = c.save(out, dv);
console.log(`${out}: ${r.blocks} blocks, ${r.states} states, size ${r.size.join("x")}, sink start_height by ${sunk}`);
