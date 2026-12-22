// In-memory stand-ins for the Apps Script services, so server code runs in Node.
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SERVER_DIR = fileURLToPath(new URL('../../server/', import.meta.url));

class FakeSheet {
  constructor(name) {
    this.name = name;
    this.cells = [];
    this.maxRows = 1000;
  }
  getLastRow() {
    return this.cells.length;
  }
  getLastColumn() {
    return Math.max(0, ...this.cells.map((r) => r.length));
  }
  getMaxRows() {
    return this.maxRows;
  }
  insertRowsAfter(_at, count) {
    this.maxRows += count;
  }
  setFrozenRows() {}
  getRange(row, col, rows, cols) {
    if (row + rows - 1 > this.maxRows) throw new Error('Range is outside the sheet');
    const sheet = this;
    const range = {
      getValues: () =>
        Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => sheet.cells[row - 1 + r]?.[col - 1 + c] ?? '')
        ),
      setValues(values) {
        values.forEach((line, r) => {
          while (sheet.cells.length < row + r) sheet.cells.push([]);
          line.forEach((v, c) => (sheet.cells[row - 1 + r][col - 1 + c] = v));
        });
        return range;
      },
      setNumberFormat: () => range,
      setFontWeight: () => range,
      protect() {
        const p = { setDescription: () => p, getEditors: () => [], removeEditors: () => p };
        return p;
      },
    };
    return range;
  }
}

/** A made-up but correctly shaped token. Only the fakes accept it. */
export function fakeToken(email) {
  return `dev.${Buffer.from(email).toString('base64url')}.sig`;
}

/**
 * Loads every server file into one shared scope, as Apps Script does.
 * @param {{claims?: object, admins?: string, quiet?: boolean}} options
 */
export function loadServer(options = {}) {
  const sheets = new Map();
  const cache = new Map();
  const props = new Map([
    ['CLIENT_ID', 'dev-client'],
    ['SEED_ADMINS', options.admins ?? 'Asha Admin <asha@example.com>, Dev Deputy <dev@example.com>'],
  ]);
  const state = { sheets, cache, props, fetches: 0, lockFree: true, claims: options.claims ?? {} };
  const book = {
    getId: () => 'sheet-1',
    getUrl: () => 'memory://sheet-1',
    getSheetByName: (n) => sheets.get(n) ?? null,
    insertSheet: (n) => sheets.set(n, new FakeSheet(n)).get(n),
    deleteSheet: (s) => sheets.delete(s.name),
  };
  const context = vm.createContext({
    console: options.quiet === false ? console : { log() {}, error() {} },
    SpreadsheetApp: {
      create: () => (sheets.set('Sheet1', new FakeSheet('Sheet1')), book),
      openById: () => book,
      flush() {},
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => props.get(k) ?? null,
        setProperty: (k, v) => props.set(k, v),
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => cache.get(k) ?? null,
        put: (k, v) => cache.set(k, v),
      }),
    },
    LockService: {
      getScriptLock: () => ({ tryLock: () => state.lockFree, releaseLock() {} }),
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (_a, text) => createHash('sha256').update(text).digest(),
      base64EncodeWebSafe: (bytes) => Buffer.from(bytes).toString('base64url'),
      getUuid: () => randomUUID(),
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (text) => ({ text, setMimeType() { return this; } }),
    },
    UrlFetchApp: {
      fetch(url) {
        state.fetches += 1;
        const token = new URL(url).searchParams.get('id_token');
        const [head, body] = token.split('.');
        const good = head === 'dev';
        const claims = {
          aud: 'dev-client',
          iss: 'https://accounts.google.com',
          email: Buffer.from(body, 'base64url').toString(),
          email_verified: 'true',
          exp: String(Math.floor(Date.now() / 1000) + 3600),
          ...state.claims,
        };
        return {
          getResponseCode: () => (good ? 200 : 400),
          getContentText: () => JSON.stringify(good ? claims : { error: 'invalid_token' }),
        };
      },
    },
  });
  for (const file of listJs(SERVER_DIR)) {
    vm.runInContext(readFileSync(file, 'utf8'), context, { filename: file });
  }
  context.setup();

  let n = 0;
  return {
    state,
    run: (code) => vm.runInContext(code, context),
    post: (raw) => JSON.parse(context.doPost({ postData: { contents: raw } }).text),
    get: () => JSON.parse(context.doGet().text),
    /** Calls an action as this person, the way the page does. */
    call(email, action, data, extra = {}) {
      const request = { v: 1, action, data, request_id: `request-${(n += 1)}`, ...extra };
      if (email) request.token = fakeToken(email);
      return this.post(JSON.stringify(request));
    },
    rows(tab) {
      const [header, ...lines] = sheets.get(tab).cells;
      return lines.map((l) => Object.fromEntries(header.map((h, i) => [h, l[i]])));
    },
  };
}

function listJs(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? listJs(join(dir, e.name)) : [join(dir, e.name)]))
    .filter((f) => f.endsWith('.js'))
    .sort();
}
