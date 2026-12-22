// Authorization: what may this person do? Pure logic, no Google services.

const ROLE_RANK = { member: 1, head: 2, admin: 3 };
const MIN_ADMINS = 2;

/** First line of every action: stops anyone below the given role. */
function requireRole_(ctx, role) {
  const rank = ctx.member ? ROLE_RANK[ctx.member.role] || 0 : 0;
  if (rank < ROLE_RANK[role]) fail_('FORBIDDEN', 'Your role does not allow this.');
}

function isActiveAdmin_(member) {
  return member.role === 'admin' && member.status === 'active';
}

/** Refuses a change that takes away an admin and leaves fewer than two. */
function guardLastAdmins_(members, before, after) {
  if (!before || !isActiveAdmin_(before) || isActiveAdmin_(after)) return;
  const left = members.filter(isActiveAdmin_).length - 1;
  if (left < MIN_ADMINS) {
    fail_('FORBIDDEN', 'There must always be at least two active admins. Add another first.');
  }
}
