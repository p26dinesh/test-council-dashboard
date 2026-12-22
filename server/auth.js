// Authentication: who is asking? Google signs the token, we check it.

/**
 * Checks a Google ID token and returns the verified email in lower case.
 * A good token is remembered for up to 10 minutes, never past its own expiry.
 */
function verifyToken_(token) {
  if (typeof token !== 'string' || token.length > 4096 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) {
    fail_('UNAUTHENTICATED', 'Please sign in.');
  }
  const key = 'tok:' + sha256_(token);
  const known = cacheGet_(key);
  if (known) return known;

  const res = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token),
    { muteHttpExceptions: true }
  );
  if (res.getResponseCode() !== 200) fail_('UNAUTHENTICATED', 'Please sign in again.');

  const claims = JSON.parse(res.getContentText());
  const now = Math.floor(Date.now() / 1000);
  if (!claimsAreGood_(claims, scriptProperty_('CLIENT_ID'), now)) {
    fail_('UNAUTHENTICATED', 'Please sign in again.');
  }
  const email = claims.email.toLowerCase();
  cachePut_(key, email, Math.min(600, Number(claims.exp) - now));
  return email;
}

/** Pure check of the claims inside a token. */
function claimsAreGood_(claims, clientId, nowSeconds) {
  return (
    Boolean(clientId) &&
    claims.aud === clientId &&
    (claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com') &&
    String(claims.email_verified) === 'true' &&
    Number(claims.exp) > nowSeconds &&
    Boolean(claims.email)
  );
}

function scriptProperty_(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name);
  if (!value) throw new Error('Script Property missing: ' + name);
  return value;
}

function sha256_(text) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text)
  );
}

function cacheGet_(key) {
  return CacheService.getScriptCache().get(key);
}

function cachePut_(key, value, seconds) {
  CacheService.getScriptCache().put(key, value, Math.max(1, seconds));
}
