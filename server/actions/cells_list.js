/** cells.list: every member may see the cells that are in use. */
function cellsList_(ctx) {
  requireRole_(ctx, 'member');
  return {
    cells: readRows_('Cells')
      .filter(function (c) {
        return c.archived.toUpperCase() !== 'TRUE';
      })
      .map(function (c) {
        return { id: c.id, name: c.name, head_id: c.head_id, colour: c.colour };
      }),
  };
}
