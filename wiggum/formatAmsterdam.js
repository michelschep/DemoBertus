'use strict';
function formatAmsterdam(input) {
  const date = input instanceof Date ? input : new Date(input);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const parts = formatter.formatToParts(date).reduce((acc, { type, value }) => {
    acc[type] = value; return acc;
  }, {});
  const { year, month, day, minute } = parts;
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return `${year}-${month}-${day} ${hour}:${minute} (Amsterdam)`;
}
module.exports = { formatAmsterdam };
