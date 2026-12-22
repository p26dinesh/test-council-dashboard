/** members.list: admins see everyone, heads see only their own cell. */
function membersList_(ctx) {
  requireRole_(ctx, 'head');
  const me = ctx.member;
  return {
    members: readRows_('Members').filter(function (m) {
      return me.role === 'admin' || (me.cell_id !== '' && m.cell_id === me.cell_id);
    }),
  };
}
