// Public values only. Anyone can read this file, and that is fine:
// the server checks every request, so these are addresses, not secrets.

export const APP_VERSION = "0.1.0";

const GOOGLE_SIGN_IN = "https://accounts.google.com/gsi/client";

const SETTINGS = {
  // `npm run dev` on your own computer. No Google account needed.
  local: {
    serverUrl: "/api",
    clientId: "dev-client",
    signInScript: "/dev/gsi.js",
  },

  // https://<account>.github.io/<repo>/test/
  test: {
    serverUrl:
      "https://script.google.com/macros/s/AKfycbzouC2CGCyJ6nfVmMVWTMyt0pGKpamGrkbYA2nrsVy_CmFdHW3PC75xvbY6RLtCAmXPCA/exec",
    clientId:
      "544022082622-ut5ie63h0827ki8ut6ue1em6t6q408ua.apps.googleusercontent.com",
    signInScript: GOOGLE_SIGN_IN,
  },

  // https://<account>.github.io/<repo>/  (filled in at the first release)
  live: {
    serverUrl: "PASTE_LIVE_WEB_APP_URL",
    clientId: "PASTE_CLIENT_ID",
    signInScript: GOOGLE_SIGN_IN,
  },
};

function currentEnvironment() {
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return "local";
  return location.pathname.includes("/test/") ? "test" : "live";
}

export const ENVIRONMENT = currentEnvironment();
export const CONFIG = SETTINGS[ENVIRONMENT];
export const IS_CONFIGURED = !Object.values(CONFIG).some((v) =>
  v.startsWith("PASTE_"),
);
