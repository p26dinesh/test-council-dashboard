import { showSignInButton } from '../auth.js';
import { h } from '../ui/dom.js';

export function signInView(root, { message } = {}) {
  const box = h('div', { className: 'signin-box' });
  root.replaceChildren(
    h('section', { className: 'card narrow' },
      h('h1', {}, 'Acads Council'),
      h('p', {}, 'Your council tasks in one place.'),
      message ? h('p', { className: 'notice', role: 'alert' }, message) : null,
      box,
      h('p', { className: 'muted' },
        'We keep only your name, email, role, cell and tasks. Only the council team can sign in.')
    )
  );
  showSignInButton(box);
}
