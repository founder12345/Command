# Command • local edition

Open [Command](http://127.0.0.1:4197/) on this Windows computer. If the server is stopped, run **Start Command.cmd** in this folder and keep the window open. On macOS or Windows with Node 24, run `node serve.mjs` from the built folder. The server serves only the compiled dist directory to this machine. Never open index.html directly.

### First use

1. Select Set up vault or add an event. Choose a unique passphrase of at least 12 characters. Losing it means losing access.
2. Use N to add, 1–8 to switch views and Ctrl/Cmd K to search. Press Escape to leave the search field. Try “Study tomorrow at 17:00”. Review and save the proposed item.
3. In Calendar click a week slot, or swipe the date range on a phone. Click an event to edit it. A repeating event offers occurrence and series actions. Use the calendar date field for distant dates.
4. In Settings review the timezone, school rotations and import options. The initial week rule is only a starting assumption. Confirm each EPS rotation with your school.
5. Export an encrypted backup from Settings regularly. Restore it in Settings in a fresh browser profile **before** creating a vault. Copies diverge after transfer. Use a single device as the source of truth.

### Build and QA

Node 24 with npm. From a source checkout run `npm ci`, `npm test`, `npm run build`, then `npm start`. Run `npm run qa` with Edge installed. The QA runner uses a clean browser context and saves screenshots to ignored test-results. Set BROWSER=chrome for a local Chrome install. The bundled build already includes dist.

### iPhone

A trusted private HTTPS origin is required. The Windows loopback URL is not accessible from your phone. Publish only dist at the dedicated origin root, using the headers from vercel.json. Choose a stable host before entering real data. In Safari use Share → Add to Home Screen → Open as Web App → Add. Create or restore the vault inside the installed app. Check offline reload before relying on it. [Apple installation instructions](https://support.apple.com/guide/iphone/iphea86e5236/ios).

Read ROADMAP.md and SECURITY.md before use. This is a local working build, with no hosted deployment or external synchronization.

### Desktop agent and phone reminders

The Windows host now includes a local agent and optional Web Push scheduling. See INTEGRATIONS.md. The agent runs via local stdin/stdout or MCP stdio. The separate notification companion lives in receiver/. Only that directory may be published as the phone app. Do not publish the server or any vault, private settings, pairing codes or school documents.

A personal timetable can be reviewed using Settings → Import timetable → choose a TXT file → Review → Confirm import. Format each line as subject | YYYY-MM-DD | HH:mm | HH:mm | teacher | room | Weekly, A, B or Once | inclusive end date. School times are Paris local time. No personal timetable is distributed in this repository.
