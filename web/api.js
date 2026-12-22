// The only file that talks to the server.
import { getToken, renewToken } from './auth.js';
import { CONFIG } from './config.js';

export class ApiError extends Error {
  constructor({ code, message, field }) {
    super(message);
    this.code = code;
    this.field = field;
  }
}

/**
 * Calls one server action.
 * @param {string} action dotted name, such as 'me.get'
 * @param {object} data action-specific input
 * @returns {Promise<object>} the action's data
 */
export async function call(action, data = {}) {
  const requestId = crypto.randomUUID(); // The same ID on a retry, so nothing is written twice.
  try {
    return await send(action, data, requestId);
  } catch (err) {
    if (err.code !== 'UNAUTHENTICATED' || !getToken()) throw err;
    if (!(await renewToken())) throw err;
    return send(action, data, requestId);
  }
}

async function send(action, data, requestId) {
  let body;
  try {
    // text/plain avoids the cross-site preflight, which Apps Script can't answer.
    const res = await fetch(CONFIG.serverUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ v: 1, action, token: getToken(), data, request_id: requestId }),
    });
    body = await res.json();
  } catch {
    throw new ApiError({ code: 'SERVER', message: "Couldn't reach the server. Try again." });
  }
  if (!body.ok) throw new ApiError(body.error);
  return body.data;
}
