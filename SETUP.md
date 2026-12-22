# Setup

Six parts, in order. Each ends with a check. Do not start the next part until the check passes.
Do parts 2 to 5 in a separate Chrome profile signed in only to the council Google account.
Apps Script often opens the wrong account when several are signed in.

Keep these four values in a note as you go:

| Value | Comes from |
| --- | --- |
| Page origin, `https://<account>.github.io` | Part 2 |
| Client ID, ends in `.apps.googleusercontent.com` | Part 3 |
| Script ID | Part 4 |
| Web app URL, ends in `/exec` | Part 5 |

## 1. Try it on your computer

You need Node 22 or newer (`node -v`; get it from nodejs.org) and Git.
In a terminal opened in this folder:

    npm test
    npm run dev

Open http://localhost:8000. Google and the sheet are faked here, and data resets on restart.

**Check:** sign in as each person.
- asha and dev (admins) see Members, and can add people and change roles.
- hema (cell head), manu and omar (members) see only Home.
- stranger is turned away.

If PowerShell blocks `npm`, type `npm.cmd` instead.

## 2. Accounts, repository and page

1. Create the council Google account (D7), for example a Gmail address used only for this.
   Turn on 2-step verification and store the recovery codes with the deputy.
2. On GitHub, create a free organisation for the council, with you and the deputy as owners.
3. In it, create an empty **public** repository called `council-dashboard` (no README).
   Free GitHub Pages needs a public repository. It holds code only, never member data.
4. In the repository: Settings > Pages > Source: **GitHub Actions**. Do this before pushing.
5. Save the `ci.yml` file from the chat into `.github/workflows/` in this folder.
   It runs the tests and publishes the page.
6. In this folder:

       git init -b main
       git add .
       git commit -m "Skeleton: sign-in, roles, hello page"
       git remote add origin https://github.com/<account>/council-dashboard.git
       git push -u origin main

**Check:** the Actions tab turns green, and `https://<account>.github.io/council-dashboard/test/`
says "Hello, world".

## 3. Google sign-in client

At https://console.cloud.google.com, as the council account:

1. Create a project called `council-dashboard`.
2. Open **Google Auth Platform** and get started. App name: Acads Council dashboard.
   Audience: **External**. Add the council email as support and contact email. Add no scopes and no logo.
3. **Audience** > **Publish app**, so sign-in isn't limited to a list of test users.
   Our own Members tab decides who gets in.
4. **Clients** > **Create client** > **Web application**.
   Under **Authorized JavaScript origins** add `https://<account>.github.io`:
   no path and no slash at the end. Leave redirect URIs empty.

**Check:** you have copied the client ID. The client secret is not used anywhere.

## 4. Server and sheet

1. At https://script.google.com/home/usersettings turn on the **Google Apps Script API**.
2. At https://script.google.com create a project called `council-dashboard-test`.
3. In it, open **Project Settings**, copy the **Script ID**, and add two **Script Properties**:

   | Property | Value |
   | --- | --- |
   | `CLIENT_ID` | the client ID from part 3 |
   | `SEED_ADMINS` | `Your Name <you@gmail.com>, Deputy Name <deputy@gmail.com>` |

   Use the Google addresses you will both sign in with.
4. In this folder, copy `.clasp.example.json` to `.clasp.json` and paste the Script ID into it. Then:

       npm install -g @google/clasp
       clasp login
       clasp push

   Log in as the council account. Say yes if asked to overwrite the manifest.
5. Reload the Apps Script editor, open `setup.gs`, choose **setup** and press **Run**.
   Google warns that the app isn't verified, because it is your own script:
   choose Advanced, then continue.

**Check:** the execution log says "All tabs match the schema" with the number of admins, and links
to the new sheet. Never share that sheet with members.

## 5. Publish the server and connect the page

1. In the Apps Script editor: **Deploy** > **New deployment** > **Web app**.
   Execute as: **Me**. Who has access: **Anyone** (not "Anyone with Google account",
   which breaks calls from the page). Copy the web app URL.
2. Open that URL in a private window. It should show `"ok":true`.
3. In `web/config.js`, fill in `serverUrl` and `clientId` in the **test** part.
4. Commit and push:

       git add web/config.js
       git commit -m "Connect the test server"
       git push

**Check:** on the `/test/` page, sign in with Google and see "Good evening, <your name>".

## 6. Prove the roles work

1. On **Members**, add a second Google account of yours as a Member.
2. Sign in with it in a private window: only Home shows.
3. As admin, change it to Cell head with a cell, and refresh the private window: the role changes.
4. Set it to Left the team and refresh: it is turned away.
5. Open the sheet's **Log** tab: each change is there with before and after.
6. Repeat the sign-in on one Android phone and one iPhone.

## Changing things later

| You changed | Do this |
| --- | --- |
| `web/` | Commit and push. The page updates itself. |
| `server/` | `npm test`, `clasp push`, then `clasp update-deployment <deployment ID>` |

The deployment ID is the part of the web app URL between `/s/` and `/exec`.
Don't make a new deployment each time: that gives a new URL and the page would keep using the old one.

Once the first setup works, protect `main`: Settings > Rules > Rulesets, require a pull request and
the `test` check, and block force pushes.

## If something goes wrong

| You see | Usually means |
| --- | --- |
| Publish job fails at "configure-pages" | Pages source isn't set to GitHub Actions |
| Google button missing, or "origin not allowed" | The origin in part 3 is wrong, or was added minutes ago |
| "Couldn't reach the server" | Access isn't "Anyone", or `serverUrl` is wrong |
| "Isn't on the council list" | That email isn't in Members, or its status is left |
| "Something went wrong on the server" | See the Log tab, or Executions in Apps Script |
| A server change has no effect | You pushed but didn't run `clasp update-deployment` |
