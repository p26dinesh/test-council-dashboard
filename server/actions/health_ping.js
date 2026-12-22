/** health.ping: anyone. Proves the server is up. */
function healthPing_() {
  return { version: SERVER_VERSION, time: nowIso_() };
}
