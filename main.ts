'use strict';
// u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96 — Single Scan Dedupe.
//
// One indexOf scan finds line boundaries; every row costs exactly one Set probe;
// kept rows are remembered as [start, end) ranges and the output is rebuilt by
// copying bytes out of the original buffer — no split array, no join, no
// re-encoding. latin1 maps one byte to one char, so string offsets are byte
// offsets and kept lines keep their exact bytes (a CRLF "\r" stays part of the
// whole-line key, so CRLF and LF rows are distinct and both survive verbatim).

const fs = require('fs');

function dedupe(raw) {
  const text = raw.toString('latin1');
  let n = text.length;
  // Drop exactly one trailing newline when the text ends "\n\n": the phantom
  // line after a final blank line must never be scanned as a data row
  // ("row\n\n" scans as "row\n"; "row\n\n\n" still keeps one empty row).
  if (text.endsWith('\n\n')) n--;
  const seen = new Set();
  const starts = [];
  const ends = [];
  let total = 0;

  // Header = first line, printed once, unchanged. Pre-seeding the Set with it
  // also drops any duplicate of the header found among the data rows.
  let hEnd = -1;
  let i = 0;
  if (i < n) {
    const nl = text.indexOf('\n', i);
    hEnd = nl === -1 ? n : nl; // header may lack a trailing newline
    seen.add(text.slice(0, hEnd));
    total = hEnd + 1; // header bytes + newline
    i = hEnd + 1; // one past the newline; n + 1 (no trailing newline) also exits
  }

  // Data rows: whole-line keys, keep-first in original order. The scan stops
  // right after a trailing newline, which ignores exactly the single trailing
  // empty line (the same trailing pop the split-based reference performs).
  while (i < n) {
    const nl = text.indexOf('\n', i);
    const e = nl === -1 ? n : nl;
    const key = text.slice(i, e);
    if (!seen.has(key)) {
      seen.add(key);
      starts.push(i);
      ends.push(e);
      total += e - i + 1; // row bytes + newline
    }
    i = e + 1; // one past the newline; n + 1 (last line bare) also exits
  }

  // Rebuild output from kept ranges only; every output line ends with a newline.
  const out = Buffer.allocUnsafe(total);
  let o = 0;
  if (hEnd >= 0) {
    raw.copy(out, 0, 0, hEnd);
    out[hEnd] = 10; // '\n'
    o = hEnd + 1;
  }
  for (let k = 0; k < starts.length; k++) {
    const s = starts[k];
    const e = ends[k];
    raw.copy(out, o, s, e);
    o += e - s;
    out[o++] = 10;
  }
  return out;
}

// ---- runner ----
// program/v1: read the single <id>.in from the input dir, write <id>.out with
// the same basename to the output dir. stdin -> stdout only when no .in file.
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

let inName = null;
try {
  const names = fs.readdirSync(inDir).sort();
  for (let k = 0; k < names.length; k++) {
    if (names[k].endsWith('.in')) {
      inName = names[k];
      break;
    }
  }
} catch (err) {
  // unreadable or missing input dir -> stdin fallback below
}

if (inName !== null) {
  const out = dedupe(fs.readFileSync(inDir + '/' + inName));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outDir + '/' + inName.slice(0, -3) + '.out', out);
} else {
  fs.writeSync(1, dedupe(fs.readFileSync(0)));
}
