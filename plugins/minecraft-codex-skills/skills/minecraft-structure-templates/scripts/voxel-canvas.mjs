// A voxel canvas that saves as a vanilla structure template (.nbt). Node built-ins only.
//
// Blocks you never set are left out of the template, so the world's terrain stays there.
// Set "minecraft:air" where the structure must clear terrain. Templates placed by jigsaw
// structures use "known shape" placement: blocks are not updated by their neighbours, so walls,
// fences, panes and iron bars must carry their connection properties in the file. save()
// fills them in the way the game would, for any you did not set yourself.
import { writeNbt, readNbt, int, double } from "./nbt.mjs";

const SIDES = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
const NOT_FULL = ["air", "stairs", "slab", "_wall", "fence", "pane", "iron_bars", "door", "trapdoor", "lantern", "torch",
  "carpet", "flower", "bush", "sapling", "rose", "tulip", "poppy", "lily", "candle", "chain", "button", "lever", "sign",
  "banner", "pot", "water", "lava", "vine", "grass", "fern", "leaves", "ladder", "bed", "chest", "anvil", "campfire",
  "lectern", "cauldron", "bell", "rod", "head", "skull", "petals", "snow", "pressure_plate", "rail", "hopper", "dripleaf",
  "berries", "roots", "pickle", "lichen", "coral", "kelp", "seagrass", "cluster", "bud", "mushroom", "azalea", "spore",
  "cobweb", "orchid", "allium", "bluet", "daisy", "cornflower", "dandelion", "peony", "lilac", "cactus", "bamboo",
  "end_rod", "dripstone", "scaffolding"];

export function parseState(s) {
  const i = s.indexOf("[");
  let name = i < 0 ? s : s.slice(0, i);
  const props = {};
  if (i >= 0) {
    for (const kv of s.slice(i + 1, -1).split(",")) {
      if (!kv) continue;
      const [k, v] = kv.split("=");
      props[k] = v;
    }
  }
  if (!name.includes(":")) name = `minecraft:${name}`;
  return { name, props };
}

function isFull(name) {
  const n = name.split(":")[1];
  if (n === "glass" || (n.endsWith("glass") && !n.endsWith("pane"))) return true;
  return !NOT_FULL.some((k) => n.includes(k));
}

const key = (x, y, z) => `${x},${y},${z}`;

export class Canvas {
  constructor() {
    this.blocks = new Map();
    this.bes = new Map();
    this.entities = [];
  }

  set(x, y, z, state, be) {
    const k = key(x, y, z);
    this.blocks.set(k, parseState(state));
    if (be) this.bes.set(k, be);
    else this.bes.delete(k);
  }

  get(x, y, z) {
    return this.blocks.get(key(x, y, z))?.name ?? null;
  }

  empty(x, y, z) {
    const n = this.get(x, y, z);
    return n === null || n === "minecraft:air";
  }

  setIfEmpty(x, y, z, state) {
    if (this.empty(x, y, z)) this.set(x, y, z, state);
  }

  fill(x0, y0, z0, x1, y1, z1, state) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) this.set(x, y, z, state);
  }

  disc(cx, y, cz, r, state, ring = null) {
    const ri = Math.ceil(r);
    for (let dx = -ri; dx <= ri; dx++)
      for (let dz = -ri; dz <= ri; dz++) {
        const d = Math.hypot(dx, dz);
        if (d <= r + 0.3 && (ring === null || d > r - ring + 0.3)) this.set(cx + dx, y, cz + dz, state);
      }
  }

  entity(x, y, z, tag) {
    this.entities.push([x, y, z, tag]);
  }

  bounds() {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const k of this.blocks.keys()) {
      k.split(",").map(Number).forEach((v, i) => {
        lo[i] = Math.min(lo[i], v);
        hi[i] = Math.max(hi[i], v);
      });
    }
    return [lo, hi];
  }

  connect() {
    for (const [k, b] of this.blocks) {
      const n = b.name.split(":")[1];
      const wall = n.endsWith("_wall");
      const fence = n.endsWith("_fence");
      const pane = n.endsWith("_pane") || n === "iron_bars";
      if (!wall && !fence && !pane) continue;
      const [x, y, z] = k.split(",").map(Number);
      const on = {};
      for (const [side, [dx, dz]] of Object.entries(SIDES)) {
        const nb = this.blocks.get(key(x + dx, y, z + dz));
        let ok = false;
        if (nb) {
          const nn = nb.name.split(":")[1];
          if (wall) ok = nn.endsWith("_wall") || nn.endsWith("_pane") || nn === "iron_bars" || nn.endsWith("fence_gate") || isFull(nb.name);
          else if (fence) ok = (nn.endsWith("_fence") && nn.includes("nether") === n.includes("nether")) || nn.endsWith("fence_gate") || isFull(nb.name);
          else ok = nn.endsWith("_pane") || nn === "iron_bars" || nn.endsWith("_wall") || isFull(nb.name);
          if (nn.endsWith("leaves")) ok = false;
        }
        on[side] = ok;
      }
      for (const side of Object.keys(SIDES)) {
        if (!(side in b.props)) b.props[side] = wall ? (on[side] ? "low" : "none") : String(on[side]);
      }
      if (wall && !("up" in b.props)) {
        const straight = (on.north && on.south && !on.east && !on.west) || (on.east && on.west && !on.north && !on.south);
        const above = this.blocks.get(key(x, y + 1, z))?.name ?? "";
        const post = /_wall|lantern|torch|candle/.test(above);
        b.props.up = String(!straight || post);
      }
      if (!("waterlogged" in b.props)) b.props.waterlogged = "false";
    }
  }

  // Shift so the minimum corner is 0,0,0; returns the shift applied, which a jigsaw structure
  // with start_height needs (sink it by the y shift).
  normalise() {
    const [lo] = this.bounds();
    const [sx, sy, sz] = lo.map((v) => -Math.min(v, 0));
    if (!sx && !sy && !sz) return [0, 0, 0];
    const move = (m) => new Map([...m].map(([k, v]) => {
      const [x, y, z] = k.split(",").map(Number);
      return [key(x + sx, y + sy, z + sz), v];
    }));
    this.blocks = move(this.blocks);
    this.bes = move(this.bes);
    this.entities = this.entities.map(([x, y, z, t]) => [x + sx, y + sy, z + sz, t]);
    return [sx, sy, sz];
  }

  save(path, dataVersion) {
    if (!Number.isInteger(dataVersion)) throw new Error("pass the target version's DataVersion");
    this.connect();
    const [lo, hi] = this.bounds();
    if (lo.some((v) => v < 0)) throw new Error("negative coordinates: call normalise() first");
    const palette = [];
    const index = new Map();
    const blocks = [];
    const keys = [...this.blocks.keys()].map((k) => k.split(",").map(Number))
      .sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
    for (const [x, y, z] of keys) {
      const k = key(x, y, z);
      const { name, props } = this.blocks.get(k);
      const sorted = Object.fromEntries(Object.entries(props).sort());
      const id = name + JSON.stringify(sorted);
      if (!index.has(id)) {
        index.set(id, palette.length);
        palette.push(Object.keys(sorted).length ? { Name: name, Properties: sorted } : { Name: name });
      }
      const entry = { pos: [int(x), int(y), int(z)], state: int(index.get(id)) };
      if (this.bes.has(k)) entry.nbt = this.bes.get(k);
      blocks.push(entry);
    }
    const entities = this.entities.map(([x, y, z, tag]) => ({
      pos: [double(x), double(y), double(z)],
      blockPos: [int(Math.floor(x)), int(Math.floor(y)), int(Math.floor(z))],
      nbt: tag,
    }));
    writeNbt(path, { DataVersion: int(dataVersion), size: hi.map((v) => int(v + 1)), palette, blocks, entities });
    return { blocks: blocks.length, states: palette.length, size: hi.map((v) => v + 1) };
  }

  static load(path) {
    const root = readNbt(path);
    const c = new Canvas();
    for (const b of root.blocks) {
      const p = root.palette[b.state];
      c.blocks.set(key(...b.pos), { name: p.Name, props: { ...(p.Properties ?? {}) } });
      if (b.nbt) c.bes.set(key(...b.pos), b.nbt);
    }
    return c;
  }
}
