import test from "node:test";
import assert from "node:assert/strict";
import { bookings, handleCal } from "./cal.mjs";
test("read-only Cal.com sync paginates, deduplicates and strips attendees", async () => {
  let count = 0;
  const b = {
    uid: "a",
    title: "Meeting",
    start: "2027-01-04T08:00:00Z",
    end: "2027-01-04T08:30:00Z",
    attendees: ["private"],
    status: "accepted",
    location: "javascript:void(0)",
  };
  const items = await bookings("test", async (url, options) => {
    assert.equal(url.origin, "https://api.cal.com");
    assert.equal(options.redirect, "error");
    assert.equal(options.method, undefined);
    assert.equal(url.searchParams.get("cursor"), count ? "next" : null);
    return Response.json({
      status: "success",
      data: [b, { ...b, uid: "b", status: "cancelled" }],
      pagination: { hasMore: ++count < 2, nextCursor: "next" },
    });
  });
  assert.equal(items.length, 1);
  assert(!items[0].attendees);
  assert(!items[0].url);
});
test("Cal.com fails closed on upstream and origin errors", async () => {
  await assert.rejects(
    bookings("test", async () => new Response(null, { status: 401 })),
    /401/,
  );
  await assert.rejects(
    bookings("test", async () =>
      Response.json({ status: "success", data: [] }),
    ),
    /Unexpected/,
  );
  await handleCal(
    { method: "POST", headers: { origin: "https://example.org" } },
    { writeHead: (status) => assert.equal(status, 403), end: () => {} },
  );
});
