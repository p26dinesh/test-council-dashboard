# Council dashboard

Sign-in, roles and a hello page for the Acads Council team. Task tracking comes next.
Plain HTML and JavaScript on GitHub Pages, Google Apps Script as the server, Google Sheets as the data.

- Setting it up, or moving it to new accounts: follow [SETUP.md](SETUP.md) in order.
- Something broke: see the table at the end of [SETUP.md](SETUP.md#if-something-goes-wrong).
- Try it with no accounts: `npm run dev`, then open http://localhost:8000.
- Run the tests: `npm test`.

| Folder | Holds |
| --- | --- |
| `web/` | The page. `config.js` has public addresses only. |
| `server/` | Apps Script code: `auth.js` checks who you are, `roles.js` what you may do, `actions/` has one file per action. |
| `tests/` | Server tests, with stand-ins for Google's services. |
| `tools/` | The local development server. Never published. |

To add an action: write `server/actions/<name>.js` with the role check as its first line, list it in
`routes_()` in `server/main.js`, and add a test.

Never commit member data, the sheet ID, or `.clasp.json`.
