// Minimal NBT reader/writer for structure templates (gzip, big-endian). Node built-ins only.
//
// Writing: a JS object is a compound, a string is a string, an array is a list, a bare
// number is an Int. Wrap anything else: byte(1), short(2), long(3n), float(0.5), double(0.5),
// intArray([1, 2]), longArray([1n]). An empty list is written with element type End.
import { gzipSync, gunzipSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";

const T = { END: 0, BYTE: 1, SHORT: 2, INT: 3, LONG: 4, FLOAT: 5, DOUBLE: 6, BYTE_ARRAY: 7, STRING: 8, LIST: 9, COMPOUND: 10, INT_ARRAY: 11, LONG_ARRAY: 12 };

class Typed {
  constructor(type, value) {
    this.type = type;
    this.value = value;
  }
}

export const byte = (v) => new Typed(T.BYTE, v);
export const short = (v) => new Typed(T.SHORT, v);
export const int = (v) => new Typed(T.INT, v);
export const long = (v) => new Typed(T.LONG, BigInt(v));
export const float = (v) => new Typed(T.FLOAT, v);
export const double = (v) => new Typed(T.DOUBLE, v);
export const intArray = (v) => new Typed(T.INT_ARRAY, v);
export const longArray = (v) => new Typed(T.LONG_ARRAY, v.map(BigInt));

function typeOf(v) {
  if (v instanceof Typed) return v.type;
  if (typeof v === "string") return T.STRING;
  if (typeof v === "number") return T.INT;
  if (typeof v === "boolean") return T.BYTE;
  if (Array.isArray(v)) return T.LIST;
  if (v && typeof v === "object") return T.COMPOUND;
  throw new Error(`cannot encode ${v}`);
}

class Writer {
  constructor() {
    this.parts = [];
  }
  raw(buf) {
    this.parts.push(buf);
  }
  num(type, v) {
    const sizes = { [T.BYTE]: 1, [T.SHORT]: 2, [T.INT]: 4, [T.LONG]: 8, [T.FLOAT]: 4, [T.DOUBLE]: 8 };
    const b = Buffer.alloc(sizes[type]);
    if (type === T.BYTE) b.writeInt8(Number(v));
    else if (type === T.SHORT) b.writeInt16BE(v);
    else if (type === T.INT) b.writeInt32BE(v);
    else if (type === T.LONG) b.writeBigInt64BE(BigInt(v));
    else if (type === T.FLOAT) b.writeFloatBE(v);
    else b.writeDoubleBE(v);
    this.raw(b);
  }
  str(s) {
    const b = Buffer.from(s, "utf8");
    this.num(T.SHORT, b.length);
    this.raw(b);
  }
  payload(type, v) {
    const val = v instanceof Typed ? v.value : v;
    switch (type) {
      case T.BYTE: return this.num(T.BYTE, typeof val === "boolean" ? (val ? 1 : 0) : val);
      case T.SHORT: case T.INT: case T.LONG: case T.FLOAT: case T.DOUBLE: return this.num(type, val);
      case T.STRING: return this.str(val);
      case T.INT_ARRAY: this.num(T.INT, val.length); return val.forEach((x) => this.num(T.INT, x));
      case T.LONG_ARRAY: this.num(T.INT, val.length); return val.forEach((x) => this.num(T.LONG, x));
      case T.LIST: {
        const et = val.length ? typeOf(val[0]) : T.END;
        this.num(T.BYTE, et);
        this.num(T.INT, val.length);
        return val.forEach((x) => this.payload(et, x));
      }
      case T.COMPOUND:
        for (const [k, x] of Object.entries(val)) {
          if (x === undefined) continue;
          const t = typeOf(x);
          this.num(T.BYTE, t);
          this.str(k);
          this.payload(t, x);
        }
        return this.num(T.BYTE, T.END);
      default:
        throw new Error(`unsupported tag ${type}`);
    }
  }
}

export function writeNbt(path, root) {
  const w = new Writer();
  w.num(T.BYTE, T.COMPOUND);
  w.str("");
  w.payload(T.COMPOUND, root);
  writeFileSync(path, gzipSync(Buffer.concat(w.parts)));
}

export function readNbt(path) {
  let buf = readFileSync(path);
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  let o = 0;
  const rd = {
    [T.BYTE]: () => buf.readInt8((o += 1) - 1),
    [T.SHORT]: () => buf.readInt16BE((o += 2) - 2),
    [T.INT]: () => buf.readInt32BE((o += 4) - 4),
    [T.LONG]: () => buf.readBigInt64BE((o += 8) - 8),
    [T.FLOAT]: () => buf.readFloatBE((o += 4) - 4),
    [T.DOUBLE]: () => buf.readDoubleBE((o += 8) - 8),
  };
  const str = () => {
    const n = buf.readUInt16BE(o);
    o += 2;
    const s = buf.toString("utf8", o, o + n);
    o += n;
    return s;
  };
  const payload = (t) => {
    if (rd[t]) return rd[t]();
    if (t === T.STRING) return str();
    if (t === T.BYTE_ARRAY || t === T.INT_ARRAY || t === T.LONG_ARRAY) {
      const n = rd[T.INT]();
      const et = t === T.BYTE_ARRAY ? T.BYTE : t === T.INT_ARRAY ? T.INT : T.LONG;
      return Array.from({ length: n }, () => rd[et]());
    }
    if (t === T.LIST) {
      const et = rd[T.BYTE]();
      const n = rd[T.INT]();
      return Array.from({ length: n }, () => payload(et));
    }
    if (t === T.COMPOUND) {
      const out = {};
      for (;;) {
        const ct = rd[T.BYTE]();
        if (ct === T.END) return out;
        const k = str();
        out[k] = payload(ct);
      }
    }
    throw new Error(`bad tag ${t} at ${o}`);
  };
  if (rd[T.BYTE]() !== T.COMPOUND) throw new Error("root is not a compound");
  str();
  return payload(T.COMPOUND);
}
