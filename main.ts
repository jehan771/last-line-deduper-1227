// Last-Line Deduper: keep only the last occurrence of each distinct line,
// in order of last occurrence. Byte-exact comparison throughout.
// Strategy: scan line starts (byte scan for short lines, native indexOf for
// long lines), walk lines backwards inserting into custom open-addressing
// hash tables over typed arrays (lines <=4 bytes packed into one int32,
// 5-6 bytes into two, longer lines hashed word-wise / sampled and compared
// byte-for-byte on candidate matches), then copy kept runs to the output.
const fs = require("node:fs");
let inp, outp;
if (process.argv[2]) { inp = process.argv[2]; outp = process.argv[3]; }
else { const f = fs.readdirSync("/input").find(x => x.endsWith(".in")); inp = "/input/" + f; outp = "/output/" + f.slice(0, -3) + ".out"; }
const buf = fs.readFileSync(inp);
const n = buf.length;
let startsCap = Math.max(1024, n >> 2);
let starts = new Int32Array(startsCap);
let lines = 0;
starts[lines++] = 0;
// probe average line length to pick the scan method
let probePos = -1, probeCount = 0;
while (probeCount < 128 && probePos < 65536) {
  const i = buf.indexOf(10, probePos + 1);
  if (i === -1) { probePos = n; break; }
  probePos = i; probeCount++;
}
if (probeCount > 0 && probePos / probeCount >= 20) {
  let i = -1;
  while ((i = buf.indexOf(10, i + 1)) !== -1 && i + 1 < n) {
    if (lines === startsCap) { const ns = new Int32Array(startsCap << 1); ns.set(starts); starts = ns; startsCap <<= 1; }
    starts[lines++] = i + 1;
  }
} else {
  for (let i = 0; i < n - 1; i++) {
    if (buf[i] === 10) {
      if (lines === startsCap) { const ns = new Int32Array(startsCap << 1); ns.set(starts); starts = ns; startsCap <<= 1; }
      starts[lines++] = i + 1;
    }
  }
}
let cap = 1024, bits = 10;
while (cap < lines * 1.3) { cap <<= 1; bits++; }
const shift = 32 - bits;
const mask = cap - 1;
const aTab = new Int32Array(cap);
const sTab = new Int32Array(cap * 2);
const lTab = new Int32Array(cap * 2);
const kept = new Uint8Array(lines);
let total = 0;
let end = n;
for (let li = lines - 1; li >= 0; li--) {
  const start = starts[li];
  const len = end - 1 - start;
  let dup = false;
  if (len <= 4) {
    // No NUL bytes in input, so zero padding is unambiguous.
    let lo = buf[start];
    if (len > 1) lo |= buf[start + 1] << 8;
    if (len > 2) lo |= buf[start + 2] << 16;
    if (len > 3) lo |= buf[start + 3] << 24;
    let idx = Math.imul(lo, 2654435761) >>> shift;
    while (true) {
      const elo = aTab[idx];
      if (elo === 0) { aTab[idx] = lo; break; }
      if (elo === lo) { dup = true; break; }
      idx = (idx + 1) & mask;
    }
  } else if (len <= 6) {
    const lo = buf[start] | (buf[start + 1] << 8) | (buf[start + 2] << 16) | (buf[start + 3] << 24);
    let hi = buf[start + 4];
    if (len > 5) hi |= buf[start + 5] << 8;
    let idx = Math.imul(lo ^ hi, 2654435761) >>> shift;
    while (true) {
      const j = idx << 1;
      const elo = sTab[j];
      if (elo === 0) { sTab[j] = lo; sTab[j + 1] = hi; break; }
      if (elo === lo && sTab[j + 1] === hi) { dup = true; break; }
      idx = (idx + 1) & mask;
    }
  } else {
    let h = len ^ 0x9e3779b9;
    if (len <= 64) {
      let k = 0;
      for (; k + 4 <= len; k += 4) {
        const w = buf[start + k] | (buf[start + k + 1] << 8) | (buf[start + k + 2] << 16) | (buf[start + k + 3] << 24);
        h = Math.imul(h ^ w, 2654435761);
      }
      if (k < len) {
        let w = buf[start + k];
        if (k + 1 < len) w |= buf[start + k + 1] << 8;
        if (k + 2 < len) w |= buf[start + k + 2] << 16;
        h = Math.imul(h ^ w, 2654435761);
      }
    } else {
      // sample 16 word positions spread across the line
      for (let s = 0; s < 16; s++) {
        const p = start + (((len - 4) * s) >> 4);
        const w = buf[p] | (buf[p + 1] << 8) | (buf[p + 2] << 16) | (buf[p + 3] << 24);
        h = Math.imul(h ^ w, 2654435761);
      }
    }
    let idx = h >>> shift;
    while (true) {
      const j = idx << 1;
      const slot = lTab[j];
      if (slot === 0) { lTab[j] = start + 1; lTab[j + 1] = len; break; }
      if (lTab[j + 1] === len) {
        const s2 = slot - 1;
        let eq = true;
        for (let i = 0; i < len; i++) if (buf[start + i] !== buf[s2 + i]) { eq = false; break; }
        if (eq) { dup = true; break; }
      }
      idx = (idx + 1) & mask;
    }
  }
  if (!dup) { kept[li] = 1; total += end - start; }
  end = start;
}
const out = Buffer.allocUnsafe(total);
let pos = 0;
let runStart = -1, runEnd = -1;
for (let li = 0; li < lines; li++) {
  if (!kept[li]) continue;
  const start = starts[li];
  const e = li + 1 < lines ? starts[li + 1] : n;
  if (runStart !== -1 && start === runEnd) { runEnd = e; continue; }
  if (runStart !== -1) {
    if (runEnd - runStart >= 64) { buf.copy(out, pos, runStart, runEnd); pos += runEnd - runStart; }
    else for (let i = runStart; i < runEnd; i++) out[pos++] = buf[i];
  }
  runStart = start; runEnd = e;
}
if (runStart !== -1) {
  if (runEnd - runStart >= 64) buf.copy(out, pos, runStart, runEnd);
  else for (let i = runStart; i < runEnd; i++) out[pos++] = buf[i];
}
fs.writeFileSync(outp, out);
