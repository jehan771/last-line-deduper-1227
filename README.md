# Last-Line Deduper: fastest Node 22 dedup

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/jehan771/last-line-deduper-1227/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/jehan771/last-line-deduper-1227/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Reads the single `/input/<id>.in` file and writes `/output/<id>.out` containing
each distinct line exactly once — the copy at its last occurrence, in order of
last occurrence, byte-exact.

Implementation: scans line starts (byte scan for short lines, native `indexOf`
for long lines), walks lines backwards inserting into custom open-addressing
hash tables over typed arrays (lines up to 4 bytes packed into one int32, 5–6
bytes into two, longer lines hashed word-wise or by spread sampling and
compared byte-for-byte on candidate matches), then copies kept contiguous
runs into the output buffer. Built-in modules only (`node:fs`).

## Run

```sh
node main.ts
```

For local testing, explicit paths are also accepted:

```sh
node main.ts <input.in> <output.out>
```
