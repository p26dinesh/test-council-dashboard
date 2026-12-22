# Changelog

## 0.1.0 (unreleased)

- Google sign-in, checked by the server against the Members tab.
- Three roles (member, cell head, admin), checked on every action.
- Hello page, and a Members screen for admins to add people and change roles.
- Audit log, read-only switch, and a guard that keeps at least two admins.
- Actions: `health.ping`, `me.get`, `cells.list`, `members.list`, `members.upsert`.
- One-step `setup()` that builds the sheet; tests and test-site publishing on every push.
