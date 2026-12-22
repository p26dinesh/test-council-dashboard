// Google sign-in. The token lives in this variable only, never in localStorage.
import { CONFIG } from './config.js';

let token = null;
let onSignedIn = () => {};
let waiting = null;

export const getToken = () => token;

/** Loads Google's script and says what to do after someone signs in. */
export async function startAuth(callback) {
  onSignedIn = callback;
  await loadScript(CONFIG.signInScript);
  google.accounts.id.initialize({
    client_id: CONFIG.clientId,
    auto_select: true,
    callback: receive,
  });
}

function receive({ credential }) {
  token = credential;
  if (waiting) waiting(true);
  else onSignedIn();
}

/** Draws the Google button, and offers one-tap sign-in to people who came before. */
export function showSignInButton(box) {
  google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'signin_with' });
  google.accounts.id.prompt();
}

/** The token lasts about an hour. Asks Google for a new one without leaving the screen. */
export function renewToken() {
  token = null;
  return new Promise((resolve) => {
    const finish = (ok) => {
      clearTimeout(timer);
      waiting = null;
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), 8000);
    waiting = finish;
    google.accounts.id.prompt();
  });
}

export function signOut() {
  token = null;
  google.accounts.id.disableAutoSelect();
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Google sign-in didn't load. Check your connection."));
    document.head.append(script);
  });
}
