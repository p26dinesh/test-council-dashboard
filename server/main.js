// Entry point: parse the request, verify who is asking, route, respond.
// Apps Script puts every file in one shared scope, so there are no imports.
// Functions ending in _ are private and stay out of the editor's Run menu.

const SERVER_VERSION = '0.1.0';
const API_VERSION = 1;

/** The full list of actions. Anything not here is refused. */
function routes_() {
  return {
    'health.ping': { run: healthPing_, isPublic: true, fields: {} },
    'me.get': { run: meGet_, fields: {} },
    'cells.list': { run: cellsList_, fields: {} },
    'members.list': { run: membersList_, fields: {} },
    'members.upsert': { run: membersUpsert_, isWrite: true, fields: MEMBER_FIELDS },
  };
}

/** The page sends every request here, as a POST with a text/plain body. */
function doPost(e) {
  return json_(handle_(e && e.postData ? e.postData.contents : ''));
}

/** Opening the server URL in a browser shows the health check. */
function doGet() {
  return json_(handle_(JSON.stringify({ v: API_VERSION, action: 'health.ping' })));
}

/**
 * Handles one request and always returns an envelope, never throws.
 * @param {string} raw request body
 * @returns {{ok: boolean, data?: object, error?: object, server_version: string}}
 */
function handle_(raw) {
  let ctx = { action: '', member: null, data: {}, requestId: '' };
  try {
    const req = parseRequest_(raw);
    const routes = routes_();
    if (!Object.prototype.hasOwnProperty.call(routes, req.action)) {
      fail_('INVALID', 'Unknown action.', 'action');
    }
    const route = routes[req.action];
    ctx.action = req.action;
    ctx.requestId = String(req.request_id || '');
    if (!route.isPublic) {
      const email = verifyToken_(req.token);
      ensureSchema_();
      ctx.member = findActiveMember_(email);
    }
    ctx.data = validate_(req.data, route.fields);
    const data = route.isWrite ? runWrite_(ctx, route) : route.run(ctx);
    return { ok: true, data: data, server_version: SERVER_VERSION };
  } catch (err) {
    return errorResponse_(err, ctx);
  }
}

function parseRequest_(raw) {
  if (!raw || raw.length > 20000) fail_('INVALID', 'Empty or oversized request.');
  let req = null;
  try {
    req = JSON.parse(raw);
  } catch (err) {
    fail_('INVALID', 'The request is not valid JSON.');
  }
  if (!req || typeof req !== 'object') fail_('INVALID', 'The request is not an object.');
  if (req.v !== API_VERSION) fail_('INVALID', 'Unsupported API version. Please refresh.', 'v');
  return req;
}

/** Writes: one at a time, never twice for one request_id, and never when read-only. */
function runWrite_(ctx, route) {
  if (!/^[\w-]{8,64}$/.test(ctx.requestId)) {
    fail_('INVALID', 'A request_id is needed.', 'request_id');
  }
  return withLock_(function () {
    const key = 'req:' + ctx.member.id + ':' + ctx.requestId;
    const earlier = cacheGet_(key);
    if (earlier) return JSON.parse(earlier);
    if (configValue_('read_only').toUpperCase() === 'TRUE') {
      fail_('READ_ONLY', 'The dashboard is read-only right now.');
    }
    const data = route.run(ctx);
    cachePut_(key, JSON.stringify(data), 600);
    return data;
  });
}

/** Stops the action with an error code from the API contract. */
function fail_(code, message, field) {
  const err = new Error(message);
  err.apiCode = code;
  if (field) err.field = field;
  throw err;
}

function errorResponse_(err, ctx) {
  if (err && err.apiCode) {
    const error = { code: err.apiCode, message: err.message };
    if (err.field) error.field = err.field;
    return { ok: false, error: error, server_version: SERVER_VERSION };
  }
  // Unexpected: record the detail for admins, tell the caller nothing about it.
  logError_(ctx, err);
  return {
    ok: false,
    error: { code: 'SERVER', message: 'Something went wrong on the server. Try again.' },
    server_version: SERVER_VERSION,
  };
}

function json_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(
    ContentService.MimeType.JSON
  );
}
