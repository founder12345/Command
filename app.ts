/// <reference types="vite/client" />
import {
  Command,
  House,
  Calendar,
  CircleCheck,
  Layers,
  Mic,
  Sun,
  CalendarDays,
  SquareCheckBig,
  GraduationCap,
  BriefcaseBusiness,
  Target,
  Sparkles,
  Settings,
  Search,
  Plus,
  ChevronRight,
  ChevronLeft,
  Clock3,
  PanelLeft,
  Lock,
  Ellipsis,
  ArrowUpRight,
  Timer,
  CalendarPlus,
  ListPlus,
  BookOpen,
  CalendarCheck2,
  Moon,
  Check,
  X,
  ShieldCheck,
  ArrowRight,
  Inbox,
  NotebookPen,
  LayoutList,
  RefreshCw,
  createElement,
} from "lucide";
import {
  type Item,
  type Data,
  initial,
  today,
  date,
  add,
  monday,
  week,
  holiday,
  events,
  availability,
  average,
  occurs,
  toggle,
  done,
  safe,
  minutes,
  ms,
} from "./model.ts";
import { derive, open, seal } from "./vault.ts";
import { applyCommand, reminders } from "./calendar-agent.ts";
let session = "",
  allowWrite = false,
  polling = false;
async function api(op: string, input: unknown = {}) {
  const response = await fetch("/bridge/" + op, {
    method: "POST",
    headers: { "X-Command": "desktop-v1", "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify(input),
  });
  if (!response.ok)
    throw Error(
      response.status === 409
        ? "Check the active session or pairing."
        : response.status === 429
          ? "Try again in one minute."
          : "Connection unavailable. Check the Windows server and pairing code.",
    );
  return response.json();
}
async function configureAgent() {
  if (!key) return auth(() => configureAgent());
  const history = (data.audit || [])
    .slice(-8)
    .reverse()
    .map(
      (v) =>
        "<p>" +
        esc(v.action) +
        " · " +
        esc(new Date(v.at).toLocaleString()) +
        "</p>",
    )
    .join("");
  show(
    "<p>Local Windows access lasts one hour while this vault stays open. Trusted apps running as your Windows user can use the same permission. Schedule reads include titles and times.</p><p>Write access lets the agent create and change one-off local events immediately. No deletion, external changes or overlapping bookings.</p>" +
      (session
        ? btn("agentOff", "End session", "wide danger")
        : btn("agentRead", "Allow schedule reads", "wide") +
          btn("agentWrite", "Allow reads and edits for 1 hour", "wide link")) +
      history,
    "Local calendar agent",
  );
}
async function enableAgent(write: boolean) {
  if (!key) return;
  try {
    show("<p>Securing access with Windows…</p>", "Calendar agent");
    const marker = dlg.querySelector("p")!;
    const info = await api("enable", { write });
    if (!marker.isConnected || !dlg.open) {
      await api("disable", { session: info.session });
      return;
    }
    session = info.session;
    allowWrite = write;
    dlg.close();
    render();
    toast("Local agent session started");
  } catch (e) {
    toast(String(e));
    configureAgent();
  }
}
async function endAgent() {
  const old = session;
  session = "";
  allowWrite = false;
  if (old) await api("disable", { session: old }).catch(() => {});
  if (key) {
    dlg.close();
    render();
  }
}
setInterval(async () => {
  if (polling || !key || !session) return;
  const active = session;
  polling = true;
  try {
    const { id, payload } = await api("poll", { session: active });
    if (!id || session !== active) return;
    let result;
    try {
      if (
        busy ||
        dlg.open ||
        localStorage.getItem("command") !== raw ||
        document.querySelector("input:focus,textarea:focus")
      )
        throw Error("Finish local edits or reload Command first.");
      const candidate = structuredClone(data);
      result = applyCommand(candidate, payload, allowWrite);
      if (payload.name !== "get_schedule" && !("replay" in result)) {
        await change((s) => Object.assign(s, candidate));
        if (
          !data.audit?.some((x) => x.requestId === payload.arguments.requestId)
        )
          throw Error("Save failed");
        toast("Calendar updated by local agent");
      }
    } catch (e) {
      result = { error: String(e) };
    }
    await api("reply", { session: active, id, result });
  } catch {
    if (session === active) {
      session = "";
      allowWrite = false;
      toast("Agent session ended");
      if (!dlg.open) render();
    }
  } finally {
    polling = false;
  }
}, 1100);
async function syncReminders() {
  if (!key || !data.alertLead) return;
  try {
    await api("schedule", { list: reminders(data, now(), data.alertLead) });
  } catch {
    toast("Phone reminders not updated. Check pairing in Settings.");
  }
}
async function phone() {
  if (!key) return auth(() => phone());
  show("<p>Checking connection…</p>", "Phone notifications");
  const marker = dlg.querySelector("p")!;
  try {
    const info = await api("status");
    if (!marker.isConnected || !dlg.open) return;
    const paired = info.paired;
    form(
      "Phone notifications",
      "<p>" +
        (paired
          ? "Paired · " +
            info.count +
            " pending alerts. " +
            (info.error ? "Last delivery failed." : "")
          : "<a href='https://command-alerts-7cdd2d.vercel.app/' target='_blank' rel='noopener noreferrer'>Install Command Alerts</a> from Safari, allow notifications and paste its encrypted pairing code here.") +
        "</p>" +
        (paired
          ? ""
          : '<label>Pairing code<textarea name="code" required placeholder="CMD1.…"></textarea></label>') +
        select(
          "Minutes before each timed event",
          "minutes",
          ["5", "10", "15", "30", "60"],
          String(data.alertLead || 10),
        ) +
        "<p>Schedules 30 days of reminders. Keep this computer awake and the server running. Reopen Command to refresh the schedule. Alerts show the Paris start time only.</p>",
      async (v) => {
        try {
          if (!paired) await api("pair", { code: v.code.trim() });
          await change((s) => (s.alertLead = Number(v.minutes)));
        } catch {
          alert("Pairing failed. Check the encrypted code.");
        }
      },
      paired ? "Update reminders" : "Pair phone",
      paired
        ? btn("phoneTest", "Test", "link") +
            btn("unpair", "Disconnect", "danger")
        : "",
    );
  } catch {
    marker.textContent =
      "Start the Windows release server to manage phone alerts.";
  }
}

const main = document.querySelector("main")!,
  dlg = document.querySelector("dialog")!,
  status = document.querySelector("[role=status]")!;
const icon = (x: typeof Sun) => createElement(x).outerHTML;
const esc = (x: unknown = "") =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const btn = (a: string, label: string, cl = "", aria = "") =>
  `<button type="button" class="${cl}" data-a="${esc(a)}" aria-label="${esc(aria || label.replace(/<[^>]*>/g, "").trim() || a)}">${label}</button>`;
const pages = [
  "Today",
  "Calendar",
  "Tasks",
  "Academics",
  "Workspace",
  "Objectives",
  "Intelligence",
  "Settings",
];
const icons = [
  Sun,
  CalendarDays,
  SquareCheckBig,
  GraduationCap,
  BriefcaseBusiness,
  Target,
  Sparkles,
  Settings,
];
const types = [
  "Task",
  "Event",
  "Class",
  "Homework",
  "Exam",
  "Revision",
  "Objective",
  "Grade",
  "Review",
];
const colors = [
  "#a6b8ff",
  "#62cfa8",
  "#edb576",
  "#d99df5",
  "#80c7ef",
  "#fc94ac",
  "#ef8879",
];
let data = initial(),
  raw = localStorage.getItem("command"),
  key: Awaited<ReturnType<typeof derive>> | undefined;
let day = today(data.zone),
  page = 0,
  mode = "Week",
  filter = "Today",
  academic = "Timetable",
  project = "",
  collapsed = false,
  focus = 0,
  subj = "",
  busy = false;
const uid = () => crypto.randomUUID();
const now = () => today(data.zone);
const fmt = (
  d: string,
  opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) => date(d).toLocaleString("en-US", opts);
const range = (start: string, n: number) =>
  Array.from({ length: n }, (_, i) => add(start, i));
const time = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  ":" +
  String(m % 60).padStart(2, "0");
const hour = () =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: data.zone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
const find = (id: string) => data.items.find((i) => i.id === id)!;
const task = (i: Item) => ["Task", "Homework", "Exam"].includes(i.kind);
const tasks = (d: string) =>
  data.items
    .filter((i) => task(i) && occurs(i, d, data))
    .sort(
      (a, b) => Number(b.priority === "High") - Number(a.priority === "High"),
    );
const overdue = () =>
  data.items.filter(
    (i) =>
      task(i) &&
      i.date &&
      i.date < now() &&
      (!i.repeat || i.repeat === "Once") &&
      !done(i, now()),
  );
const toast = (s: string) => {
  status.textContent = s;
  setTimeout(() => {
    if (status.textContent === s) status.textContent = "";
  }, 4000);
};
function show(html: string, title: string) {
  dlg.innerHTML = `<header><h2>${esc(title)}</h2>${btn("close", icon(X), "circle", "Close")}</header>${html}`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  dlg.querySelector<HTMLInputElement>("[autofocus]")?.focus();
}
const field = (
  label: string,
  name: string,
  value = "",
  type = "text",
  extra = "",
) =>
  `<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${extra}></label>`;
const select = (label: string, name: string, opts: string[], v = "") =>
  `<label>${label}<select name="${name}">${opts.map((o) => `<option value="${esc(o)}" ${o === v ? "selected" : ""}>${esc(o || (name === "subjectFilter" ? "All subjects" : "None"))}</option>`).join("")}</select></label>`;
const submit = (label = "Save") => `<button class="primary">${label}</button>`;
const values = (f: HTMLFormElement) =>
  Object.fromEntries(new FormData(f)) as Item;
function auth(next?: () => void, backup = raw) {
  const unlock = !!backup;
  show(
    `<form><p>${unlock ? "Enter your passphrase to open this encrypted vault." : "Your data stays in this browser. Use at least 12 characters. There is no password recovery. Export backups in Settings."}</p>
 ${field("Passphrase", "pass", "", "password", 'required autofocus minlength="12"')}${unlock ? "" : field("Confirm passphrase", "again", "", "password", "required")}
 <p role="alert"></p>${submit(unlock ? "Unlock" : "Create private vault")}</form>`,
    unlock ? "Unlock Command" : "Protect your data",
  );
  if (raw && !key) {
    dlg.querySelector("button")!.hidden = true;
    dlg.oncancel = (e) => e.preventDefault();
  }
  dlg.querySelector("form")!.onsubmit = async (e) => {
    e.preventDefault();
    const f = e.currentTarget as HTMLFormElement,
      { pass, again } = values(f);
    if (!unlock && pass !== again) {
      f.querySelector("p[role]")!.textContent = "Passphrases differ.";
      return;
    }
    const b = f.querySelector("button")!;
    b.disabled = true;
    try {
      if (backup) {
        const r = await open(backup, pass);
        if (!Array.isArray(r.data.items) || !r.data.zone) throw Error();
        today(r.data.zone);
        if (!raw) {
          if (localStorage.getItem("command")) throw Error();
          localStorage.setItem("command", backup);
          raw = backup;
        }
        data = r.data;
        key = r.k;
        day = now();
      } else {
        const k = await derive(pass),
          v = await seal(data, k);
        if (localStorage.getItem("command")) throw Error();
        localStorage.setItem("command", v);
        key = k;
        raw = v;
      }
      dlg.oncancel = null;
      dlg.close();
      render();
      void syncReminders();
      next?.();
    } catch {
      f.querySelector("p[role]")!.textContent =
        "Check your passphrase, backup and browser storage.";
      b.disabled = false;
    }
  };
}
async function change(fn: (s: Data) => void) {
  if (busy) return toast("Save in progress. Try again.");
  if (!key) return auth(() => change(fn));
  busy = true;
  try {
    const copy = structuredClone(data);
    fn(copy);
    const encoded = await seal(copy, key);
    await navigator.locks.request("command-save", () => {
      if (localStorage.getItem("command") !== raw)
        throw Error("Vault changed elsewhere. Reload before editing.");
      localStorage.setItem("command", encoded);
      raw = encoded;
      data = copy;
      void syncReminders();
    });
    dlg.close();
    render();
  } catch (e) {
    alert("Not saved. " + String(e));
  } finally {
    busy = false;
  }
}
const tabs = (prefix: string, opts: string[], active: string) =>
  `<div class="tabs">${opts.map((o) => btn(prefix + ":" + o, esc(o), active === o ? "chosen" : "")).join("")}</div>`;
const heading = (label: string, action = "", right = "") =>
  `<header><h2>${label}</h2>${action ? btn(action, right || icon(Plus), "soft") : ""}</header>`;
const empty = (
  ic: typeof Sun,
  title: string,
  hint: string,
  action = "",
  label = "",
) =>
  `<div class="empty"><i>${icon(ic)}</i><strong>${title}</strong><small>${hint}</small>${action ? btn(action, icon(Plus) + label, "link") : ""}</div>`;
const nav = (n: number) =>
  btn(
    "page:" + n,
    '<i class="glyph tone-' +
      n +
      '">' +
      icon(icons[n]) +
      "</i>" +
      `<span>${pages[n]}</span>`,
    page === n ? "active" : "",
  );
const focusLabel = () =>
  focus ? time(Math.max(0, Math.ceil((focus - Date.now()) / 1000))) : "Focus";
function render() {
  document.documentElement.dataset.theme = data.theme;
  const late = overdue().length;
  main.className = collapsed ? "compact" : "";
  main.dataset.page = String(page);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", data.theme === "dark" ? "#0c0d10" : "#f1efff");
  main.innerHTML = `<aside><div class="brand"><img src="/512.png" alt="" width="32" height="32"><b>Command</b></div>
 ${[0, 1, 2].map(nav).join("")}<hr>${[3, 4, 5].map(nav).join("")}<hr>${nav(6)}
 <div class="bottom">${nav(7)}${btn("lock", icon(key ? Lock : ShieldCheck) + "<span>" + (key ? "Lock vault" : "Set up vault") + "</span>")}</div></aside>
 <article><header class="top"><div>${btn("collapse", icon(PanelLeft), "desktop", "Toggle sidebar")}<b>${pages[page]}</b></div><div>${btn("search", icon(Search) + "<span>Search</span><kbd>Ctrl K</kbd>", "search", "Search")}${btn("focus", icon(Timer) + '<span id="focus">' + focusLabel() + "</span>", "timer", "Focus timer")}${btn("new", icon(Plus) + "<span>New</span>", "primary", "New")}</div></header>
 <section>${page === 0 ? home(late) : page === 1 ? calendar() : page === 2 ? taskPage() : page === 3 ? school() : page === 4 ? workspace() : page === 5 ? goals() : page === 6 ? intel() : settings()}</section></article>
 <nav>${[0, 1, 2, 3, 6].map((p, j) => btn("page:" + p, icon([House, Calendar, CircleCheck, GraduationCap, Sparkles][j]) + pages[p], page === p ? "active" : "")).join("")}</nav>`;
  if (page === 6) bindSearch(main);
}
function strip() {
  return `<div class="strip">${btn("back", icon(ChevronLeft), "", "Previous week")}${range(
    monday(day),
    7,
  )
    .map((d) =>
      btn(
        "day:" + d,
        `<small>${fmt(d, { weekday: "short" })}</small><b>${Number(d.slice(-2))}</b>${events(data, d).length || tasks(d).length ? "<em></em>" : ""}`,
        d === day ? "selected" : d === now() ? "link" : "",
        d,
      ),
    )
    .join("")}${btn("next", icon(ChevronRight), "", "Next week")}</div>`;
}
import { routeFor } from "./directions.ts";
function directions(i: Item) {
  const url = routeFor(
    i,
    data,
    now(),
    /iPhone|iPad|Macintosh|iPod/.test(navigator.userAgent),
  );
  return url
    ? '<a class="directions" href="' +
        esc(url) +
        '" target="_blank" rel="noopener noreferrer" aria-label="Directions to ' +
        esc(i.location) +
        '">' +
        icon(ArrowUpRight) +
        "Directions</a>"
    : "";
}
function row(i: Item, d = day) {
  const check = task(i),
    complete = check && done(i, d),
    goal = i.kind === "Objective";
  const meta = [
    i.kind === "Grade" ? i.score + "/20 × " + i.weight : "",
    i.subject,
    i.project,
    i.category,
    i.location,
    i.priority === "High" ? "High priority" : "",
    i.duration ? i.duration + " min" : "",
    i.date && i.date !== d && !i.day ? fmt(i.date) : "",
    goal ? i.progress + " / " + i.target + " · " + i.period : "",
  ]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
  const color =
    colors[Math.max(0, data.categories.indexOf(i.category)) % colors.length];
  return `<div class="row ${complete ? "finished" : ""}" draggable="${!!i.day && !i.external}" data-id="${esc(i.id)}">
 ${check ? btn("check:" + i.id + ":" + d, complete ? icon(Check) : "", "check", "Toggle " + i.title) : i.day ? `<small class="times">${i.start || "All day"}<br>${i.end || ""}</small><i style="background:${color}"></i>` : icon(goal ? Target : BookOpen)}
 ${btn("edit:" + i.id + ":" + (i.day || ""), `<span>${esc(i.title)}</span><small>${meta}</small>${goal ? `<progress max="${Number(i.target)}" value="${Number(i.progress)}"></progress>` : ""}`, "entry")}
 ${i.day ? directions(i) : ""} ${safe(i.url) ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">Join ${icon(ArrowUpRight)}</a>` : ""}</div>`;
}
const rows = (list: Item[], d = day) => list.map((i) => row(i, d)).join("");
function home(late: number) {
  const list = events(data, day),
    ts = tasks(day),
    n = Number(hour().slice(0, 2)),
    current = day === now();
  const upcoming = list.find((i) => Number(i.stamp) > Date.now()),
    count = ts.filter((i) => done(i, day)).length;
  const { conflicts } = availability(list);
  const goals = data.items.filter(
    (i) => i.kind === "Objective" && i.date === day,
  );
  const gaps = availability(list).gaps;
  const total = gaps.reduce((sum, [a, b]) => sum + b - a, 0);
  const span = (m: number) =>
    [m >= 60 ? Math.floor(m / 60) + "h" : "", m % 60 ? (m % 60) + "m" : ""]
      .filter(Boolean)
      .join(" ") || "0m";
  const blocks = Array.from({ length: 12 }, (_, i) => {
    const h = i + 8;
    const booking = list.find(
      (x) =>
        x.start && minutes(x.start) < (h + 1) * 60 && minutes(x.end) > h * 60,
    );
    return btn(
      booking
        ? "edit:" + booking.id + ":" + booking.day
        : "hour:" + day + ":" + h,
      "",
      booking ? "taken" : "open",
      time(60 * h) + (booking ? " " + booking.title : " · Add event"),
    );
  }).join("");
  const headingRow = (n: number, title: string, action: string, badge = "") =>
    `<header><h2><i class="glyph tone-${n}">${icon(icons[n])}</i>${title}${badge}</h2>${btn(action, icon(Plus), "create", "Add " + title.toLowerCase())}</header>`;
  const weekly = data.items.filter(
    (i) =>
      i.kind === "Objective" &&
      ["Weekly", "Daily"].includes(i.period) &&
      i.date &&
      monday(i.date) === monday(day),
  );
  const completed = weekly.filter(
    (i) => Number(i.progress) >= Number(i.target),
  ).length;
  const percent = weekly.length
    ? Math.round((completed / weekly.length) * 100)
    : 0;
  const next = upcoming || list.find((i) => !i.start) || list[0];
  const left = upcoming ? Math.ceil((+upcoming.stamp - Date.now()) / 60000) : 0;
  const badge = left > 60 ? span(left) : left + " min";
  const shortcuts = [1, 2, 3, 4]
    .map((p, j) =>
      btn(
        "page:" + p,
        icon([Calendar, CircleCheck, GraduationCap, Layers][j]) + pages[p],
        "tile t" + j,
      ),
    )
    .join("");
  return `<div class="identity">${btn("more", '<i class="avatar"></i>', "profile", "More options")}${btn("page:7", icon(Settings), "gear", "Settings")}<h1>Command</h1><p>Your personal operating system</p></div>
<div class="launch">${shortcuts}</div>
<div class="deck"><div class="stack">
<div class="panel snapshot"><header><div><h2>${current ? "Today" : fmt(day, { weekday: "long" })}</h2><small>${fmt(day, { weekday: "short", day: "numeric", month: "short" })} · Week ${week(day, data)}</small></div>${btn("schedule", list.length + " event" + (list.length === 1 ? "" : "s") + icon(ChevronRight), "eventCount")}</header>
${next ? btn("edit:" + next.id + ":" + next.day, `<div><small>${upcoming ? "Next" : next.start ? "Schedule" : "All day"}</small><strong>${esc(next.title)}</strong><small>${esc([next.location, next.start].filter(Boolean).join(" · "))}</small></div>${left ? `<span class="ring" data-stamp="${upcoming!.stamp}" style="--pct:${Math.min(left / 60, 1) * 360}deg">${badge}</span>` : icon(ChevronRight)}`, "nextUp") : btn("add:Event", "<div><strong>No events scheduled</strong><small>Add an event</small></div>" + icon(Plus), "nextUp")}
${late || conflicts ? btn("brief", [late ? late + " overdue" : "", conflicts ? conflicts + " overlapping" : ""].filter(Boolean).join(" · ") + icon(ChevronRight), "warn") : ""}</div>
<div class="panel weekpanel"><header><h2>${icon(CalendarDays)}${fmt(day, { month: "long", year: "numeric" })}</h2><div>${btn("back", icon(ChevronLeft), "", "Previous week")}${btn("next", icon(ChevronRight), "", "Next week")}</div></header>${strip()}</div></div>
<div class="stack"><div class="panel dailyTasks">${heading(icon(SquareCheckBig) + "Tasks", "page:2", ts.length - count + " due" + (current ? " today" : "") + icon(ChevronRight))}
${rows(ts) || btn("add:Task", icon(Plus) + "Add a task", "quiet")}</div>
<div class="panel weekGoals">${heading(icon(Target) + "Objectives", "page:5", "This week" + icon(ChevronRight))}
${weekly.length ? `<div class="score"><b>${completed} / ${weekly.length}</b><small>${percent}%</small></div><progress max="100" value="${percent}"></progress>` : btn("add:Objective", icon(Plus) + "Set an objective", "quiet")}</div></div></div>
<div class="extras">${btn("new", icon(Plus) + "New")}${btn("brief", icon(Sparkles) + "Briefing")}${btn("search", icon(Search) + "Search")}</div>
<div class="panel agenda">${headingRow(1, "Schedule", "add:Event")}${rows(list)}<div class="availability">${btn("brief", icon(Clock3) + "Day availability<b>" + span(total) + "</b>" + icon(ChevronRight), "wide")}<div class="segments">${blocks}</div><div class="ticks"><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span></div></div></div>
${rows(goals)}${btn("add:Review", icon(NotebookPen) + "Evening review" + icon(ChevronRight), "wide review")}`;
}
function calendarGrid(groups: { d: string; list: Item[] }[]) {
  const hours = Array.from({ length: 15 }, (_, i) => i + 7);
  return `<div class="grid"><div><header>${icon(Clock3)}</header><div class="extra">All day</div>${hours.map((h) => '<div class="slot">' + time(h * 60) + "</div>").join("")}</div>${groups
    .map(({ d, list }) => {
      const overflow = list.filter(
        (i) => !i.start || minutes(i.start) < 420 || minutes(i.start) >= 1320,
      );
      const timed = list.filter((i) => !overflow.includes(i));
      return `<div data-drop="${d}"><header>${btn("pick:" + d, fmt(d, { weekday: "short", day: "numeric" }), d === now() ? "chosen" : "")}</header><div class="extra">${overflow.map((i) => btn("edit:" + i.id + ":" + (i.day || ""), esc((i.start || "") + " " + i.title))).join("")}</div>
 <div class="hours">${hours.map((h) => btn("hour:" + d + ":" + h, "", "slot", d + " " + time(h * 60))).join("")}
 ${timed
   .map((i) => {
     const overlap = timed.filter((j) => j.start < i.end && i.start < j.end);
     const left = (overlap.indexOf(i) * 100) / overlap.length;
     return `<button class="block" data-id="${esc(i.id)}" draggable="${!i.external}" data-a="edit:${esc(i.id)}:${i.day}" style="top:${(minutes(i.start) - 420) * 0.85}px;height:${Math.max(24, (minutes(i.end) - minutes(i.start)) * 0.85)}px;width:${100 / overlap.length}%;left:${left}%;--event:${colors[Math.max(0, data.categories.indexOf(i.category)) % colors.length]}">${esc(i.title)}<small>${i.start}–${i.end}</small></button>`;
   })
   .join("")}</div></div>`;
    })
    .join("")}</div>`;
}
function calendar() {
  const start =
    mode === "Month"
      ? monday(day.slice(0, 8) + "01")
      : mode === "Week"
        ? monday(day)
        : day;
  const dates = range(
    start,
    mode === "Month" ? 42 : mode === "Day" ? 1 : mode === "Week" ? 7 : 14,
  );
  const groups = dates.map((d) => ({
    d,
    list: [...events(data, d), ...tasks(d)],
  }));
  return `<header class="wrap"><h2>${fmt(day, { month: "long", year: "numeric" })}</h2>${tabs("mode", ["Day", "Week", "Month", "Agenda"], mode)}</header>
 <header class="tools">${btn("back", icon(ChevronLeft))}${btn("today", "Today")}${btn("next", icon(ChevronRight))}${field("", "jump", day, "date")}${btn("add:Event", icon(Plus) + "Event", "link")}</header>
 ${
   mode === "Week" && innerWidth > 960
     ? calendarGrid(groups)
     : mode === "Month"
       ? `<div class="month">${dates
           .slice(0, 7)
           .map((d) => "<small>" + fmt(d, { weekday: "short" }) + "</small>")
           .join("")}${groups
           .map(({ d, list }) =>
             btn(
               "pick:" + d,
               Number(d.slice(-2)) +
                 list
                   .slice(0, 3)
                   .map((i) => "<small>" + esc(i.title) + "</small>")
                   .join("") +
                 (list.length > 3 ? " +" + (list.length - 3) : ""),
               d === day ? "chosen" : d === now() ? "link" : "",
             ),
           )
           .join("")}</div>`
       : `<div class="panel">${groups.map(({ d, list }) => `<div data-drop="${d}">${heading(fmt(d, { weekday: "short", day: "numeric", month: "short" }) + (d === now() ? " · <span class=todayMarker>Today</span>" : "") + (availability(list).conflicts ? " · Conflict" : ""), "on:" + d)}${rows(list, d) || "<p>Free all day</p>"}</div>`).join("")}</div>`
 }`;
}
function taskPage() {
  const list = data.items.filter(task),
    d = now();
  const shown =
    filter === "Today"
      ? [...overdue(), ...tasks(d)]
      : list.filter((i) =>
          filter === "Completed"
            ? i.checked
            : !done(i, d) &&
              (filter === "Upcoming"
                ? i.date > d
                : filter === "Inbox"
                  ? !i.date && !i.project
                  : filter === "Anytime"
                    ? true
                    : !!i.project),
        );
  return (
    heading(filter, "add:Task", icon(Plus) + "Task") +
    tabs(
      "filter",
      ["Inbox", "Today", "Upcoming", "Anytime", "Projects", "Completed"],
      filter,
    ) +
    `<div class="panel">${rows(shown, d) || empty(Inbox, "Nothing here yet", "Capture a task or choose another list.", "add:Task", "Add task")}</div>`
  );
}
function school() {
  const list = data.items.filter((i) => !subj || i.subject === subj);
  const grades = list.filter((i) => i.kind === "Grade");
  const cls = list.filter((i) => i.kind === "Class");
  const work = list.filter((i) =>
    ["Homework", "Exam", "Revision"].includes(i.kind),
  );
  return (
    heading("School planner", "academicNew", icon(Plus) + "Add") +
    tabs("academic", ["Timetable", "Assignments", "Grades"], academic) +
    select("Filter by subject", "subjectFilter", ["", ...data.subjects], subj) +
    (academic === "Grades"
      ? `<div class="panel">${heading("Weighted average · " + average(grades) + " / 20", "add:Grade")}${rows(grades) || "<p>Add your first mark and coefficient.</p>"}</div>`
      : academic === "Assignments"
        ? `<div class="panel">${heading("Homework, exams & revision", "academicNew")}${rows(work) || "<p>No assignments recorded.</p>"}</div>`
        : strip() +
          `<div class="panel">${heading("Week " + week(day, data) + " · " + fmt(day), "add:Class")}<p>${holiday(day) ? "Zone C school break" : "Calendar weeks · Confirm rotations in Settings"}</p>${rows(events(data, day).filter((i) => i.kind === "Class" && (!subj || i.subject === subj))) || empty(GraduationCap, "No classes scheduled", "Review your timetable before importing.", "import", "Import timetable")}</div>${cls.length ? '<div class="panel">' + heading("Class rules") + rows(cls) + "</div>" : ""}`)
  );
}
function workspace() {
  const p = project || data.projects[0];
  return (
    heading("Projects", "projectNew", icon(Plus) + "Project") +
    tabs("project", data.projects, p) +
    `<div class="panel">${heading(esc(p), "workNew")}${rows(data.items.filter((i) => i.project === p)) || empty(BriefcaseBusiness, "Start planning", "Add a meeting, action item or objective.", "workNew", "Add item")}</div>`
  );
}
function goals() {
  return (
    heading("Progress", "add:Objective", icon(Plus) + "Objective") +
    ["Daily", "Weekly", "Monthly", "Long term"]
      .map(
        (p) =>
          `<div class="panel">${heading(p, "goal:" + p)}${rows(data.items.filter((i) => i.period === p && i.kind === "Objective")) || "<p>No objectives set</p>"}</div>`,
      )
      .join("") +
    btn("weekly", "Weekly review" + icon(ArrowRight), "wide") +
    rows(data.items.filter((i) => i.kind === "Review"))
  );
}
const searchBox = `<input autofocus name="query" placeholder="Search or try “Call Alex tomorrow at 14:00”" aria-label="Search or capture"><div id="results"></div>`;
function voicePlanner() {
  if (!key) return auth(voicePlanner);
  const SR =
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition;
  let rec: any,
    spoken = false;
  const stop = () => {
    if (rec) {
      rec.onend = rec.onerror = rec.onresult = null;
      rec.abort();
      rec = null;
    }
    if (spoken) window.speechSynthesis?.cancel();
  };
  const plan = range(now(), 7)
    .map((d) => {
      const list = events(data, d);
      const gaps = list.some((x) => !x.start)
        ? []
        : availability(list, d === now() ? Math.max(480, minutes(hour())) : 480)
            .gaps;
      return (
        d +
        " " +
        fmt(d, { weekday: "long" }) +
        " · " +
        (gaps.map(([a, b]) => time(a) + "–" + time(b)).join(", ") ||
          "No open slots")
      );
    })
    .join("\n");
  show(
    `<p>Talk through your week in ChatGPT Voice, or dictate a single event or task here.</p>
 <div class="voiceBar"><button id="speak" class="primary">${icon(Mic)} Dictate</button><select id="lang" aria-label="Dictation language"><option value="en-US">English</option><option value="fr-FR">Français</option></select></div>
 <p id="heard" aria-live="polite">Your browser may send speech to its recognition provider. Only start if you agree.</p>
 <textarea id="words" rows="3" aria-label="Spoken plan" placeholder="Study tomorrow at 3 pm"></textarea>
 <button id="draft" class="wide link">Review task or event ${icon(ChevronRight)}</button>
 <hr><h2>Plan with ChatGPT Voice</h2><p>Copy your free hours and optional dictation below. Paste into ChatGPT, start Voice and talk through your plan. Only the text shown below is copied.</p>
 <details><summary>Preview planning prompt</summary><textarea id="prompt" readonly rows="8"></textarea></details>
 <button id="copyPlan" class="wide link">Copy planning prompt</button><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT ${icon(ArrowUpRight)}</a>
 <button id="readPlan" class="wide">Read today's free hours aloud</button>
 <hr><label>Paste the agreed plan back here<textarea id="returnPlan" rows="4" placeholder="YYYY-MM-DD 14:00-15:00 Study"></textarea></label><button id="reviewPlan" class="primary">Review plan</button><div id="confirmPlan"></div>`,
    "Voice planning",
  );
  const by = (id: string) => dlg.querySelector<HTMLButtonElement>("#" + id)!;
  const words = dlg.querySelector<HTMLTextAreaElement>("#words")!,
    prompt = dlg.querySelector<HTMLTextAreaElement>("#prompt")!,
    result = dlg.querySelector<HTMLTextAreaElement>("#returnPlan")!;
  const update = () =>
    (prompt.value =
      "Help me plan my week conversationally. Ask what matters most and leave breaks. Only use these free slots in " +
      data.zone +
      ". At the end return just one line per agreed event as YYYY-MM-DD HH:mm-HH:mm Title using 24-hour time.\n" +
      plan +
      "\nMy request: " +
      words.value);
  update();
  words.oninput = update;
  dlg.addEventListener("close", stop, { once: true });
  const notice = by("heard"),
    mic = by("speak");
  if (!SR) {
    mic.disabled = true;
    notice.textContent =
      "Use keyboard dictation in the text field, or open ChatGPT Voice below.";
  }
  mic.onclick = () => {
    if (rec) {
      rec.stop();
      return;
    }
    stop();
    rec = new SR();
    rec.lang = by("lang").value;
    rec.interimResults = true;
    rec.continuous = false;
    const prefix = words.value.trim();
    mic.textContent = "Stop listening";
    notice.textContent = "Listening…";
    rec.onresult = (e: any) => {
      words.value = [prefix, e.results[0][0].transcript]
        .filter(Boolean)
        .join(" ");
      update();
    };
    rec.onerror = () =>
      (notice.textContent =
        "Speech unavailable. Check microphone permissions or use keyboard dictation.");
    rec.onend = () => {
      rec = null;
      mic.textContent = "Dictate";
      if (notice.textContent === "Listening…")
        notice.textContent =
          "Microphone off. Check the transcript before continuing.";
    };
    try {
      rec.start();
    } catch {
      rec.onend();
      notice.textContent = "Could not start dictation.";
    }
  };
  by("draft").onclick = () => {
    stop();
    if (!words.value.trim()) return words.focus();
    capture(
      words.value
        .replace(/demain/gi, "tomorrow")
        .replace(/aujourd.hui/gi, "today")
        .replace(
          /\b(\d{1,2})\s*h\s*(\d{2})?\b/gi,
          (_, h, m) => h + ":" + (m || "00"),
        )
        .replace(
          /\b(1[0-2]|[1-9])(?::(\d\d))?\s*([ap])\.?m\.?/gi,
          (_, h, m, p) =>
            (Number(h) % 12) +
            (p.toLowerCase() === "p" ? 12 : 0) +
            ":" +
            (m || "00"),
        )
        .replace(/\bà\s+(?=\d)/gi, ""),
    );
  };
  by("copyPlan").onclick = async () => {
    stop();
    try {
      await navigator.clipboard.writeText(prompt.value);
      by("copyPlan").textContent = "Copied · Paste into ChatGPT";
    } catch {
      dlg.querySelector("details")!.open = true;
      prompt.select();
      by("copyPlan").textContent = "Select and copy the prompt above";
    }
  };
  by("readPlan").onclick = () => {
    stop();
    const voice = window.speechSynthesis
      ?.getVoices()
      .find((v) => v.localService && v.lang.startsWith("en"));
    if (!voice) {
      by("readPlan").textContent = "No local English voice available";
      return;
    }
    const u = new SpeechSynthesisUtterance(
      "Today. " + plan.split("\n")[0].split(" · ")[1].replaceAll("–", " to "),
    );
    u.voice = voice;
    spoken = true;
    speechSynthesis.speak(u);
  };
  const box = by("confirmPlan");
  result.oninput = () => box.replaceChildren();
  by("reviewPlan").onclick = () => {
    stop();
    box.replaceChildren();
    try {
      const list: Item[] = [];
      for (const line of result.value.trim().split(/\r?\n/)) {
        const match = line
          .trim()
          .match(
            /^(\d{4}-\d\d-\d\d)\s+([01]\d:[0-5]\d|2[0-3]:[0-5]\d)\s*[-–]\s*([01]\d:[0-5]\d|2[0-3]:[0-5]\d)\s+(.{1,160})$/,
          );
        if (!match || list.length >= 40)
          throw Error("Use up to 40 lines in the format shown.");
        const [, d, start, end, title] = match;
        if (
          end <= start ||
          !range(now(), 7).includes(d) ||
          ms(d, start, data.zone) <= Date.now() ||
          ms(d, end, data.zone) <= ms(d, start, data.zone)
        )
          throw Error("Check dates and times within the next seven days.");
        if (
          [...events(data, d), ...list.filter((i) => i.date === d)].some(
            (i) => !i.start || (i.start < end && start < i.end),
          )
        )
          throw Error("Schedule conflict on " + d + " at " + start);
        list.push({
          kind: "Event",
          id: uid(),
          date: d,
          start,
          end,
          title,
          zone: data.zone,
          repeat: "Once",
          category: "Personal",
        });
      }
      box.innerHTML =
        list
          .map(
            (i) =>
              "<p>" +
              esc(i.date + " · " + i.start + "–" + i.end + " · " + i.title) +
              "</p>",
          )
          .join("") +
        '<button class="primary">Add ' +
        list.length +
        " to calendar</button>";
      box.querySelector("button")!.onclick = () =>
        change((s) => s.items.push(...list));
    } catch (e) {
      box.textContent = String(e);
    }
  };
}
function chatPlanner() {
  if (!key) return auth(chatPlanner);
  show(
    `<p>GPT-6.2 Sol Instant · ChatGPT plan</p><p>Approve plan sharing in your browser. Each Send uses your plan if the exact model is offered. Only your message goes to ChatGPT.</p><button id="login" class="primary">Sign in with ChatGPT</button><button id="checkPlan">Check access</button><textarea id="question" rows="4" placeholder="What should we plan?" aria-label="Planning request"></textarea><button id="ask" class="primary">Send</button><p id="answer" aria-live="polite" style="white-space:pre-wrap"></p><a href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">Manage usage</a><button id="disconnect">Disconnect</button>`,
    "ChatGPT",
  );
  const output = dlg.querySelector("#answer")!;
  for (const id of ["login", "checkPlan", "ask", "disconnect"]) {
    dlg.querySelector<HTMLButtonElement>("#" + id)!.onclick = async () => {
      if (id === "disconnect" && !confirm("Disconnect your ChatGPT account?"))
        return;
      const prompt = dlg.querySelector("textarea")!.value;
      output.textContent =
        id === "login"
          ? "Finish sign-in in your browser…"
          : "Checking ChatGPT…";
      try {
        const r = await fetch("/gpt/" + id, {
          method: "POST",
          headers: {
            "X-Command": "desktop-v1",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(id === "ask" ? { prompt } : {}),
        });
        const v = await r.json();
        output.textContent =
          (v.model ? "Using ChatGPT plan · " + v.model + "\\n\\n" : "") +
          (v.message || "Request unavailable.");
      } catch {
        output.textContent = "Start the Windows release server and try again.";
      }
    };
  }
}
function intel() {
  return (
    heading("Search & capture", "voice", icon(Mic) + " Voice planning") +
    btn(
      "chatPlanner",
      icon(Sparkles) + "ChatGPT · Sign in or ask",
      "wide link",
    ) +
    '<div class="panel">' +
    searchBox +
    "</div>" +
    btn("brief", icon(Sparkles) + "Daily briefing", "wide") +
    btn("weekly", icon(LayoutList) + "Weekly review", "wide") +
    btn("page:5", icon(Target) + "Review objectives", "wide")
  );
}
function bindSearch(root: Element) {
  const q = root.querySelector<HTMLInputElement>("[name=query]")!,
    out = root.querySelector("#results")!;
  const update = () => {
    const v = q.value.trim();
    out.innerHTML =
      (v
        ? btn("capture", icon(Plus) + "Capture “" + esc(v) + "”", "wide")
        : pages
            .map((p, n) => btn("page:" + n, icon(icons[n]) + p, "wide"))
            .join("")) +
      rows(
        data.items
          .filter(
            (i) =>
              v &&
              Object.values(i)
                .join(" ")
                .toLowerCase()
                .includes(v.toLowerCase()),
          )
          .slice(0, 40),
      );
  };
  q.oninput = update;
  q.onkeydown = (e) => {
    if (e.key === "Enter" && q.value.trim()) capture(q.value);
  };
  update();
}
function capture(input: string) {
  const t = input.match(/\b(?:at )?([01]?\d|2[0-3]):([0-5]\d)\b/i);
  const title = input
    .replace(t?.[0] || "", "")
    .replace(/\b(today|tomorrow)\b/gi, "")
    .trim();
  const start = t ? t[1].padStart(2, "0") + ":" + t[2] : "";
  edit(t ? "Event" : "Task", {
    title,
    date: add(now(), /tomorrow/i.test(input) ? 1 : 0),
    start,
    end: t ? time(Math.min(1439, minutes(start) + 60)) : "",
  });
}
async function calRefresh(remove = false) {
  if (!key) return auth(() => calRefresh(remove));
  if (
    remove &&
    !confirm(
      "Disconnect Cal.com and remove its synced copies from this vault? Your Cal.com account will be unchanged.",
    )
  )
    return;
  show(
    "<p>Confirm the request in the Windows dialog. If you did not initiate this request, choose No.</p>",
    "Cal.com",
  );
  const indicator = dlg.querySelector("p")!;
  try {
    const response = await fetch(remove ? "/cal/disconnect" : "/cal/bookings", {
      method: "POST",
      headers: { "X-Command": "cal-v1" },
      cache: "no-store",
    });
    if (!response.ok)
      throw Error(
        response.status === 403
          ? "Request declined or expired."
          : response.status === 404
            ? "Connector unavailable. Run node connect.mjs on your Windows computer."
            : response.status === 429
              ? "Wait a few seconds before trying again."
              : "Refresh failed. Check the connection and API key.",
      );
    const result = await response.json();
    if (!dlg.open || !indicator.isConnected) return;
    const rows: Item[] = [];
    if (!remove)
      for (const b of result.bookings) {
        const start = new Date(b.start),
          end = new Date(b.end);
        if (end.getTime() - start.getTime() > 7 * 86400000)
          throw Error("Booking longer than seven days. No changes applied.");
        let cursor = start,
          part = 0;
        while (cursor < end) {
          const midnight = new Date(cursor);
          midnight.setUTCHours(24, 0, 0, 0);
          const boundary = midnight < end ? midnight : end;
          rows.push({
            kind: "Event",
            title: b.title,
            id: b.id + "-" + part++,
            category: "Cal.com",
            external: "Cal.com",
            zone: "UTC",
            date: cursor.toISOString().slice(0, 10),
            start: cursor.toISOString().slice(11, 16),
            end:
              boundary === midnight ? "23:59" : end.toISOString().slice(11, 16),
            url: b.url,
            repeat: "Once",
          });
          cursor = boundary;
        }
      }
    await change((s) => {
      s.items = s.items.filter((i) => i.external !== "Cal.com").concat(rows);
      s.calUpdated = remove ? undefined : new Date().toISOString();
    });
  } catch (err) {
    indicator.textContent =
      err instanceof Error ? err.message : "Connection failed.";
  }
}
function settings() {
  return (
    "" +
    `<div class="panel">${heading("Appearance & calendar")}${tabs("theme", ["dark", "light"], data.theme)}
 ${btn("prefs", icon(CalendarDays) + esc(data.zone) + " · Week " + week(day, data) + icon(ChevronRight), "wide")}
 ${btn("places", icon(ArrowUpRight) + "Maps & regular places" + icon(ChevronRight), "wide")}
 ${btn("categories", icon(LayoutList) + "Calendar categories" + icon(ChevronRight), "wide")}
 ${btn("import", icon(GraduationCap) + "Import timetable · PDF or TXT" + icon(ChevronRight), "wide")}
 ${btn("ics", icon(CalendarPlus) + "Import iCalendar (.ics)" + icon(ChevronRight), "wide")}
 ${btn("history", icon(RefreshCw) + "Import history" + icon(ChevronRight), "wide")}</div>
 <div class="panel">${heading("Private vault")}<p>Encrypted on this browser only. Clearing site data removes your vault.</p>
 ${btn("lock", icon(Lock) + (key ? "Lock now" : "Create vault"), "wide")}
 ${key ? btn("export", "Export encrypted backup", "wide") + btn("erase", "Erase local vault", "wide danger") : `<label>Restore encrypted backup<input type="file" accept=".vault" name="restore"></label>`}</div>
 <div class="panel">${heading("Cal.com")}<p>Upcoming confirmed bookings · Read only</p><p>${data.calUpdated ? "Last refreshed " + esc(new Date(data.calUpdated).toLocaleString()) : "Refresh to load your bookings from this computer."}</p>${btn("cal", icon(RefreshCw) + "Refresh Cal.com", "wide link")}${btn("uncal", "Disconnect Cal.com", "wide danger")}</div>
 <div class="panel">${heading("Connections")}${btn("agent", icon(Sparkles) + "Local calendar agent · " + (session ? (allowWrite ? "Editing" : "Read only") : "Off"), "wide")}${btn("phone", icon(Clock3) + "Phone notifications", "wide")}<p>iCloud, PRONOTE, external workspaces and hosted ChatGPT are disconnected.</p><p>On iPhone, open the HTTPS app in Safari, then Share → Add to Home Screen. Set up your vault in the installed app.</p></div>`
  );
}
function brief(weekly = false) {
  const days = range(weekly ? monday(day) : day, weekly ? 7 : 1);
  show(
    days
      .map((d) => {
        const list = events(data, d),
          ts = tasks(d).filter((i) => !done(i, d)),
          { gaps, conflicts } = availability(
            list,
            d === now() ? Math.max(minutes(hour()), 480) : 480,
          );
        const free = gaps.reduce((n, [a, b]) => n + b - a, 0),
          work = ts.reduce((n, i) => n + Number(i.duration || 0), 0);
        return (
          heading(
            fmt(d, { weekday: "long", day: "numeric", month: "short" }),
            "on:" + d,
          ) +
          `<p>${list.length} events · ${ts.length} open tasks · ${conflicts} conflicts</p><p>${work} min estimated ${work > free ? "· Over capacity" : ""}</p><small>Free between 08:00 and 20:00 · ${gaps.map(([a, b]) => time(a) + "–" + time(b)).join(", ") || "No remaining blocks"}</small>` +
          rows([...list, ...ts], d)
        );
      })
      .join("<hr>") +
      (overdue().length ? heading("Overdue") + rows(overdue()) : "") +
      btn("add:Review", "Write review", "wide"),
    weekly ? "Weekly review" : "Daily briefing",
  );
}
function form(
  title: string,
  html: string,
  save: (v: Item) => void,
  label = "Save",
  extra = "",
) {
  show(
    "<form>" + html + "<footer>" + extra + submit(label) + "</footer></form>",
    title,
  );
  dlg.querySelector("form")!.onsubmit = (e) => {
    e.preventDefault();
    save(values(e.currentTarget as HTMLFormElement));
  };
}
function edit(kind: string, i: Item = {}, occ = "") {
  if (!key) return auth(() => edit(kind, i, occ));
  if (i.external)
    return show(
      "<p>Read-only " +
        esc(i.external) +
        " copy · " +
        esc(i.date) +
        " " +
        esc(i.start) +
        " " +
        esc(i.zone) +
        " " +
        esc(i.location) +
        directions(i) +
        "</p><p>" +
        esc(i.notes) +
        "</p>",
      i.title,
    );
  const isTask = task({ kind }),
    event = ["Event", "Class", "Revision"].includes(kind),
    academic = ["Class", "Revision", "Homework", "Exam", "Grade"].includes(
      kind,
    );
  const single = occ && i.repeat && i.repeat !== "Once";
  const zones = Array.from(
    new Set([data.zone, ...Intl.supportedValuesOf("timeZone"), "UTC"]),
  );
  const obj = data.items.filter((x) => x.kind === "Objective");
  form(
    (i.id ? "Edit " : "New ") + kind.toLowerCase(),
    field(
      "Title",
      "title",
      i.title ?? (kind === "Review" ? "Review · " + fmt(day) : ""),
      "text",
      'required autofocus maxlength="160"',
    ) +
      (academic
        ? select("Subject", "subject", data.subjects, i.subject || subj)
        : "") +
      field(
        isTask ? "Due date" : "Date",
        "date",
        single
          ? occ
          : (i.date ?? (page === 2 && filter === "Inbox" ? "" : day)),
        "date",
        isTask ? "" : "required",
      ) +
      (event
        ? '<div class="pair">' +
          field("Start", "start", i.start, "time") +
          field("End", "end", i.end, "time") +
          "</div><small>Leave both blank for all day</small>" +
          select("Time zone", "zone", zones, i.zone || data.zone) +
          select(
            "Calendar",
            "category",
            data.categories,
            i.category || (academic ? "School" : "Personal"),
          ) +
          field("Location / classroom", "location", i.location) +
          '<div id="route">' +
          directions(i) +
          "</div>" +
          field("Meeting URL", "url", i.url, "url", 'placeholder="https://"')
        : "") +
      (kind === "Class" ? field("Teacher", "teacher", i.teacher) : "") +
      ((event || isTask) && !single
        ? '<div class="pair">' +
          select(
            "Repeat",
            "repeat",
            ["Once", "Daily", "Weekly", "Monthly", "A", "B"],
            i.repeat,
          ) +
          field("Until", "until", i.until, "date") +
          "</div>"
        : "") +
      (isTask
        ? '<div class="pair">' +
          select(
            "Priority",
            "priority",
            ["Normal", "High", "Low"],
            i.priority,
          ) +
          field(
            "Minutes",
            "duration",
            i.duration,
            "number",
            'min="1" max="1440"',
          ) +
          "</div>" +
          field("Tags", "tags", i.tags) +
          `<label>Objective<select name="goal"><option value="">None</option>${obj.map((o) => `<option value="${esc(o.id)}" ${i.goal === o.id ? "selected" : ""}>${esc(o.title)}</option>`).join("")}</select></label>`
        : "") +
      (kind === "Grade"
        ? field(
            "Mark out of 20",
            "score",
            i.score,
            "number",
            'min="0" max="20" required step="any"',
          ) +
          field(
            "Coefficient",
            "weight",
            i.weight || "1",
            "number",
            'min=".01" required step="any"',
          )
        : "") +
      (kind === "Objective"
        ? select(
            "Period",
            "period",
            ["Daily", "Weekly", "Monthly", "Long term"],
            i.period,
          ) +
          field(
            "Milestone target",
            "target",
            i.target || "1",
            "number",
            'required min="1"',
          ) +
          field(
            "Progress",
            "progress",
            i.progress || "0",
            "number",
            'min="0" required',
          )
        : "") +
      select(
        "Project",
        "project",
        ["", ...data.projects],
        i.project ?? (page === 4 ? project || data.projects[0] : ""),
      ) +
      `<label>Notes<textarea name="notes">${esc(i.notes)}</textarea></label>`,
    (v) => {
      if (v.date && !/^\d{4}-\d{2}-\d{2}$/.test(v.date))
        return alert("Use a four-digit year.");
      if (
        !v.title.trim() ||
        (v.url && !safe(v.url)) ||
        (v.start && !v.end) ||
        (v.end && (!v.start || v.end <= v.start)) ||
        (v.until && v.until < v.date) ||
        (v.repeat && v.repeat !== "Once" && !v.date) ||
        Number(v.progress) > Number(v.target)
      )
        return alert(
          "Check the title, dates, time range, progress and HTTPS link.",
        );
      if (v.start && ms(v.date, v.start, v.zone) >= ms(v.date, v.end, v.zone))
        return alert("Check daylight saving time.");
      change((s) => {
        const item: Item = { ...i, ...v, kind, id: i.id || uid(), batch: "" };
        if (single) {
          s.items.find((x) => x.id === i.id)!.skip = (i.skip || "") + "," + occ;
          item.id = uid();
          item.repeat = "Once";
          item.skip = "";
        }
        s.items = [...s.items.filter((x) => x.id !== item.id), item];
      });
    },
    single ? "Save occurrence" : "Save",
    i.id
      ? btn(
          "delete:" + i.id + ":" + (single ? occ : ""),
          single ? "Cancel occurrence" : "Delete",
          "danger",
        ) + (single ? btn("edit:" + i.id, "Series") : "")
      : "",
  );
}
function choose(list: string[]) {
  show(
    list.map((k) => btn("add:" + k, icon(Plus) + k, "wide")).join(""),
    "New",
  );
}
function act(action: string) {
  const [a, b, c] = action.split(":");
  switch (a) {
    case "close":
      dlg.close();
      return;
    case "collapse":
      collapsed = !collapsed;
      break;
    case "more":
      return show(
        [4, 5, 7].map(nav).join("") +
          btn("focus", "Focus timer", "wide") +
          btn("lock", key ? "Lock vault" : "Set up vault", "wide"),
        "Command",
      );
    case "page":
      page = +b;
      if (page !== 1) day = now();
      window.scrollTo(0, 0);
      break;
    case "day":
      day = b;
      break;
    case "pick":
      day = b;
      mode = "Day";
      break;
    case "today":
      day = now();
      break;
    case "back":
    case "next": {
      const n = a === "back" ? -1 : 1;
      day =
        page === 1 && mode === "Month"
          ? date(day).add({ months: n }).toString()
          : add(
              day,
              n *
                (page === 1 && mode === "Day"
                  ? 1
                  : page === 1 && mode === "Agenda"
                    ? 14
                    : 7),
            );
      break;
    }
    case "mode":
      mode = b;
      break;
    case "filter":
      filter = b;
      break;
    case "academic":
      academic = b;
      break;
    case "project":
      project = action.slice(8);
      break;
    case "new":
      return choose(types);
    case "academicNew":
      return choose(types.slice(2, 6).concat("Grade"));
    case "workNew":
      return choose(["Event", "Task", "Objective"]);
    case "goal":
      return edit("Objective", { period: b });
    case "schedule":
      page = 1;
      mode = "Day";
      break;
    case "hour":
      return edit("Event", {
        date: b,
        start: time(+c * 60),
        end: time(+c * 60 + 60),
      });
    case "on":
      return edit("Event", { date: b });
    case "add":
      return edit(b);
    case "edit":
      return edit(find(b).kind, find(b), c);
    case "check":
      return change((s) =>
        toggle(
          s.items.find((i) => i.id === b)!,
          c,
        ),
      );
    case "delete":
      if (
        confirm(
          (c ? "Cancel this occurrence of " : "Delete ") + find(b).title + "?",
        )
      )
        return change((s) => {
          if (c)
            s.items.find((i) => i.id === b)!.skip =
              (find(b).skip || "") + "," + c;
          else s.items = s.items.filter((i) => i.id !== b);
        });
      return;
    case "brief":
      return brief();
    case "weekly":
      return brief(true);
    case "chatPlanner":
      return chatPlanner();
    case "voice":
      return voicePlanner();
    case "search":
      show(searchBox, "Search Command");
      bindSearch(dlg);
      return;
    case "capture":
      return capture(
        document.querySelector<HTMLInputElement>(
          dlg.open ? "dialog [name=query]" : "main [name=query]",
        )!.value,
      );
    case "focus":
      return show(
        (focus
          ? btn("stop", focusLabel() + " left · End session", "wide")
          : ["15", "25", "45", "60"]
              .map((n) => btn("start:" + n, n + " minutes", "wide"))
              .join("")) + "<p>Keep Command open for the timer.</p>",
        "Focus",
      );
    case "start":
      focus = Date.now() + Number(b) * 60000;
      break;
    case "stop":
      focus = 0;
      break;
    case "theme":
      return change((s) => (s.theme = b));
    case "lock":
      if (key) {
        if (session) void api("disable", { session });
        location.reload();
      } else auth();
      return;
    case "export": {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([raw!]));
      a.download = "Command-" + now() + ".vault";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return;
    }
    case "erase":
      if (
        prompt(
          "Type ERASE to permanently remove the vault on this browser.",
        ) === "ERASE" &&
        localStorage.getItem("command") === raw
      ) {
        if (data.alertLead) void api("unpair");
        localStorage.removeItem("command");
        location.reload();
      }
      return;
    case "projectNew":
      return form(
        "New project",
        field("Name", "name", "", "text", "required"),
        (v) => {
          if (v.name.trim() && !data.projects.includes(v.name))
            change((s) => s.projects.push(v.name));
        },
      );
    case "categories":
      return form(
        "Calendar categories",
        field(
          "Names separated by commas",
          "names",
          data.categories.join(", "),
          "text",
          "required",
        ),
        (v) => {
          const names = v.names
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean);
          if (names.length) change((s) => (s.categories = names));
        },
      );
    case "places":
      if (!key) return auth(() => act("places"));
      return form(
        "Maps & regular places",
        select(
          "Directions app",
          "maps",
          ["Automatic", "Apple Maps", "Google Maps"],
          data.maps,
        ) +
          '<p>Automatic uses Apple Maps on Apple devices and Google Maps elsewhere. Routes start at your current location. Use full addresses for best results.</p><label>Regular places · one address per line<textarea name="regular" rows="5">' +
          esc(data.regular || "") +
          "</textarea></label><p>Directions stay hidden for matching locations, classroom codes, online meetings and places with three previous calendar dates in the last 90 days.</p>",
        (v) =>
          change((s) => {
            s.maps = v.maps;
            s.regular = v.regular;
          }),
      );
    case "prefs":
      return form(
        "Calendar rules",
        select(
          "Time zone",
          "zone",
          Array.from(
            new Set([data.zone, ...Intl.supportedValuesOf("timeZone"), "UTC"]),
          ),
          data.zone,
        ) +
          field("Week A reference", "anchor", data.anchor, "date", "required") +
          "<p>Weeks alternate through breaks. Check with your school. Overrides apply to one week only.</p>" +
          field("Week containing", "date", day, "date", "required") +
          select(
            "Override",
            "override",
            ["", "A", "B"],
            data.overrides[monday(day)],
          ),
        (v) =>
          change((s) => {
            s.anchor = monday(v.anchor);
            s.zone = v.zone;
            s.overrides[monday(v.date)] = v.override;
          }),
      );
    case "cal":
      return calRefresh();
    case "uncal":
      return calRefresh(true);
    case "agent":
      return void configureAgent();
    case "agentRead":
      return void enableAgent(false);
    case "agentWrite":
      return void enableAgent(true);
    case "agentOff":
      return void endAgent();
    case "phone":
      return void phone();
    case "phoneTest":
      return void api("test")
        .then(() => alert("Push service accepted the test. Check your phone."))
        .catch(() => alert("Test failed. Check this phone’s pairing."));
    case "unpair":
      if (confirm("Remove the phone and its pending reminders?"))
        void api("unpair")
          .then(() => change((s) => delete s.alertLead))
          .catch(() => alert("Disconnect failed."));
      return;
    case "import":
    case "ics":
      if (!key) return auth(() => act(action));
      return importer(a === "ics");
    case "history":
      return show(
        [...new Set(data.items.map((i) => i.batch).filter(Boolean))]
          .map((id) => btn("undo:" + id, esc(id) + " · Undo", "wide"))
          .join("") || "<p>No active imports</p>",
        "Import history",
      );
    case "undo":
      if (confirm("Remove unedited entries from this import?"))
        change((s) => (s.items = s.items.filter((i) => i.batch !== b)));
      return;
  }
  dlg.close();
  render();
}
dlg.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.name === "location") {
    const out = dlg.querySelector("#route");
    if (out) out.innerHTML = directions({ location: el.value });
  }
});
document.addEventListener("click", (e) => {
  const el = (e.target as Element).closest<HTMLElement>("[data-a]");
  if (el) act(el.dataset.a!);
});
document.addEventListener("change", async (e) => {
  const el = e.target as HTMLInputElement;
  if (el.name === "jump" && el.value) {
    day = el.value;
    render();
  }
  if (el.name === "subjectFilter") {
    subj = el.value;
    render();
  }
  if (el.name === "restore" && el.files?.[0])
    auth(undefined, await el.files[0].text());
});
document.addEventListener("keydown", (e) => {
  if (raw && !key) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !dlg.open) {
    e.preventDefault();
    act("search");
  }
  if (e.key === "Escape" && !dlg.open)
    (document.activeElement as HTMLElement)?.blur();
  if (
    !dlg.open &&
    !/INPUT|TEXTAREA|SELECT/.test((e.target as Element).tagName) &&
    !e.metaKey &&
    !e.ctrlKey
  ) {
    if (e.key === "n") act("new");
    if (/^[1-8]$/.test(e.key)) act("page:" + (Number(e.key) - 1));
  }
});
let drag = "",
  sx = 0,
  sy = 0;
main.ondragstart = (e) => {
  drag = (e.target as HTMLElement).dataset.id || "";
};
main.ondragover = (e) => e.preventDefault();
main.ondrop = (e) => {
  e.preventDefault();
  const d = (e.target as HTMLElement).closest<HTMLElement>("[data-drop]")
    ?.dataset.drop;
  if (d && drag && find(drag).repeat === "Once")
    edit(find(drag).kind, { ...find(drag), date: d });
  drag = "";
};
main.ontouchstart = (e) => {
  sx = e.touches[0].clientX;
  sy = e.touches[0].clientY;
};
main.ontouchend = (e) => {
  const dx = e.changedTouches[0].clientX - sx;
  if (
    [0, 1, 3].includes(page) &&
    Math.abs(dx) > 95 &&
    Math.abs(e.changedTouches[0].clientY - sy) < 45 &&
    !(e.target as Element).closest(".tabs")
  )
    act(dx > 0 ? "back" : "next");
};
setInterval(() => {
  if (focus && Date.now() >= focus) {
    focus = 0;
    toast("Focus session complete");
  }
  const el = document.querySelector("#focus");
  if (el) el.textContent = focusLabel();
  const next = document.querySelector<HTMLElement>("[data-stamp]");
  if (next) {
    const n = Math.ceil((Number(next.dataset.stamp) - Date.now()) / 60000);
    if (n <= 0 && !dlg.open) render();
    else {
      next.textContent =
        n > 60
          ? Math.floor(n / 60) + "h " + (n % 60) + "m"
          : Math.max(0, n) + " min";
      next.style.setProperty("--pct", Math.min(n / 60, 1) * 360 + "deg");
    }
  }
}, 1000);
matchMedia("(min-width:961px)").addEventListener("change", () => {
  if (page === 1 && !dlg.open) render();
});
if (raw) {
  main.innerHTML =
    '<div class="locked"><img width="100" height="100" src="/512.png" alt="Command"></div>';
  auth();
} else render();
if ("serviceWorker" in navigator && import.meta.env.PROD)
  navigator.serviceWorker.register("/sw.js");

function importer(ics: boolean) {
  show(
    `<label>Choose a local file<input type="file" accept="${ics ? ".ics" : ".pdf,.txt"}"></label><p>${ics ? "Single-day events only. Recurring and unsupported events are skipped." : "Choose the reviewed timetable .txt file or a PDF. Edit the class rules below before confirming. Times use Europe/Paris."}</p><div id="preview"></div>` +
      (ics
        ? ""
        : `<small>Subject | YYYY-MM-DD | HH:mm | HH:mm | Teacher | Room | Once, Weekly, A or B | End date</small><textarea rows="7" aria-label="Class rules"></textarea>`) +
      `<p id="message"></p><button id="review">Review</button><div id="confirm"></div>`,
    ics ? "iCalendar preview" : "Timetable preview",
  );
  const input = dlg.querySelector("input")!,
    preview = dlg.querySelector("#preview")!,
    msg = dlg.querySelector("#message")!,
    confirmBox = dlg.querySelector("#confirm")!;
  let items: Item[] = [],
    skipped = 0;
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    preview.innerHTML = "";
    confirmBox.innerHTML = "";
    items = [];
    msg.textContent = "Reading…";
    try {
      if (file.size > 10000000) throw Error("10 MB limit");
      if (!ics && file.name.toLowerCase().endsWith(".txt")) {
        dlg.querySelector("textarea")!.value = await file.text();
        msg.textContent =
          "Review all rules, including EPS. Press Review to check for duplicates.";
        return;
      }
      const lib = await import("./imports.ts");
      if (ics) {
        const result = lib.readICS(await file.text(), data.zone);
        items = result.items;
        skipped = result.skipped;
        msg.textContent =
          items.length + " candidates · " + skipped + " unsupported";
      } else {
        await lib.pdf(file, preview as HTMLElement, data.subjects);
        msg.textContent = "Review the layout and fill in the class rules.";
      }
    } catch (e) {
      msg.textContent = "Could not read file. " + String(e);
    }
  };
  dlg
    .querySelector("textarea")
    ?.addEventListener("input", () => (confirmBox.innerHTML = ""));
  dlg.querySelector<HTMLButtonElement>("#review")!.onclick = async () => {
    confirmBox.innerHTML = "";
    try {
      if (!ics)
        items = (await import("./imports.ts")).rules(
          dlg.querySelector("textarea")!.value,
          "Europe/Paris",
        );
      const signature = (i: Item) =>
        [i.kind, i.title, i.date, i.start, i.end, i.repeat].join("|");
      const seen = new Set(data.items.map(signature));
      const fresh = items.filter((i) => {
        const k = signature(i);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      msg.textContent =
        fresh.length +
        " new · " +
        (items.length - fresh.length) +
        " duplicates · " +
        skipped +
        " unsupported";
      confirmBox.innerHTML =
        fresh
          .map(
            (i) =>
              "<p>" +
              [
                i.title,
                i.date,
                i.start,
                i.end,
                i.zone,
                i.teacher,
                i.location,
                i.repeat,
                i.until,
              ]
                .filter(Boolean)
                .map(esc)
                .join(" · ") +
              "</p>",
          )
          .join("") +
        (fresh.length ? '<button class="primary">Confirm import</button>' : "");
      const button = confirmBox.querySelector("button");
      if (button)
        button.onclick = () =>
          change((s) => {
            const batch = now() + " " + uid().slice(0, 6);
            for (const i of fresh) {
              if (i.subject && !s.subjects.includes(i.subject))
                s.subjects.push(i.subject);
              s.items.push({ ...i, id: uid(), batch });
            }
          });
    } catch (e) {
      msg.textContent = String(e);
    }
  };
}
