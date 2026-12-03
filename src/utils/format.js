/**
 * App-wide display formats — change them here only.
 *   Date: dd/mm/yyyy        e.g. 05/12/2026
 *   Time: h:mm AM/PM        e.g. 8:00 PM (never seconds)
 */
const pad = (n) => String(n).padStart(2, '0');

const toDate = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** dd/mm/yyyy */
export const formatDateOnly = (value) => {
  const d = toDate(value);
  if (!d) return '—';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/** h:mm AM/PM */
export const formatTime = (value) => {
  const d = toDate(value);
  if (!d) return '—';
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
};

/** dd/mm/yyyy, h:mm AM/PM */
export const formatDateTime = (value) => {
  const d = toDate(value);
  if (!d) return '—';
  return `${formatDateOnly(d)}, ${formatTime(d)}`;
};

/** Weekday + date, e.g. "Saturday, 05/12/2026" (calendar day headings). */
export const formatDayWithWeekday = (value) => {
  const d = toDate(value);
  if (!d) return '—';
  const weekday = d.toLocaleDateString('en-IN', { weekday: 'long' });
  return `${weekday}, ${formatDateOnly(d)}`;
};

/**
 * Format a date for display (dd/mm/yyyy). Passing `{ hour, minute }` options
 * (legacy call style) adds the time: dd/mm/yyyy, h:mm AM/PM.
 */
export const formatDate = (value, options = {}) => {
  if (options && (options.hour || options.minute)) return formatDateTime(value);
  return formatDateOnly(value);
};

/**
 * Capitalize first letter of each word.
 */
export const titleCase = (str = '') =>
  str
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());

export const formatCurrency = (value) => {
  const n = Number(value);
  if (Number.isNaN(n)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);
};
