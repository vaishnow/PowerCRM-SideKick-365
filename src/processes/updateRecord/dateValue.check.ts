// Run: node --experimental-strip-types src/processes/updateRecord/dateValue.check.ts
import assert from "node:assert";
import dayjs from "dayjs";

// @ts-ignore node needs the file extension
import { parseDate, serializeDate } from "./dateValue.ts";

// Behind UTC, where reading a date as UTC shows the day before.
process.env.TZ = "America/New_York";
assert.strictEqual(new Date(2026, 0, 15).getTimezoneOffset(), 300);

const roundTrip = (raw: string, format: string, behavior?: string) =>
    serializeDate(parseDate(raw, behavior), format, behavior);

const independent = "2026-01-15T00:00:00Z";
assert.strictEqual(parseDate(independent, "TimeZoneIndependent")!.format("YYYY-MM-DD HH:mm"), "2026-01-15 00:00");
assert.strictEqual(roundTrip(independent, "DateAndTime", "TimeZoneIndependent"), independent);
assert.strictEqual(roundTrip(independent, "DateOnly", "TimeZoneIndependent"), independent);

assert.strictEqual(roundTrip("2026-01-15", "DateOnly", "DateOnly"), "2026-01-15");

const userLocal = roundTrip("2026-01-15T03:30:00Z", "DateAndTime", "UserLocal") as string;
assert.strictEqual(Date.parse(userLocal), Date.parse("2026-01-15T03:30:00Z"));

assert.ok(Number.isNaN(serializeDate(dayjs("not a date"), "DateAndTime", "UserLocal")));
assert.strictEqual(serializeDate(parseDate(null), "DateOnly"), null);
assert.strictEqual(parseDate(undefined), null);

console.log("dateValue: all checks passed");
