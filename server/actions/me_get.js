/** me.get: the signed-in person's own name, role and cell. */
function meGet_(ctx) {
  requireRole_(ctx, 'member');
  const me = ctx.member;
  const cell = readRows_('Cells').find(function (c) {
    return c.id === me.cell_id;
  });
  return {
    id: me.id,
    name: me.name,
    role: me.role,
    cell: cell ? { id: cell.id, name: cell.name, colour: cell.colour } : null,
  };
}
