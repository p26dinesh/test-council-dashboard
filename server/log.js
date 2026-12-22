// The audit trail. Every write adds one row; nobody edits it by hand.

function log_(ctx, entity, entityId, before, after) {
  appendRow_('Log', {
    ts: nowIso_(),
    actor_id: ctx.member ? ctx.member.id : '',
    action: ctx.action,
    entity: entity,
    entity_id: entityId,
    before: before ? JSON.stringify(before) : '',
    after: after ? JSON.stringify(after) : '',
    request_id: ctx.requestId,
  });
}

/** Records an unexpected error. If even that fails, it goes to the Apps Script log. */
function logError_(ctx, err) {
  const detail = { action: ctx.action, message: String((err && err.message) || err) };
  console.error(JSON.stringify(detail));
  try {
    withLock_(function () {
      log_(
        { member: ctx.member, action: 'error', requestId: '' },
        'server', '', null, detail
      );
    });
  } catch (ignored) {
    // Already written to console.error above.
  }
}
