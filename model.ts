import { Temporal as T } from "@js-temporal/polyfill";
export type Item = Record<string, string>;
export type Data = {
  maps?: string;
  regular?: string;
  calUpdated?: string;
  audit?: Item[];
  alertLead?: number;
  items: Item[];
  zone: string;
  anchor: string;
  overrides: Item;
  categories: string[];
  subjects: string[];
  projects: string[];
  theme: string;
};
const workNames = (import.meta.env?.VITE_WORK_NAMES || "Work,Projects").split(
  ",",
);
export const initial = (): Data => ({
  items: [],
  zone: "Europe/Paris",
  anchor: "2027-01-04",
  overrides: {},
  theme: "light",
  categories: [
    "School",
    ...workNames,
    "Meetings",
    "Sports",
    "Personal",
    "Deadlines",
  ],
  projects: [...workNames, "Other projects"],
  subjects: [
    "NSI",
    "SES",
    "HGGSP",
    "Mathématiques spécifiques",
    "Français",
    "Espagnol LVB",
    "Enseignement scientifique",
    "Histoire-Géographie",
    "BFI",
    "EPS",
    "EMC",
  ],
});
export const date = T.PlainDate.from.bind(T.PlainDate);
export const add = (d: string, n: number) =>
  date(d).add({ days: n }).toString();
export const monday = (d: string) => add(d, 1 - date(d).dayOfWeek);
export const today = (z: string) => T.Now.plainDateISO(z).toString();
export const week = (d: string, s: Data) =>
  s.overrides[monday(d)] ||
  ((date(monday(s.anchor)).until(monday(d)).days / 7) % 2 ? "B" : "A");
export const holiday = (d: string) =>
  [
    ["2026-10-18", "2026-11-02"],
    ["2026-12-20", "2027-01-04"],
    ["2027-02-07", "2027-02-22"],
    ["2027-04-04", "2027-04-19"],
    ["2027-05-06", "2027-05-09"],
    ["2027-07-04", "2027-09-01"],
  ].some(([a, b]) => d >= a && d < b);
export function occurs(i: Item, d: string, s: Data) {
  if (
    !i.date ||
    d < i.date ||
    (i.until && d > i.until) ||
    i.skip?.split(",").includes(d) ||
    (i.kind === "Class" && holiday(d))
  )
    return false;
  const n = date(i.date).until(d).days;
  switch (i.repeat) {
    case "Daily":
      return true;
    case "Weekly":
      return n % 7 === 0;
    case "A":
    case "B":
      return n % 7 === 0 && week(d, s) === i.repeat;
    case "Monthly":
      return date(i.date).day === date(d).day;
    default:
      return !n;
  }
}
export const ms = (d: string, t: string, z: string) =>
  T.PlainDateTime.from(d + "T" + t).toZonedDateTime(z).epochMilliseconds;
export function events(s: Data, d: string) {
  const out: Item[] = [];
  for (const i of s.items.filter((i) =>
    ["Event", "Class", "Revision"].includes(i.kind),
  )) {
    for (const day of i.start ? [add(d, -1), d, add(d, 1)] : [d]) {
      if (!occurs(i, day, s)) continue;
      if (!i.start) {
        out.push({ ...i, day });
        continue;
      }
      const local = (t: string) =>
        T.Instant.fromEpochMilliseconds(
          ms(day, t, i.zone || s.zone),
        ).toZonedDateTimeISO(s.zone);
      const a = local(i.start),
        b = local(i.end);
      if (a.toPlainDate().toString() === d)
        out.push({
          ...i,
          day,
          start: a.toPlainTime().toString().slice(0, 5),
          end:
            b.day !== a.day ? "24:00" : b.toPlainTime().toString().slice(0, 5),
          stamp: String(a.epochMilliseconds),
        });
    }
  }
  return out.sort((a, b) => (a.start || "").localeCompare(b.start || ""));
}
export const minutes = (t: string) =>
  Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export function availability(list: Item[], from = 480) {
  let cursor = from,
    latest = 0,
    conflicts = 0;
  const gaps: number[][] = [];
  for (const i of list)
    if (i.start) {
      const a = minutes(i.start),
        b = minutes(i.end);
      if (a < latest) conflicts++;
      if (Math.min(a, 1200) - cursor >= 15)
        gaps.push([cursor, Math.min(a, 1200)]);
      latest = Math.max(latest, b);
      cursor = Math.max(cursor, b);
    }
  if (cursor <= 1185) gaps.push([cursor, 1200]);
  return { gaps, conflicts };
}
export const average = (rows: Item[]) =>
  rows.length
    ? (
        rows.reduce((n, i) => n + Number(i.score) * Number(i.weight), 0) /
        rows.reduce((n, i) => n + Number(i.weight), 0)
      ).toFixed(2)
    : "—";
export const safe = (url: string) => {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};
export const done = (i: Item, d: string) =>
  i.checked?.split(",").includes(i.repeat && i.repeat !== "Once" ? d : "all");
export function toggle(i: Item, d: string) {
  const set = new Set(i.checked?.split(",").filter(Boolean));
  const key = i.repeat && i.repeat !== "Once" ? d : "all";
  if (set.has(key)) set.delete(key);
  else set.add(key);
  i.checked = [...set].join(",");
}
