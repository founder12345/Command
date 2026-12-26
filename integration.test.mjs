import test from "node:test";
import assert from "node:assert/strict";
import { applyCommand, reminders } from "./calendar-agent.ts";
import { initial } from "./model.ts";
import { drain, bridge } from "./bridge.mjs";
test("agent scopes, repeats, conflict and idempotency", () => {
  const s = initial(),
    request = {
      name: "create_event",
      arguments: {
        requestId: "test-create",
        title: "Planning",
        start: "10:00",
        end: "11:00",
        date: "2027-01-04",
      },
    };
  assert.throws(() => applyCommand(s, request, false));
  const { eventId } = applyCommand(s, request, true);
  assert(applyCommand(s, request, true).replay);
  assert.equal(s.items.length, 1);
  assert.throws(() =>
    applyCommand(
      s,
      {
        ...request,
        arguments: { ...request.arguments, requestId: "another-id" },
      },
      true,
    ),
  );
  const edit = {
    name: "update_event",
    arguments: { requestId: "test-edit", eventId, title: "Review" },
  };
  applyCommand(s, edit, true);
  assert.equal(
    applyCommand(
      s,
      { name: "get_schedule", arguments: { date: "2027-01-04" } },
      false,
    ).events[0].title,
    "Review",
  );
  s.items[0].external = "iCalendar";
  assert.throws(() =>
    applyCommand(
      s,
      { ...edit, arguments: { ...edit.arguments, requestId: "test-edit2" } },
      true,
    ),
  );
});
test("loopback rejects unauthenticated tools and hostile browser origin", async () => {
  for (const url of ["/bridge/tool", "/bridge/enable"])
    await bridge(
      {
        url,
        method: "POST",
        headers: { host: "127.0.0.1:4197", origin: "https://example.test" },
      },
      { writeHead: (code) => assert.equal(code, 403), end() {} },
    );
});
test("DST-aware reminder schedule and retry with deduplication", async () => {
  const s = initial();
  s.items.push({
    id: "1",
    kind: "Event",
    date: "2027-03-27",
    start: "10:00",
    end: "11:00",
    zone: s.zone,
    repeat: "Daily",
  });
  const [a, b] = reminders(s, "2027-03-27", 10);
  assert.equal(b.at - a.at, 23 * 3600000);
  assert.equal(new Date(a.at).toISOString(), "2027-03-27T08:50:00.000Z");
  const store = { queue: [a], sent: [] };
  await drain(store, a.at, async () => {
    throw Error();
  });
  assert.equal(store.queue.length, 1);
  let calls = 0;
  store.queue.push({ ...a });
  await drain(store, a.at + 31000, async () => {
    calls++;
  });
  assert.equal(calls, 1);
  assert.equal(store.queue.length, 0);
});

import { routeFor } from "./directions.ts";
test("directions respect platform, regular places and past recurrences", () => {
  const s = initial(),
    i = {
      location: "Café & Park, Paris",
      kind: "Event",
      date: "2027-01-01",
      repeat: "Weekly",
    };
  assert.equal(
    new URL(routeFor(i, s, "2027-01-04", true)).searchParams.get("daddr"),
    i.location,
  );
  assert.equal(
    new URL(routeFor(i, s, "2027-01-04", false)).searchParams.get(
      "destination",
    ),
    i.location,
  );
  assert.equal(
    routeFor({ ...i, location: "A204 INFO" }, s, "2027-01-04", true),
    "",
  );
  assert.equal(
    routeFor({ ...i, location: "https://example.org" }, s, "2027-01-04", true),
    "",
  );
  s.regular = "Cafe & Park, PARIS";
  assert.equal(routeFor(i, s, "2027-01-04", false), "");
  s.regular = "";
  s.items = [i];
  assert.equal(routeFor(i, s, "2027-01-16", true), "");
});
