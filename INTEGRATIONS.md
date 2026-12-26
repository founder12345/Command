# Integration boundaries

**iCloud Calendar** is installed in ChatGPT. Calendar operations were unavailable in this session. Its authorization does not pass to this PWA. No live calendar was queried or changed. Under Settings choose Import iCalendar and review the .ics preview. Recurrence, cancelled entries and multiday entries are skipped. The preview counts unsupported items. Floating times use the selected zone. Imports are local snapshots. Undo affects only the local copy. CalDAV discovery, secret storage, sync tokens, ETags, read-only trial and controlled write tests remain pending.

**School.** [Ministry calendar for Paris, Zone C](https://data.education.gouv.fr/explore/dataset/fr-en-calendrier-scolaire/table/?refine.location=Paris&refine.annee_scolaire=2026-2027). Breaks start after Saturday classes. A/B alternation across holidays is provisional. The PDF viewer renders up to five pages and extracts subject label candidates with page coordinates. Use the displayed pipe-separated format, one rule per line. Include blank teacher and room fields where missing. Use YYYY-MM-DD and HH:mm. The final field is the inclusive end date. Review before confirming. Imported files are not retained. PRONOTE remains unavailable without an authorized school export. Do not enter ENT credentials.

**Hosting.** The current build requires no subscription. The connected Vercel team uses [Hobby](https://vercel.com/legal/terms), restricted to personal or non-commercial use. Check eligibility for professional use before hosting. [Hobby cron](https://vercel.com/docs/cron-jobs/usage-and-pricing) is daily with hour-level precision. It cannot deliver per-event reminders reliably. [Supabase Free](https://supabase.com/kb/faqs/platform/free-postgres-for-side-projects) lists two projects with 500 MB per database. No free slot has been reserved. No external hosting was enabled.

**ChatGPT.** [Custom MCP guidance](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). Account-specific compatibility is unverified. The Windows stdio adapter is local only. Before connecting, require OAuth authorization, separate read/write grants, object validation, revocation, redacted audit events, rate limits, idempotency and explicit confirmation. The local alternative is to use Intelligence → Daily briefing or Weekly review, then enter selected actions in Search. No automatic AI data transfer.

**Other services.** No external workspace API is assumed. Apple Shortcuts is not connected. Focus is an in-page timer. It cannot guarantee delivery, access Clock alarms or override silent mode.

## Cal.com on Windows

Settings → Refresh Cal.com requests Windows confirmation, then reads upcoming accepted bookings from the [Cal.com v2 API](https://cal.com/docs/api-reference/v2/bookings/get-all-bookings). The app replaces its previous Cal.com snapshot only after a successful complete fetch. No background jobs or remote writes. No contact list, attendee records or form responses are imported. A booking crossing midnight UTC is split into day segments with minute precision.

To add or rotate a key, run `node connect.mjs` in the project folder in a Windows terminal. Paste the new credential only at the hidden prompt. Verification precedes replacement. Windows DPAPI binds the encrypted key to the current Windows user on this computer. The ignored .command-private directory is outside dist and is excluded from distribution. The vault backup excludes the API key. Processes running as the same Windows account are within the trust boundary.

Disconnect removes the saved local key after confirmation. It does not revoke the key at Cal.com. Use Cal.com Settings → Security → API Keys to revoke a shared or superseded key. Never send new keys in chat.

## Windows local agent

Run the release server and open the unlocked vault. In Settings → Local calendar agent, select schedule reads or reads and edits. The grant lasts one hour in the open app. Locking or closing the app stops edits. Choose End session to revoke immediately. Only enable it when you trust other processes running as your Windows user. The agent cannot delete, write external calendars, change recurring rules or double-book timed events.

In an MCP client supporting local stdio, set the executable to node and the sole argument to the absolute path to agent.mjs. For this desktop agent the same interface accepts one request per line through stdin. Use an eight-character or longer unique requestId per mutation.

    {"name":"get_schedule","arguments":{"date":"2027-01-04"}}
    {"name":"create_event","arguments":{"requestId":"example-001","date":"2027-01-04","start":"18:00","end":"18:30","title":"Review"}}
    {"name":"update_event","arguments":{"requestId":"example-002","eventId":"ID returned above","start":"18:30","end":"19:00"}}

Calls are restricted to the Windows loopback bridge. This is not a hosted ChatGPT custom connector. A remote deployment would require HTTPS, scoped OAuth and a compatible ChatGPT account. Never expose the local port to the internet.

## Phone notifications

Use Safari on iOS 16.4 or later. Open the paired receiver URL shown in Settings → Phone notifications. Share → Add to Home Screen, launch the icon, allow notifications and copy the encrypted pairing code. Transfer it privately to the desktop and paste it into the same settings screen. Choose a lead time and Pair phone. Open Phone notifications again and press Test. A successful response means provider acceptance. Confirm receipt on the device. Stop notifications on the phone and disconnect from the computer to revoke.

The Windows server schedules the next 30 days when the vault opens or changes. Keep the computer awake, online and serving Command. Timed classes and events generate generic Paris-time notifications. No all-day or task pushes. The receiver uses a public VAPID key and RSA public key. Private keys are Windows DPAPI-protected and never distributed. A fresh clone lacks the paired computer's private keys. Deploy your own key pair and matching receiver before using push elsewhere. Only one phone is paired at a time. Pairing another replaces the previous subscription. No remote calendar data is sent to Vercel.

