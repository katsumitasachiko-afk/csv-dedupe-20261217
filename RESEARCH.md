# RESEARCH — u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96

Date: 2026-12-17. Fresh repo: csv-dedupe-20261217. All experiments, fixtures and
benchmarks live in the session work directory; nothing test-shaped is committed.

## 1. Requirements and gate

Entrypoint and runtime.

- Entrypoint is main.ts at the repository root, executed by the grader as
  node main.ts. Node 22, plain JavaScript: CommonJS only (const fs = require('fs')),
  zero TypeScript syntax — no import statements, no type annotations, no interfaces,
  no top-level await — so the file runs under a bare node invocation with type
  stripping treating it as an ordinary script.
- Standard library only. No npm dependencies, no build step, no extra runtime files.

Protocol (program/v1).

- The grader places exactly one input file, named id.in, in /input. The program must
  read that single file and write id.out (same basename, .in swapped for .out) into
  /output. stdin and stdout are NOT used by the grader.
- MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR override the directories and default to
  /input and /output.
- A stdin-to-stdout fallback exists only when no .in file is present.

Exact transform (the gate — every bullet is a correctness requirement).

- The header (first line) is printed once, unchanged.
- Exact duplicate DATA rows are removed, keeping the first occurrence in original
  order; output order is original input order.
- Rows are compared as whole lines, byte for byte, including any carriage return.
- A single trailing empty line is ignored (the phantom line produced by a final
  newline).
- Every output line ends with a newline.
- Edge cases that decide correctness: header-only file with and without a trailing
  newline; empty input must produce empty output; last line without a newline;
  trailing blank line; a duplicate of the header among data rows (the header is
  printed ONCE, the duplicate is dropped); empty data rows (the first one is kept);
  CRLF input (the \r stays part of the line so bytes are preserved, and a CR-terminated
  row is a different whole line from its LF twin); very long lines.

Constraints and determinism.

- Repository cap: 1 MiB total. This repo stays around 15 KB of plain text: research,
  entrypoint, readme, license, owner pointer. No fixtures, no tests, no binaries.
- Deterministic, byte-identical reruns: no randomness, no clock reads, no locale
  dependence, and no reliance on hash iteration order — the Set is only probed,
  never iterated, so repeated runs over the same input produce identical bytes.

## 2. Field, rank and saturation (blind, honest)

Field and visibility. 9,619 submissions are in the field. Rival titles are visible;
rival contents are withheld (blind rounds where applicable). Rank is decided by the
house pairwise judge; nothing is claimed about any specific rival implementation —
only the published counts below are used, and they are taken as given.

Published saturation counts.

- 1,607 titles use a Set-keyed duplicate filter.
- about 2,500 titles are one-pass implementations.

Saturation check (written): the dominant cluster is split('\n') -> Set -> join('\n')
— build every line string, filter through a Set, re-join everything. Entering that
cluster with the same shape would make this entry indistinguishable from thousands
of titles on both correctness and speed, so differentiation must come from the scan,
the probe cost, and the output path — not from the dedupe idea itself, which is
saturated.

Winner pattern inferred for this saturated field: a single indexOf scan for line
boundaries (no split array), exactly one Set probe per row, materialized slices only
for kept rows, and latin1 decoding (one byte per char, byte-preserving) so the output
is rebuilt from the original buffer instead of re-encoding or re-joining every line.
This entry implements exactly that pattern.

## 3. Rules that apply (stated honestly)

- Force_Last: the last submission is the one that stands for the entry. All iteration
  and fixing happens before it; the final repo state is what gets judged.
- Quota: 5 submissions per day. Plan: one polished entry first; further submissions
  only if self-testing finds a real defect worth a revision.
- Blind rounds where applicable: rival sources stay hidden, so no rival-specific
  tuning is possible or claimed; only published counts inform positioning.
- Timing: the house judge measures cpu_us, median of 3 runs, net of a null entry —
  the cost of a do-nothing entry is subtracted, so pairwise comparison measures real
  work. Lean programs still influence the measurable part through fewer allocations
  and fewer syscalls; the startup floor itself is cancelled by the subtraction.
- Tie handling: the brief does not specify a tie-breaker; nothing tie-specific is
  assumed. Byte-identical deterministic reruns keep any tie a genuine tie rather
  than a coin flip between runs.
- Double-cost: applies to prompt-tier entries, not program entries — n/a for this
  program entry.

## 4. Judge criteria (quoted, in order)

The house judge is pairwise and evaluates, in this order:

1. correctness of dedupe logic — exactness first: byte-exact output on every edge
   case listed in section 1.
2. speed and leanness — then lowest CPU: cpu_us median of 3 net of null entry, lean
   allocations, few syscalls.
3. clarity — readable, small, commented code.

Weight follows that order: a faster entry with any correctness gap loses to a
correct one; clarity matters in presentation and review, never above exactness.

## 5. Candidates, scoring and choice

Scored against criteria 1 and 2 first (criterion 3 breaks presentational ties).
Each risk is classified veto (disqualifying) or revise (fixable before Force_Last).

C1 — split + Set + join (the saturated cluster).

- Criterion 1: correct with the standard pop of one trailing empty line; the most
  well-trodden shape in the field.
- Criterion 2: allocates every line string, an array of all lines, and then joins
  them again — the heaviest allocation profile of the survivors.
- Risk: zero differentiation inside the ~1,607-title Set cluster plus the slowest
  output path — veto.

C2 — single indexOf scan, one Set probe per row, ranges for kept rows, byte-copy
output, latin1.

- Criterion 1: whole-line keys keep the CRLF carriage return, so bytes are preserved
  and CR-terminated rows stay distinct from LF rows; the header is pre-seeded into
  the Set, which both prints it once and drops later duplicates of it through the
  same probe; the scan stopping right after a trailing newline ignores exactly the
  single trailing empty line; empty input falls through with no header and zero
  output bytes.
- Criterion 2: one native indexOf per line, no split array, no join; only kept rows
  are copied, once, into one exactly-sized buffer; one write syscall.
- Risk: ordinary off-by-one care around line boundaries — revise (closed by edge
  tests plus fuzzing against a split-based reference).

C3 — numeric-fingerprint probe (hash-only, no content keys).

- Criterion 2: zero per-row allocation, the fastest conceivable probe.
- Risk: a fingerprint collision silently merges two different rows — a latent
  correctness hole against blind test data; exact verification would reintroduce
  the comparison cost — veto (exactness outranks speed, per criterion order).

C4 — full line array plus a Map from line to first index.

- Criterion 1: correct.
- Criterion 2: same allocations as C1 plus Map overhead; strictly dominated — veto.

Choice: C2. It is exact by construction (real content keys, not fingerprints), it
removes the two dominant allocations of the saturated cluster (the split array and
the final join), it copies only kept rows, and it stays short enough to remain
clear — the best available position on all three criteria given the saturated field.

3-word angle: Single Scan Dedupe
Criterion 1: correctness of dedupe logic -> byte-identical edge-proof output
Criterion 2: speed and leanness -> one indexOf scan, one Set probe per row
