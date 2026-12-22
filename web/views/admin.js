import { call } from '../api.js';
import { h } from '../ui/dom.js';
import { toast } from '../ui/toast.js';

const ROLES = { member: 'Member', head: 'Cell head', admin: 'Admin' };
const STATUSES = { active: 'Active', left: 'Left the team' };

export async function adminView(root, { isCurrent }) {
  root.replaceChildren(h('h1', {}, 'Members'), h('p', { className: 'muted' }, 'Loading members…'));
  const [{ members }, { cells }] = await Promise.all([call('members.list'), call('cells.list')]);
  if (!isCurrent()) return;
  const cellNames = Object.fromEntries(cells.map((c) => [c.id, c.name]));
  const reload = () => adminView(root, { isCurrent });

  root.replaceChildren(
    h('div', { className: 'row' },
      h('h1', {}, 'Members'),
      h('button', { className: 'primary', onclick: () => openForm(null, cells, reload) }, 'Add member')
    ),
    h('ul', { className: 'members' },
      ...members.map((m) =>
        h('li', { className: 'card row' },
          h('div', { className: 'grow' },
            h('strong', {}, m.name),
            h('div', { className: 'muted' }, m.email),
            h('div', {},
              [ROLES[m.role], cellNames[m.cell_id], m.status === 'left' && STATUSES.left]
                .filter(Boolean).join(' · '))
          ),
          h('button', { 'aria-label': `Edit ${m.name}`, onclick: () => openForm(m, cells, reload) }, 'Edit')
        )
      )
    )
  );
}

/** One form for adding (member is null) and editing. */
function openForm(member, cells, reload) {
  const now = member ?? { name: '', email: '', role: 'member', cell_id: '', status: 'active' };
  const name = h('input', { value: now.name, required: true, maxLength: 80, autocomplete: 'off' });
  const email = h('input', { value: now.email, type: 'email', required: true, autocomplete: 'off' });
  const role = select(ROLES, now.role);
  const cell = select({ '': 'No cell', ...Object.fromEntries(cells.map((c) => [c.id, c.name])) }, now.cell_id);
  const status = select(STATUSES, now.status);
  const confirmName = h('input', { autocomplete: 'off' });
  const confirmRow = field(`Type “${now.name}” to confirm this change`, confirmName);
  const error = h('p', { className: 'notice', role: 'alert', hidden: true });
  const save = h('button', { className: 'primary', type: 'submit' }, 'Save');

  const needsConfirm = () =>
    Boolean(member) && (role.value !== now.role || (status.value === 'left' && now.status !== 'left'));
  const refresh = () => (confirmRow.hidden = !needsConfirm());
  role.onchange = status.onchange = refresh;
  refresh();

  const showError = (message) => {
    error.textContent = message;
    error.hidden = false;
  };

  const form = h('form', {
    async onsubmit(event) {
      event.preventDefault();
      error.hidden = true;
      if (needsConfirm() && confirmName.value.trim() !== now.name) {
        showError('The name you typed does not match.');
        confirmName.focus();
        return;
      }
      save.disabled = true;
      save.textContent = 'Saving…';
      const data = {
        name: name.value, email: email.value, role: role.value,
        cell_id: cell.value, status: status.value,
      };
      if (member) Object.assign(data, { id: member.id, updated_at: member.updated_at });
      try {
        await call('members.upsert', data);
        dialog.close();
        toast('Saved');
        await reload();
      } catch (err) {
        showError(err.field ? `${err.field.replace('_id', '')}: ${err.message}` : err.message);
      } finally {
        save.disabled = false;
        save.textContent = 'Save';
      }
    },
  },
    h('h2', {}, member ? 'Edit member' : 'Add member'),
    field('Name', name),
    field('Google email', email),
    field('Role', role),
    field('Cell', cell),
    member ? field('Status', status) : null,
    confirmRow,
    error,
    h('div', { className: 'row' },
      h('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel'), save)
  );
  const dialog = h('dialog', { onclose: () => dialog.remove() }, form);
  document.body.append(dialog);
  dialog.showModal();
}

function field(label, input) {
  return h('label', { className: 'field' }, h('span', {}, label), input);
}

function select(options, value) {
  const el = h('select', {}, ...Object.entries(options).map(([v, text]) => h('option', { value: v }, text)));
  el.value = value;
  return el;
}
