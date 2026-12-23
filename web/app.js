// Start-up and routing. Hiding a link here is a convenience, not security:
// the server checks the role on every call.
import { call } from './api.js';
import { getToken, signOut, startAuth } from './auth.js';
import { ENVIRONMENT, IS_CONFIGURED } from './config.js';
import { h } from './ui/dom.js';
import { toast } from './ui/toast.js';
import { adminView } from './views/admin.js';
import { homeView } from './views/home.js';
import { signInView } from './views/signin.js';

const ROUTES = {
  '#/home': { title: 'Home', view: homeView, roles: ['member', 'head', 'admin'] },
  '#/admin': { title: 'Members', view: adminView, roles: ['admin'] },
};

const root = document.getElementById('view');
const nav = document.getElementById('nav');
let me = null;
let visit = 0;

async function render() {
  const mine = (visit += 1);
  const isCurrent = () => mine === visit;
  if (!me) return;
  let route = ROUTES[location.hash.split('?')[0]];
  if (!route || !route.roles.includes(me.role)) {
    history.replaceState(null, '', '#/home');
    route = ROUTES['#/home'];
  }
  drawNav();
  try {
    await route.view(root, { me, isCurrent });
  } catch (err) {
    if (isCurrent()) showProblem(err);
  }
}

function drawNav() {
  const here = location.hash.split('?')[0];
  nav.replaceChildren(
    ...Object.entries(ROUTES)
      .filter(([, r]) => r.roles.includes(me.role))
      .map(([hash, r]) => {
        const link = h('a', { href: hash }, r.title);
        if (hash === here) link.setAttribute('aria-current', 'page');
        return link;
      }),
    h('button', { onclick: leave }, 'Sign out')
  );
}

async function enter() {
  root.replaceChildren(h('p', { className: 'muted', role: 'status' }, 'Signing you in…'));
  try {
    me = await call('me.get');
    await render();
  } catch (err) {
    showProblem(err);
  }
}

function leave(message) {
  signOut();
  me = null;
  visit += 1;
  nav.replaceChildren();
  signInView(root, { message: typeof message === 'string' ? message : undefined });
}

function showProblem(err) {
  if (err.code === 'NOT_ALLOWED') {
    leave("This Google account isn't on the council list. Try another account, or ask an admin to add you.");
  } else if (err.code === 'UNAUTHENTICATED') {
    leave("The server didn't accept your sign-in. Please sign in again. If this keeps happening, tell an admin.");
  } else {
    toast(err.message);
    root.replaceChildren(
      h('section', { className: 'card' },
        h('p', { role: 'alert' }, err.message),
        h('button', { className: 'primary', onclick: () => (me ? render() : enter()) }, 'Try again'))
    );
  }
}

async function start() {
  if (ENVIRONMENT !== 'live') document.getElementById('env').textContent = ENVIRONMENT;
  if (!IS_CONFIGURED) {
    root.replaceChildren(h('section', { className: 'card' },
      h('h1', {}, 'Hello, world'),
      h('p', {}, `The page is live. Next, fill in the "${ENVIRONMENT}" part of web/config.js.`)));
    return;
  }
  try {
    await startAuth(enter);
    if (!getToken()) signInView(root);
  } catch (err) {
    root.replaceChildren(h('section', { className: 'card' }, h('p', { role: 'alert' }, err.message)));
  }
}

window.addEventListener('hashchange', render);
start();
