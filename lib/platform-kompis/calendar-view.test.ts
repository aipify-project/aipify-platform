import assert from "node:assert/strict";
import test from "node:test";
import {
  dateKeyInTimeZone,
  monthGridKeys,
  shiftMonth,
  weekDayKeys,
} from "./calendar-view";

test("calendar timezone keeps Oslo date across UTC midnight", () => {
  assert.equal(dateKeyInTimeZone("2026-12-20T23:30:00.000Z", "Europe/Oslo"), "2026-12-21");
  assert.equal(dateKeyInTimeZone("2026-12-20T23:30:00.000Z", "UTC"), "2026-12-20");
});

test("month grid is Monday-first and covers 42 days", () => {
  const keys = monthGridKeys(2026, 12);
  assert.equal(keys.length, 42);
  assert.equal(keys[0], "2026-11-30");
  assert.equal(keys[1], "2026-12-01");
});

test("week keys start on Monday", () => {
  assert.deepEqual(weekDayKeys("2026-12-20"), [
    "2026-12-14",
    "2026-12-15",
    "2026-12-16",
    "2026-12-17",
    "2026-12-18",
    "2026-12-19",
    "2026-12-20",
  ]);
});

test("month shift wraps year", () => {
  assert.deepEqual(shiftMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftMonth(2026, 1, -1), { year: 2025, month: 12 });
});
