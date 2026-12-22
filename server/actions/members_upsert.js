/** members.upsert: admins add a member (no id) or change one (id and updated_at). */
function membersUpsert_(ctx) {
  requireRole_(ctx, 'admin');
  const input = ctx.data;
  const members = readRows_('Members');
  const before = input.id
    ? members.find(function (m) {
        return m.id === input.id;
      })
    : null;

  if (input.id && !before) fail_('NOT_FOUND', 'That member no longer exists.');
  if (before && before.updated_at !== input.updated_at) {
    fail_('CONFLICT', 'Someone else changed this member first. Reload and try again.');
  }
  const taken = members.some(function (m) {
    return m.email.toLowerCase() === input.email && m.id !== input.id;
  });
  if (taken) fail_('INVALID', 'This email is already on the list.', 'email');

  const cellExists = readRows_('Cells').some(function (c) {
    return c.id === input.cell_id;
  });
  if (input.cell_id && !cellExists) fail_('INVALID', 'That cell does not exist.', 'cell_id');
  if (input.role === 'head' && !input.cell_id) {
    fail_('INVALID', 'A cell head needs a cell.', 'cell_id');
  }

  const now = nowIso_();
  const after = {
    id: before ? before.id : newId_('m'),
    email: input.email,
    name: input.name,
    role: input.role,
    cell_id: input.cell_id,
    status: input.status,
    created_at: before ? before.created_at : now,
    updated_at: now,
  };
  guardLastAdmins_(members, before, after);

  if (before) updateRow_('Members', after);
  else appendRow_('Members', after);
  log_(ctx, 'member', after.id, before, after);
  return { member: after };
}
