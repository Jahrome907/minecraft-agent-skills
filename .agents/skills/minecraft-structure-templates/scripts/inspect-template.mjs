#!/usr/bin/env node
// Static checks for a structure template (.nbt) before you place it in a world.
//
//   node ./scripts/inspect-template.mjs <file.nbt> [--be <block-entity-id>]... [--radius <id>=<n>]
//
// Prints size, DataVersion, block and palette counts, block entities, and the warnings that
// commonly break placed structures: walls/fences/panes without connection properties, and dry
// waterloggable blocks (these get waterlogged if the world had water there when placed).
// --be lists every block entity with that id and its position; --radius checks that every
// block with the given id lies within n blocks of each block entity listed with --be.
// It cannot tell you how the template looks or behaves in game: place it to check that.
import { readNbt } from "./nbt.mjs";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--") && !args[args.indexOf(a) - 1]?.startsWith("--"));
if (!file) {
  console.error("usage: inspect-template.mjs <file.nbt> [--be <id>]... [--radius <block-id>=<n>]");
  process.exit(2);
}
const wantBe = [];
const radius = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--be") wantBe.push(args[++i]);
  if (args[i] === "--radius") {
    const [id, n] = args[++i].split("=");
    radius.push([id, Number(n)]);
  }
}

const root = readNbt(file);
const pal = root.palette ?? root.palettes?.[0];
if (!pal) {
  console.error("no palette: not a structure template");
  process.exit(1);
}
const counts = new Map();
const bes = [];
let unconnected = 0;
let dryWaterloggable = 0;
for (const b of root.blocks) {
  const p = pal[b.state];
  counts.set(p.Name, (counts.get(p.Name) ?? 0) + 1);
  const props = p.Properties ?? {};
  const n = p.Name.split(":")[1];
  if ((n.endsWith("_wall") || n.endsWith("_fence") || n.endsWith("_pane") || n === "iron_bars") && !("north" in props)) unconnected++;
  if (props.waterlogged === "false") dryWaterloggable++;
  if (b.nbt) bes.push([b.nbt.id ?? p.Name, b.pos, b.nbt]);
}

console.log(`${file}`);
console.log(`  DataVersion ${root.DataVersion}, size ${root.size.join("x")}, ${root.blocks.length} blocks, ${pal.length} states, ${root.entities?.length ?? 0} entities`);
const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8);
console.log(`  most used: ${top.map(([k, v]) => `${k.replace("minecraft:", "")} ${v}`).join(", ")}`);
const beIds = new Map();
for (const [id] of bes) beIds.set(id, (beIds.get(id) ?? 0) + 1);
console.log(`  block entities: ${[...beIds].map(([k, v]) => `${k} x${v}`).join(", ") || "none"}`);
for (const id of wantBe) {
  for (const [bid, pos, tag] of bes.filter(([bid]) => bid === id)) {
    const extra = Object.entries(tag).filter(([k]) => k !== "id").map(([k, v]) => `${k}=${JSON.stringify(v, (_, x) => (typeof x === "bigint" ? Number(x) : x))}`);
    console.log(`  ${bid} at ${pos.join(",")} ${extra.join(" ")}`);
  }
}
let failed = false;
for (const [blockId, n] of radius) {
  const targets = root.blocks.filter((b) => pal[b.state].Name === blockId).map((b) => b.pos);
  for (const [bid, pos] of bes.filter(([bid]) => wantBe.includes(bid))) {
    const far = targets.map((t) => [t, Math.hypot(t[0] - pos[0], t[1] - pos[1], t[2] - pos[2])]).filter(([, d]) => d > n);
    console.log(`  ${blockId}: ${targets.length} within reach of ${bid} at ${pos.join(",")}? ${far.length ? `NO, ${far.length} beyond ${n}` : "yes"}`);
    if (far.length) failed = true;
  }
}
if (unconnected) console.log(`  WARN ${unconnected} walls/fences/panes without connection properties (they stay unconnected posts)`);
if (dryWaterloggable) console.log(`  NOTE ${dryWaterloggable} dry waterloggable blocks: placed where the world has water they waterlog and can flood (see references/waterlogging.md)`);
process.exit(failed ? 1 : 0);
