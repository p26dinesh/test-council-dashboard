// Run by hand from the Apps Script editor. The page can never reach these.

/**
 * Creates the Google Sheet with all seven tabs, the four cells and the first admins.
 * Safe to run again: it only adds what is missing.
 * Needs these Script Properties first:
 *   CLIENT_ID    the OAuth client ID
 *   SEED_ADMINS  Name <email>, Name <email>
 */
function setup() {
  scriptProperty_('CLIENT_ID');
  const admins = parsePeople_(scriptProperty_('SEED_ADMINS'));
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SHEET_ID')) {
    props.setProperty('SHEET_ID', SpreadsheetApp.create('Council dashboard data').getId());
  }
  const book = openBook_();
  Object.keys(SCHEMA).forEach(function (tab) {
    if (!book.getSheetByName(tab)) createTab_(book, tab);
  });
  const blank = book.getSheetByName('Sheet1');
  if (blank) book.deleteSheet(blank);

  withLock_(function () {
    seedSchema_();
    seedConfig_();
    seedCells_();
    seedAdmins_(admins);
  });
  checkSetup();
  console.log('Sheet: ' + book.getUrl());
}

/** Reports whether everything is in place. Changes nothing. */
function checkSetup() {
  Object.keys(SCHEMA).forEach(openTab_);
  const admins = readRows_('Members').filter(isActiveAdmin_).length;
  console.log('All tabs match the schema. Active admins: ' + admins);
  if (admins < MIN_ADMINS) console.log('Add a second admin before going live.');
}

/** Reads "Name <email>, Name <email>". */
function parsePeople_(text) {
  return text.split(',').map(function (part) {
    const match = part.trim().match(/^(.+?)\s*<([^<>]+)>$/);
    if (!match) throw new Error('SEED_ADMINS must look like: Name <email>, Name <email>');
    return {
      name: checkField_('name', match[1], MEMBER_FIELDS.name),
      email: checkField_('email', match[2], MEMBER_FIELDS.email),
    };
  });
}

function createTab_(book, tab) {
  const columns = SCHEMA[tab];
  const sheet = book.insertSheet(tab);
  sheet.getRange(1, 1, sheet.getMaxRows(), columns.length).setNumberFormat('@');
  const header = sheet.getRange(1, 1, 1, columns.length);
  header.setValues([columns]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  const lock = header.protect().setDescription('Header is the schema. Do not edit.');
  lock.removeEditors(lock.getEditors());
}

function seedSchema_() {
  const have = readRows_('_schema').map(function (r) {
    return r.tab;
  });
  Object.keys(SCHEMA).forEach(function (tab) {
    if (have.indexOf(tab) >= 0) return;
    appendRow_('_schema', { tab: tab, version: SCHEMA_VERSION, columns: SCHEMA[tab].join(',') });
  });
}

function seedConfig_() {
  const defaults = { read_only: 'FALSE', min_app_version: '0.1.0', term: '', week_starts: 'monday' };
  const have = readRows_('Config').map(function (r) {
    return r.key;
  });
  Object.keys(defaults).forEach(function (key) {
    if (have.indexOf(key) < 0) appendRow_('Config', { key: key, value: defaults[key] });
  });
}

function seedCells_() {
  if (readRows_('Cells').length) return;
  [
    ['REM', '#2563eb'],
    ['Bidding', '#7c3aed'],
    ['Archives', '#0f766e'],
    ['Initiatives', '#be185d'],
  ].forEach(function (cell) {
    appendRow_('Cells', { id: newId_('c'), name: cell[0], colour: cell[1], archived: 'FALSE' });
  });
}

/** Adds the first admins only while the list is empty, so it can't undo later changes. */
function seedAdmins_(people) {
  if (readRows_('Members').length) return;
  const ctx = { member: null, action: 'setup', requestId: '' };
  people.forEach(function (person) {
    const now = nowIso_();
    const row = {
      id: newId_('m'), email: person.email, name: person.name, role: 'admin',
      cell_id: '', status: 'active', created_at: now, updated_at: now,
    };
    appendRow_('Members', row);
    log_(ctx, 'member', row.id, null, row);
  });
}
