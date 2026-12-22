/**
 * Makes an element. Text is always set as text, never as HTML, so nothing typed
 * by a member can run as code.
 * @param {string} tag
 * @param {object} props properties, `on*` handlers, and attributes with a dash
 * @param {...(Node|string|null|false)} children
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.includes('-') || name === 'role') el.setAttribute(name, value);
    else el[name] = value;
  }
  el.append(...children.filter((c) => c !== null && c !== false));
  return el;
}
