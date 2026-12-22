// The only file that reads and writes data tabs.

const SCHEMA_VERSION = '1';

/** Tab name to exact header row, as in the design document's data model. */
const SCHEMA = {
  Members: ['id', 'email', 'name', 'role', 'cell_id', 'status', 'created_at', 'updated_at'],
  Cells: ['id', 'name', 'head_id', 'colour', 'archived'],
  Tasks: [
    'id', 'title', 'detail', 'cell_id', 'assignee_id', 'created_by', 'due_date', 'size_min',
    'status', 'priority', 'outcome_note', 'created_at', 'updated_at', 'done_at', 'archived',
  ],
  Kudos: ['id', 'from_id', 'to_id', 'task_id', 'message', 'created_at'],
  Log: ['ts', 'actor_id', 'action', 'entity', 'entity_id', 'before', 'after', 'request_id'],
  Config: ['key', 'value'],
  _schema: ['tab', 'version', 'columns'],
};

function openBook_() {
  return SpreadsheetApp.openById(scriptProperty_('SHEET_ID'));
}

/** Opens a tab and refuses it if the header row is not exactly the schema. */
function openTab_(tab) {
  const sheet = openBook_().getSheetByName(tab);
  if (!sheet) throw new Error('Tab missing: ' + tab);
  const width = Math.max(1, sheet.getLastColumn());
  const header = sheet.getRange(1, 1, 1, width).getValues()[0].join(',');
  if (header !== SCHEMA[tab].join(',')) throw new Error('Header mismatch in tab: ' + tab);
  return sheet;
}

/** Checks every tab against _schema and this code. A pass is remembered for 10 minutes. */
function ensureSchema_() {
  const key = 'schema-ok:' + SCHEMA_VERSION;
  if (cacheGet_(key)) return;
  const recorded = {};
  readRows_('_schema').forEach(function (row) {
    recorded[row.tab] = row.version + '|' + row.columns;
  });
  Object.keys(SCHEMA).forEach(function (tab) {
    openTab_(tab);
    if (recorded[tab] !== SCHEMA_VERSION + '|' + SCHEMA[tab].join(',')) {
      throw new Error('_schema does not match the code for tab: ' + tab);
    }
  });
  cachePut_(key, '1', 600);
}

/** All rows of a tab as objects keyed by column name. */
function readRows_(tab) {
  const sheet = openTab_(tab);
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  const columns = SCHEMA[tab];
  return sheet
    .getRange(2, 1, count, columns.length)
    .getValues()
    .map(function (values) {
      const row = {};
      columns.forEach(function (column, i) {
        row[column] = String(values[i]);
      });
      return row;
    });
}

function appendRow_(tab, row) {
  const sheet = openTab_(tab);
  const at = sheet.getLastRow() + 1;
  if (at > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
  putRow_(sheet, tab, at, row);
}

/** Replaces the row with this ID. Rows are found by ID, never by position. */
function updateRow_(tab, row) {
  const sheet = openTab_(tab);
  const index = readRows_(tab).findIndex(function (r) {
    return r.id === row.id;
  });
  if (index < 0) fail_('NOT_FOUND', 'That row no longer exists.');
  putRow_(sheet, tab, index + 2, row);
}

function putRow_(sheet, tab, at, row) {
  const values = SCHEMA[tab].map(function (column) {
    return row[column] === undefined ? '' : String(row[column]);
  });
  // Plain text, so Sheets never turns a date or ID into something else.
  sheet.getRange(at, 1, 1, values.length).setNumberFormat('@').setValues([values]);
}

function withLock_(work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) fail_('RATE_LIMITED', 'The server is busy. Try again in a moment.');
  try {
    const result = work();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function configValue_(key) {
  const row = readRows_('Config').find(function (r) {
    return r.key === key;
  });
  return row ? row.value : '';
}

/** The allowlist check. Unknown and departed people get the same answer. */
function findActiveMember_(email) {
  const member = readRows_('Members').find(function (m) {
    return m.email.toLowerCase() === email && m.status === 'active';
  });
  if (!member) fail_('NOT_ALLOWED', 'This account is not on the council list.');
  return member;
}

function newId_(prefix) {
  return prefix + '_' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

/** Now, as ISO 8601 UTC to the second: 2026-12-22T18:10:00Z */
function nowIso_() {
  return new Date().toISOString().replace(/\.\d+Z$/, 'Z');
}
