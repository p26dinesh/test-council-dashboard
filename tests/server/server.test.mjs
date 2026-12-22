import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeToken, loadServer } from '../fakes/google.mjs';

const ADMIN = 'asha@example.com';
const DEPUTY = 'dev@example.com';

function withTeam() {
  const s = loadServer();
  const [rem, bidding] = s.rows('Cells');
  const add = (name, role, cell) =>
    s.call(ADMIN, 'members.upsert', {
      name, email: `${name.toLowerCase()}@example.com`, role, cell_id: cell.id, status: 'active',
    }).data.member;
  const people = {
    head: add('Hema', 'head', rem),
    member: add('Manu', 'member', rem),
    other: add('Omar', 'member', bidding),
  };
  return { s, rem, bidding, ...people };
}
const code = (res) => res.error?.code;
const edit = ({ created_at, ...m }, change) => ({ ...m, ...change });

test('setup builds seven tabs and is safe to run twice', () => {
  const s = loadServer();
  assert.equal(s.state.sheets.size, 7);
  const before = JSON.stringify([...s.state.sheets.values()].map((t) => t.cells));
  s.run('setup()');
  assert.equal(JSON.stringify([...s.state.sheets.values()].map((t) => t.cells)), before);
});

test('health.ping needs no sign-in, by POST or by opening the URL', () => {
  const s = loadServer();
  assert.equal(s.call(null, 'health.ping').data.version, '0.1.0');
  assert.equal(s.get().ok, true);
});

test('no token or a forged token is refused', () => {
  const s = loadServer();
  assert.equal(code(s.call(null, 'me.get')), 'UNAUTHENTICATED');
  assert.equal(code(s.call(null, 'me.get', {}, { token: 'a.b.c' })), 'UNAUTHENTICATED');
});

for (const [why, claims] of Object.entries({
  'another app': { aud: 'someone-else' },
  'another issuer': { iss: 'https://evil.example' },
  'an unverified email': { email_verified: 'false' },
  'an expired token': { exp: '1' },
})) {
  test(`a token from ${why} is refused`, () => {
    assert.equal(code(loadServer({ claims }).call(ADMIN, 'me.get')), 'UNAUTHENTICATED');
  });
}

test('a verified token is checked with Google once, then cached', () => {
  const s = loadServer();
  s.call(ADMIN, 'me.get');
  s.call(ADMIN, 'me.get');
  assert.equal(s.state.fetches, 1);
});

test('someone not on the list gets NOT_ALLOWED and no data', () => {
  const res = loadServer().call('stranger@example.com', 'me.get');
  assert.equal(code(res), 'NOT_ALLOWED');
  assert.equal(res.data, undefined);
});

test('me.get returns name, role and cell', () => {
  const { s, rem } = withTeam();
  const me = s.call('hema@example.com', 'me.get').data;
  assert.equal(me.name, 'Hema');
  assert.equal(me.role, 'head');
  assert.equal(me.cell.id, rem.id);
});

test('members.list: member refused, head sees own cell, admin sees all', () => {
  const { s } = withTeam();
  assert.equal(code(s.call('manu@example.com', 'members.list')), 'FORBIDDEN');
  const seen = s.call('hema@example.com', 'members.list').data.members.map((m) => m.name);
  assert.deepEqual(seen.sort(), ['Hema', 'Manu']);
  assert.equal(s.call(ADMIN, 'members.list').data.members.length, 5);
});

test('only admins can change roles, even their own', () => {
  const { s, head, member } = withTeam();
  for (const m of [head, member]) {
    assert.equal(code(s.call(m.email, 'members.upsert', edit(m, { role: 'admin' }))), 'FORBIDDEN');
  }
});

test('a role change is saved and logged with before and after', () => {
  const { s, member } = withTeam();
  assert.equal(s.call(ADMIN, 'members.upsert', edit(member, { role: 'head' })).ok, true);
  assert.equal(s.call(member.email, 'me.get').data.role, 'head');
  const last = s.rows('Log').at(-1);
  assert.equal(JSON.parse(last.before).role, 'member');
  assert.equal(JSON.parse(last.after).role, 'head');
});

test('someone marked as left loses access at once', () => {
  const { s, member } = withTeam();
  assert.equal(s.call(member.email, 'me.get').ok, true);
  s.call(ADMIN, 'members.upsert', edit(member, { status: 'left' }));
  assert.equal(code(s.call(member.email, 'me.get')), 'NOT_ALLOWED');
});

test('the last two admins cannot be demoted or removed', () => {
  const { s, member } = withTeam();
  const deputy = s.rows('Members').find((m) => m.email === DEPUTY);
  assert.equal(code(s.call(ADMIN, 'members.upsert', edit(deputy, { role: 'member' }))), 'FORBIDDEN');
  assert.equal(code(s.call(ADMIN, 'members.upsert', edit(deputy, { status: 'left' }))), 'FORBIDDEN');
  s.call(ADMIN, 'members.upsert', edit(member, { role: 'admin' }));
  assert.equal(s.call(ADMIN, 'members.upsert', edit(deputy, { role: 'member' })).ok, true);
});

test('bad input is refused with the field named', () => {
  const { s, member } = withTeam();
  const tryWith = (change) => s.call(ADMIN, 'members.upsert', edit(member, change)).error;
  assert.equal(tryWith({ role: 'owner' }).field, 'role');
  assert.equal(tryWith({ email: 'nope' }).field, 'email');
  assert.equal(tryWith({ email: ADMIN }).field, 'email');
  assert.equal(tryWith({ name: '=IMPORTXML("x")' }).field, 'name');
  assert.equal(tryWith({ cell_id: 'c_nope' }).field, 'cell_id');
  assert.equal(tryWith({ role: 'head', cell_id: '' }).field, 'cell_id');
  assert.equal(tryWith({ salary: '1' }).field, 'salary');
});

test('an edit based on an old copy is a CONFLICT', () => {
  const { s, member } = withTeam();
  const stale = edit(member, { name: 'New', updated_at: '2020-01-01T00:00:00Z' });
  assert.equal(code(s.call(ADMIN, 'members.upsert', stale)), 'CONFLICT');
});

test('a double tap writes once', () => {
  const s = loadServer();
  const data = { name: 'Tara', email: 'tara@example.com', role: 'member', status: 'active' };
  const again = { request_id: 'same-request' };
  const first = s.call(ADMIN, 'members.upsert', data, again);
  assert.deepEqual(s.call(ADMIN, 'members.upsert', data, again), first);
  assert.equal(s.rows('Members').filter((m) => m.name === 'Tara').length, 1);
});

test('the kill switch stops writes but not reads', () => {
  const { s, member } = withTeam();
  s.state.sheets.get('Config').cells.find((r) => r[0] === 'read_only')[1] = 'TRUE';
  assert.equal(code(s.call(ADMIN, 'members.upsert', edit(member, { name: 'X' }))), 'READ_ONLY');
  assert.equal(s.call(ADMIN, 'me.get').ok, true);
});

test('a changed header stops the server without leaking why', () => {
  const s = loadServer();
  s.state.sheets.get('Members').cells[0][1] = 'mail';
  const res = s.call(ADMIN, 'me.get');
  assert.equal(code(res), 'SERVER');
  assert.doesNotMatch(JSON.stringify(res), /Header|Members/);
  assert.equal(s.rows('Log').at(-1).action, 'error');
});

test('junk requests are refused', () => {
  const s = loadServer();
  for (const raw of ['', 'hello', 'null', '{"v":2,"action":"me.get"}']) {
    assert.equal(code(s.post(raw)), 'INVALID');
  }
  assert.equal(code(s.call(ADMIN, 'constructor')), 'INVALID');
  assert.equal(fakeToken('a@b.c').split('.').length, 3);
});
