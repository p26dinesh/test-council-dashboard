# Setup

How to set this up on the proper council accounts. It includes every problem met in the trial
run of 22 and 23 December 2026, so following it in order should avoid them all.

Six parts. Each ends with a check. Do not start the next part until the check passes.

## Before you start

**Use the right account.** Most trial problems came from being in the wrong account.

- Google: use a council **Gmail**, never an `@iima.ac.in` account. IIMA has turned off Google Cloud
  for its users.
- Make a new Chrome profile signed in to **only** that Gmail. Do parts 2 to 5 there.
- GitHub: know which username owns the repository. Your computer may have a different one saved.

**Four values look alike.** Write each one down as you get it, and check its shape before pasting.

| Value | Looks like | From | Goes in |
| --- | --- | --- | --- |
| Client ID | `5440...-ut5i....apps.googleusercontent.com` | Part 3 | `web/config.js` **and** Script Property `CLIENT_ID` |
| Script ID | `1Qr1Dt...`, about 57 characters | Part 4 | `.clasp.json` only |
| Sheet ID | `1AbC...`, about 44 characters | Part 4 | Script Property `SHEET_ID` only |
| Web app URL | `https://script.google.com/macros/s/.../exec` | Part 5 | `web/config.js` only |

If a client ID does not end in `.apps.googleusercontent.com`, it is the wrong value.

## 1. Make a clean copy

The trial folder is tied to the trial accounts, so start from a copy. In a terminal in the folder
that holds `council-dashboard`:

    robocopy council-dashboard council-dashboard-main /E /XD .git /XF .clasp.json
    cd council-dashboard-main

In `web/config.js`, set the **test** part back to placeholders:

    serverUrl: 'PASTE_TEST_WEB_APP_URL',
    clientId: 'PASTE_CLIENT_ID',

**Check:** the new folder has `.github\workflows\ci.yml`, and has no `.git` folder or `.clasp.json`.

Testing on your own computer is optional, because GitHub runs the tests on every push. With Node 22
or newer: `npm test`, or `npm run dev` and open http://localhost:8000.

## 2. GitHub repository and page

1. Create the council Gmail. Turn on 2-step verification and store the recovery codes with the deputy.
2. On GitHub, create a free organisation, with you and the deputy as owners.
3. In it, create an empty **public** repository called `council-dashboard` (no README).
   Free GitHub Pages needs a public repository. It holds code only, never member data.
4. In the repository: Settings > Pages > Source: **GitHub Actions**. Do this before pushing.
5. In the new folder, put your GitHub username before the `@`, so Git doesn't use another saved login:

       git init -b main
       git add .
       git commit -m "Council dashboard"
       git remote add origin https://<your-github-username>@github.com/<organisation>/council-dashboard.git
       git push -u origin main

   If a browser sign-in opens, check that it is logged in to GitHub as that same username.

**Check:** the Actions tab turns green, and
`https://<organisation>.github.io/council-dashboard/test/` says "Hello, world".

## 3. Google sign-in client

At https://console.cloud.google.com, in the Gmail profile:

1. Create a project called `council-dashboard`.
2. Open **Google Auth Platform** and get started. App name: Acads Council dashboard.
   Audience: **External**. Use the Gmail as support and contact email. Add no scopes and no logo.
3. **Audience** > **Publish app**, so sign-in isn't limited to a list of test users.
   Our own Members tab decides who gets in.
4. **Clients** > **Create client** > **Web application**.
   Under **Authorized JavaScript origins** add `https://<organisation>.github.io`:
   no path and no slash at the end. Leave redirect URIs empty.
5. Copy the **client ID**. The client secret is not used anywhere.

**Check:** the value you copied ends in `.apps.googleusercontent.com`.

## 4. Server and sheet

Still in the Gmail profile:

1. At https://script.google.com/home/usersettings turn on the **Google Apps Script API**.
2. At https://sheets.new create a sheet called `Council dashboard data`. Leave it empty.
   Its ID is the part of the address between `/d/` and `/edit`.
   (In the trial, Google refused to let the script create the sheet itself.)
3. At https://script.google.com create a project called `council-dashboard`.
4. In it, open **Project Settings** (the gear), copy the **Script ID**, and add three **Script Properties**:

   | Property | Value |
   | --- | --- |
   | `CLIENT_ID` | the client ID from part 3, **not** the Script ID shown on this same page |
   | `SHEET_ID` | the sheet ID from step 2 |
   | `SEED_ADMINS` | `Your Name <you@example.com>, Deputy Name <deputy@example.com>` |

   Use the Google addresses you will each sign in with, for two different people.
5. In the new folder, copy `.clasp.example.json` to `.clasp.json` and paste the Script ID into it.
6. Log in to `clasp`. It remembers the last account, so log out first:

       npm install -g @google/clasp
       clasp logout
       clasp login

   The link may open in the wrong Chrome profile. If so, close that tab without approving, and paste
   the link from the terminal into the Gmail profile. Tick every permission box.
7. The terminal must say `You are logged in as <the council Gmail>`. Only then:

       clasp push

   Type `y` if asked to overwrite the manifest.
8. Reload the Apps Script editor, open `setup.gs`, choose **setup** and press **Run**.
   Google warns that the app isn't verified, because it is your own script:
   choose Advanced, then continue, and tick every box.

**Check:** the execution log says "All tabs match the schema. Active admins: 2", and the sheet has
seven tabs. Never share that sheet with members.

## 5. Publish the server and connect the page

1. In the Apps Script editor: **Deploy** > **New deployment** > **Web app**.
   Execute as: **Me**. Who has access: **Anyone** (not "Anyone with Google account",
   which breaks calls from the page). Copy the web app URL.
2. Open that URL in an Incognito window. It should show `"ok":true`.
3. In `web/config.js`, in the **test** part, set `serverUrl` to the web app URL and `clientId` to the
   client ID.
4. Compare `clientId` with the `CLIENT_ID` Script Property. They must be identical.
5. Commit and push:

       git add web/config.js
       git commit -m "Connect the server"
       git push

**Check:** when Actions is green, press Ctrl+Shift+R on the `/test/` page and sign in with an address
from `SEED_ADMINS`. You see a greeting with your name, and the Members screen.

## 6. Prove the roles work

1. On **Members**, add another Google account of yours as a Member.
2. Sign in with it in an Incognito window: only Home shows.
3. As admin, change it to Cell head with a cell, and sign in again there: the role changes.
4. Set it to Left the team and sign in again: it is turned away.
5. Open the sheet's **Log** tab: each change is there with before and after.
6. Sign in once with an `@iima.ac.in` account that is on the list. IIMA may block outside apps, and
   it is better to find out before inviting the team.
7. Repeat the sign-in on one Android phone and one iPhone.

## Changing things later

| You changed | Do this |
| --- | --- |
| `web/` | Commit and push. The page updates itself. |
| `server/` | `clasp push`, then `clasp update-deployment <deployment ID>` |
| A Script Property | Save it. Nothing to push or deploy. |

The deployment ID is the part of the web app URL between `/s/` and `/exec`.
Don't make a new deployment each time: that gives a new URL and the page would keep using the old one.

Once setup works, protect `main`: Settings > Rules > Rulesets, require a pull request and
the `test` check, and block force pushes.

## If something goes wrong

Rows marked * happened in the trial.

| You see | Cause and fix |
| --- | --- |
| * `git push`: "Permission denied to <another user>", 403 | Git used another saved GitHub login. Run `git remote set-url origin https://<your-github-username>@github.com/<organisation>/council-dashboard.git` and push again. |
| * "You do not have access to Google Cloud Platform" | You are in an IIMA account. Switch to the Gmail profile. |
| * `clasp push`: "The caller does not have permission" | `clasp` is logged in to the wrong account. Do part 4, step 6 again. |
| * `setup`: "You do not have permission to access the requested document" | `SHEET_ID` is missing, or the sheet belongs to another account. Do part 4, steps 2 and 4. If it stays, remove the script at https://myaccount.google.com/connections, run `setup` again and tick every box. |
| * Google: "The OAuth client was not found", 401 invalid_client | `clientId` in `web/config.js` is wrong. In the trial it was the Script ID. |
| * Google accepts you, then the page says the server didn't accept the sign-in | The `CLIENT_ID` Script Property doesn't match `clientId` in `web/config.js`. |
| Publish job fails at "configure-pages" | Pages source isn't set to GitHub Actions. |
| Google button missing, or "origin not allowed" | The origin in part 3 is wrong, or was added only minutes ago. |
| "Couldn't reach the server" | Access isn't "Anyone", or `serverUrl` is wrong. |
| "Isn't on the council list" | That email isn't in Members, or its status is left. |
| "Something went wrong on the server" | See the last row of the Log tab, or Executions in Apps Script. |
| A server change has no effect | You pushed but didn't run `clasp update-deployment`. |
