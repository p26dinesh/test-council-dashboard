// Runs the page and the real server code on this computer, with a fake Google and
// an in-memory sheet. Nothing here is published or pushed. Start with: npm run dev
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeToken, loadServer } from '../tests/fakes/google.mjs';

const WEB = fileURLToPath(new URL('../web/', import.meta.url));
const PORT = Number(process.env.PORT || 8000);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const backend = loadServer({ quiet: false });
const [rem, bidding] = backend.rows('Cells');
for (const [name, role, cell] of [
  ['Hema Head', 'head', rem],
  ['Manu Member', 'member', rem],
  ['Omar Other', 'member', bidding],
]) {
  backend.call('asha@example.com', 'members.upsert', {
    name, role, cell_id: cell.id, status: 'active',
    email: `${name.split(' ')[0].toLowerCase()}@example.com`,
  });
}

// Stands in for Google's sign-in script: a list of people instead of a Google button.
const people = ['asha', 'dev', 'hema', 'manu', 'omar', 'stranger'].map((n) => `${n}@example.com`);
const fakeGoogle = `
const tokens = ${JSON.stringify(Object.fromEntries(people.map((p) => [p, fakeToken(p)])))};
let done;
window.google = { accounts: { id: {
  initialize: (o) => { done = o.callback; },
  prompt() {}, disableAutoSelect() {},
  renderButton(box) {
    box.replaceChildren(...Object.keys(tokens).map((email) => {
      const b = document.createElement('button');
      b.textContent = 'Sign in as ' + email.split('@')[0];
      b.onclick = () => done({ credential: tokens[email] });
      return b;
    }));
  },
} } };`;

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const send = (status, type, body) => {
    res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(body);
  };
  if (path === '/api' && req.method === 'POST') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    return send(200, 'application/json', JSON.stringify(backend.post(raw)));
  }
  if (path === '/dev/gsi.js') return send(200, 'text/javascript', fakeGoogle);
  const file = normalize(join(WEB, path === '/' ? 'index.html' : path));
  if (!file.startsWith(normalize(WEB))) return send(403, 'text/plain', 'No');
  try {
    send(200, TYPES[extname(file)] || 'application/octet-stream', await readFile(file));
  } catch {
    send(404, 'text/plain', 'Not found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Open http://localhost:${PORT}`));
