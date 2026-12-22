import { h } from '../ui/dom.js';

const ROLE_NAMES = { member: 'Member', head: 'Cell head', admin: 'Admin' };

/** @param {number} hour 0 to 23 */
export function greeting(hour) {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function homeView(root, { me }) {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' })
      .format(new Date())
  );
  root.replaceChildren(
    h('h1', {}, `${greeting(hour)}, ${me.name.split(' ')[0]}`),
    h('section', { className: 'card' },
      h('p', {}, 'Role: ', h('strong', {}, ROLE_NAMES[me.role])),
      h('p', {}, 'Cell: ', h('strong', {}, me.cell ? me.cell.name : 'None yet')),
      h('p', { className: 'muted' }, "You're signed in. Your tasks will show here next.")
    )
  );
}
