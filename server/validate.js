// Input checks. Pure logic, no Google services.

const MEMBER_FIELDS = {
  id: { type: 'text', max: 40 },
  email: { type: 'email', required: true },
  name: { type: 'text', max: 80, required: true },
  role: { type: 'choice', values: ['member', 'head', 'admin'], required: true },
  cell_id: { type: 'text', max: 40 },
  status: { type: 'choice', values: ['active', 'left'], required: true },
  updated_at: { type: 'text', max: 40 },
};

/**
 * Returns a clean copy of the input, or stops with INVALID and the field's name.
 * Fields that are not on the list are refused.
 */
function validate_(data, fields) {
  const input = data === undefined || data === null ? {} : data;
  if (typeof input !== 'object' || Array.isArray(input)) {
    fail_('INVALID', 'data must be an object.', 'data');
  }
  Object.keys(input).forEach(function (name) {
    if (!Object.prototype.hasOwnProperty.call(fields, name)) {
      fail_('INVALID', 'Unknown field.', name);
    }
  });
  const clean = {};
  Object.keys(fields).forEach(function (name) {
    clean[name] = checkField_(name, input[name], fields[name]);
  });
  return clean;
}

function checkField_(name, value, rule) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') fail_('INVALID', 'This must be text.', name);
  value = value.trim();
  if (!value) {
    if (rule.required) fail_('INVALID', 'This is required.', name);
    return '';
  }
  if (rule.type === 'choice') {
    if (rule.values.indexOf(value) < 0) fail_('INVALID', 'This is not an allowed value.', name);
    return value;
  }
  if (value.length > (rule.max || 200)) fail_('INVALID', 'This is too long.', name);
  // A cell starting with one of these could be run by Sheets as a formula.
  if (/^[=+\-@']/.test(value)) fail_('INVALID', "This can't start with that symbol.", name);
  if (rule.type === 'email') {
    value = value.toLowerCase();
    if (!/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(value)) {
      fail_('INVALID', 'This is not an email address.', name);
    }
  }
  return value;
}
