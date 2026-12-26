import { events, date, ms, type Item, type Data } from "./model.ts";
export function applyCommand(
  s: Data,
  p: { name: string; arguments: Item },
  write: boolean,
) {
  const a = p.arguments;
  if (
    !a ||
    Object.keys(a).some(
      (k) =>
        ![
          "eventId",
          "title",
          "start",
          "end",
          "location",
          "date",
          "requestId",
        ].includes(k) ||
        typeof a[k] !== "string" ||
        a[k].length > 200,
    )
  )
    throw Error("Invalid inputs");
  const valid = (v: string) =>
    /^20\d\d-\d\d-\d\d$/.test(v) && date(v).toString() === v;
  if (p.name === "get_schedule") {
    if (!valid(a.date)) throw Error("Choose a date in YYYY-MM-DD");
    return {
      zone: s.zone,
      events: events(s, a.date).map((i) => ({
        title: i.title,
        start: i.start,
        end: i.end,
        eventId: i.id,
        editable: editable(i, s.zone),
      })),
    };
  }
  if (
    !write ||
    !["create_event", "update_event"].includes(p.name) ||
    !/^[a-zA-Z0-9_-]{8,100}$/.test(a.requestId)
  )
    throw Error("A write session and unique requestId are required");
  s.audit ??= [];
  const previous = s.audit.find((i) => i.requestId === a.requestId);
  if (previous) return { eventId: previous.id, replay: true };
  const update = p.name === "update_event";
  const old = update ? s.items.find((i) => i.id === a.eventId) : null;
  if (update && (!old || !editable(old, s.zone)))
    throw Error("Only one-off local events in this timezone can be edited");
  const i: Item = old
    ? { ...old }
    : {
        id: crypto.randomUUID(),
        kind: "Event",
        zone: s.zone,
        repeat: "Once",
        category: "Personal",
      };
  for (const k of ["title", "date", "start", "end", "location"])
    if (a[k] !== undefined) i[k] = a[k].trim();
  if (
    !i.title ||
    !valid(i.date) ||
    ![i.start, i.end].every((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) ||
    ms(i.date, i.end, s.zone) <= ms(i.date, i.start, s.zone)
  )
    throw Error("Check title, date and time range");
  if (
    events(s, i.date).some(
      (x) => x.id !== i.id && x.start && x.start < i.end && x.end > i.start,
    )
  )
    throw Error("Conflict. Review the existing event in Command.");
  if (old) Object.assign(old, i);
  else s.items.push(i);
  s.audit.push({
    id: i.id,
    requestId: a.requestId,
    action: p.name,
    at: new Date().toISOString(),
  });
  return {
    eventId: i.id,
    title: i.title,
    date: i.date,
    start: i.start,
    end: i.end,
  };
}
function editable(i: Item, zone: string) {
  return (
    i.kind === "Event" &&
    !i.external &&
    i.repeat === "Once" &&
    i.zone === zone &&
    !!i.start
  );
}
export function reminders(s: Data, d: string, lead: number) {
  const result = [];
  for (let n = 0; n < 30; n++) {
    const day = date(d).add({ days: n }).toString();
    for (const e of events(s, day))
      if (e.stamp)
        result.push({
          at: Number(e.stamp) - 60000 * lead,
          id: e.id + "-" + e.stamp,
          minutes: lead,
        });
  }
  return result;
}
