/**
 * Backfill safeguard tests
 *
 * Exercises DatabaseStorage.buildBackfillInserts — the real production
 * function that encodes the two critical invariants of
 * backfillChapterCompletionsFromProgress:
 *
 *   1. Users with bibleCompletions > 0 (run 2+) receive zero inserts.
 *   2. First-run users always get records with runNumber = 1.
 *
 * No database connection is required because buildBackfillInserts is a
 * pure static method.
 */

import { DatabaseStorage } from "../storage.js";

const buildBackfillInserts = DatabaseStorage.buildBackfillInserts;

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string): void {
  if (condition) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}`);
    failed++;
  }
}

function assertEqual<T>(actual: T, expected: T, label: string): void {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  assert(ok, `${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

// ── Test 1: run-2 user (bibleCompletions=1) gets zero inserts ─────────────

console.log("\nTest 1: user with bibleCompletions=1 gets 0 inserts");
{
  const result = buildBackfillInserts(
    "user-run2",
    1,
    ["Genesis:1", "Genesis:2", "Matthew:1"],
    new Set(),
  );
  assertEqual(result.length, 0, "no records inserted");
}

// ── Test 2: run-4 user (bibleCompletions=3) gets zero inserts ─────────────

console.log("\nTest 2: user with bibleCompletions=3 gets 0 inserts");
{
  const result = buildBackfillInserts(
    "user-run4",
    3,
    ["Psalms:23", "Revelation:22"],
    new Set(),
  );
  assertEqual(result.length, 0, "no records inserted for run-4 user");
}

// ── Test 3: first-run user gets inserts with runNumber = 1 ───────────────

console.log("\nTest 3: first-run user (bibleCompletions=0) gets inserts with runNumber=1");
{
  const result = buildBackfillInserts(
    "user-run1",
    0,
    ["Genesis:1", "Genesis:2", "Exodus:1"],
    new Set(),
  );
  assertEqual(result.length, 3, "all 3 chapters inserted");
  assert(result.every(r => r.runNumber === 1), "every record has runNumber=1");
  assert(result.every(r => r.userId === "user-run1"), "all records belong to correct user");
}

// ── Test 4: runNumber is always 1 even if caller somehow passes a different
//            bibleCompletions=0 alongside a supposedly advanced run ─────────

console.log("\nTest 4: runNumber stays 1 when bibleCompletions=0 regardless of chapter data");
{
  const result = buildBackfillInserts(
    "user-anomaly",
    0,
    ["Matthew:1"],
    new Set(),
  );
  assertEqual(result.length, 1, "1 record inserted");
  assert(result[0].runNumber === 1, "runNumber is 1");
}

// ── Test 5: mixed call — confirm run-2 returns [] while run-1 returns data ─

console.log("\nTest 5: run-2 user returns empty; run-1 user returns populated list");
{
  const run2 = buildBackfillInserts("run2", 1, ["Genesis:1", "Psalms:1"], new Set());
  const run1 = buildBackfillInserts("run1", 0, ["Genesis:1", "Psalms:1"], new Set());

  assertEqual(run2.length, 0, "run-2 user: 0 inserts");
  assertEqual(run1.length, 2, "run-1 user: 2 inserts");
  assert(run1.every(r => r.runNumber === 1), "run-1 inserts all have runNumber=1");
}

// ── Test 6: existing keys are excluded from inserts ──────────────────────

console.log("\nTest 6: chapters already in existingKeys are excluded");
{
  const existingKeys = new Set(["Genesis:1"]);
  const result = buildBackfillInserts(
    "user-partial",
    0,
    ["Genesis:1", "Genesis:2"],
    existingKeys,
  );
  assertEqual(result.length, 1, "only 1 new chapter inserted");
  assert(result[0].bookName === "Genesis" && result[0].chapter === 2, "correct chapter inserted");
}

// ── Summary ──────────────────────────────────────────────────────────────

console.log(`\n${"─".repeat(60)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  console.error("\nOne or more backfill safeguard tests FAILED.");
  process.exit(1);
} else {
  console.log("\nAll backfill safeguard tests passed.");
  process.exit(0);
}
