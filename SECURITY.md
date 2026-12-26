# Privacy boundaries

Command is intended for a trusted, single-user browser profile. The local passphrase unlocks an AES-256-GCM snapshot. Key derivation uses PBKDF2-SHA256 with 600,000 iterations and a random 16-byte salt. Each save uses a random 12-byte IV. The key stays in page memory. [OWASP guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

Use Lock vault when stepping away. There is no automatic idle lock or recovery service. Other unlocked tabs remain open. Local malware, extensions, a compromised hosting origin, weak passphrases or browser storage deletion can compromise privacy or availability. Browser storage limits apply. Keep encrypted backups outside the repo. Erasing a vault removes this origin's snapshot, leaving backups and other devices unchanged.

The release server binds only to IPv4 loopback, checks Host and serves a build allowlist. No API accepts cookies or outbound URLs. Meeting links require HTTPS and open without a referrer. PDF and ICS parsing runs locally. Only import trusted files. Sensitive integrations are disabled. The database migration uses explicit grants and row policies following [Supabase guidance](https://supabase.com/docs/guides/database/postgres/row-level-security). Do not expose server credentials to this build.

The local tests are not a penetration test. Review CSP, hosting configuration, session expiration, denial-of-service limits, encrypted secret management and backup recovery before remote use.

### Integration storage

The local bridge uses a one-hour, Windows DPAPI-protected agent capability, same-origin desktop controls, heartbeat checks, limits on call frequency, conflict checks and encrypted write history. Other local processes running as this Windows user can use the enabled permission. Do not enable on an untrusted computer. The scheduler stores reminder times, hashes and an encrypted subscription outside dist. Although titles are excluded, timestamps are sensitive. Disconnect the phone before transferring or deleting this installation. The public phone receiver is separate from the desktop service.
