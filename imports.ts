import ICAL from "ical.js";
import { type Item, date, ms } from "./model.ts";
export function rules(text: string, zone: string) {
  return text
    .trim()
    .split(/\r?\n/)
    .map((line, n) => {
      const [title, d, start, end, teacher, location, repeat, until] = line
        .split("|")
        .map((s) => s.trim());
      if (
        !title ||
        !["Weekly", "Once", "A", "B"].includes(repeat) ||
        !/^\d\d:\d\d$/.test(start) ||
        !/^\d\d:\d\d$/.test(end) ||
        ms(d, start, zone) >= ms(d, end, zone) ||
        (repeat !== "Once" && !until) ||
        (until && date(until).toString() < d)
      )
        throw Error("Check line " + (n + 1));
      return {
        kind: "Class",
        subject: title,
        title,
        date: date(d).toString(),
        start,
        end,
        teacher,
        location,
        repeat,
        until: until || "",
        zone,
        category: "School",
      };
    });
}
export function readICS(text: string, defaultZone: string) {
  const items: Item[] = [];
  let skipped = 0;
  const root = new ICAL.Component(ICAL.parse(text));
  for (const c of root.getAllSubcomponents("vevent")) {
    try {
      const e = new ICAL.Event(c);
      const a = e.startDate,
        b = e.endDate;
      const zone = String(
        c.getFirstProperty("dtstart")?.getParameter("tzid") ||
          (a.zone.tzid === "UTC" ? "UTC" : defaultZone),
      );
      const d = a.toString().slice(0, 10),
        start = a.isDate ? "" : a.toString().slice(11, 16),
        end = a.isDate ? "" : b.toString().slice(11, 16);
      if (
        e.isRecurring() ||
        e.isRecurrenceException() ||
        c.getFirstPropertyValue("status") === "CANCELLED" ||
        (a.isDate
          ? date(d).add({ days: 1 }).toString() !== b.toString()
          : d !== b.toString().slice(0, 10) ||
            ms(d, start, zone) >= ms(d, end, zone) ||
            a.zone.tzid !== b.zone.tzid)
      )
        throw Error();
      items.push({
        kind: "Event",
        external: "iCalendar",
        title: e.summary || "Untitled",
        notes: e.description || "",
        location: e.location || "",
        date: d,
        start,
        end,
        zone,
        repeat: "Once",
        category: "iCalendar",
      });
    } catch {
      skipped++;
    }
  }
  return { items, skipped };
}
export async function pdf(file: File, target: HTMLElement, subjects: string[]) {
  const lib = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  const loading = lib.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  } as any);
  const doc = await loading.promise;
  try {
    for (let p = 1; p <= Math.min(5, doc.numPages); p++) {
      const page = await doc.getPage(p),
        view = page.getViewport({ scale: 1 }),
        viewport = page.getViewport({
          scale: Math.min(1600 / view.width, 2000 / view.height),
        });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      target.append(canvas);
      await page.render({ canvas, viewport }).promise;
      const content = await page.getTextContent();
      const labels = content.items.flatMap((x) =>
        "str" in x &&
        subjects.some((s) => x.str.toLowerCase().includes(s.toLowerCase()))
          ? [
              x.str +
                " (" +
                Math.round(x.transform[4]) +
                ", " +
                Math.round(x.transform[5]) +
                ")",
            ]
          : [],
      );
      const out = document.createElement("p");
      out.textContent =
        "Page " +
        p +
        " of " +
        doc.numPages +
        " · Subject candidates (x, y) · " +
        labels.join(" · ");
      target.append(out);
    }
  } finally {
    await loading.destroy();
  }
}
