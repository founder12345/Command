import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  week,
  events,
  ms,
  availability,
  toggle,
  done,
  safe,
  average,
  occurs,
} from "./model.ts";
import { derive, open, seal } from "./vault.ts";
import { rules, readICS } from "./imports.ts";
const s = initial(),
  d = "2027-01-04";
test("A/B and overrides", () => {
  assert.equal(week(d, s), "A");
  assert.equal(week("2027-01-11", s), "B");
  assert.equal(
    week("2027-01-13", { ...s, overrides: { "2027-01-11": "A" } }),
    "A",
  );
});
test("classes skip school breaks and edited dates", () => {
  const [i] = rules(
    "EPS | 2027-01-04 | 08:00 | 09:00 | | Gym | Weekly | 2027-06-30",
    s.zone,
  );
  assert(occurs(i, d, s));
  assert(!occurs(i, "2027-02-08", s));
  assert(!occurs({ ...i, skip: d }, d, s));
  assert.throws(() => rules("Unknown", s.zone));
});
test("DST and zone conversion", () => {
  assert.equal(
    ms("2027-03-28", "10:00", s.zone) - ms("2027-03-27", "10:00", s.zone),
    23 * 3600000,
  );
  assert.equal(
    events(
      {
        ...s,
        items: [
          { kind: "Event", date: d, start: "09:00", end: "11:00", zone: "UTC" },
        ],
      },
      d,
    )[0].start,
    "10:00",
  );
});
test("calendar conflict and free slots", () => {
  assert.deepEqual(
    availability([
      { start: "08:00", end: "10:00" },
      { start: "09:00", end: "11:00" },
    ]),
    { conflicts: 1, gaps: [[660, 1200]] },
  );
});
test("ICS handles UTC and skips recurrence", () => {
  const event =
    "BEGIN:VEVENT\r\nUID:1\r\nSUMMARY:Test\r\nDTSTART:20270104T120000Z\r\nDTEND:20270104T130000Z\r\nEND:VEVENT";
  const result = readICS(
    "BEGIN:VCALENDAR\r\n" +
      event +
      "\r\n" +
      event.replace("SUMMARY", "RRULE:FREQ=WEEKLY\r\nSUMMARY") +
      "\r\nEND:VCALENDAR",
    s.zone,
  );
  assert.equal(result.items[0].zone, "UTC");
  assert.equal(result.skipped, 1);
});
test("recurring task completion is isolated", () => {
  const i = { repeat: "Daily" };
  toggle(i, d);
  assert(done(i, d));
  assert(!done(i, "2027-01-05"));
  toggle(i, d);
  assert(!done(i, d));
});
test("marks and link validation", () => {
  assert.equal(
    average([
      { score: "12", weight: "1" },
      { score: "18", weight: "2" },
    ]),
    "16.00",
  );
  assert(!safe("javascript:alert(1)"));
  assert(safe("https://example.org"));
});
test("vault unlock and rejected passphrase", async () => {
  const pass = crypto.randomUUID(),
    cipher = await seal({ name: "secret" }, await derive(pass));
  assert(!cipher.includes("secret"));
  assert.equal((await open(cipher, pass)).data.name, "secret");
  await assert.rejects(open(cipher, "other"));
});
