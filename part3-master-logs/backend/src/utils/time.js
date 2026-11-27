const IST_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

const IST_CLOCK_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function formatUtcToIst(utcInput) {
  if (!utcInput) return null;
  const date = utcInput instanceof Date ? utcInput : new Date(utcInput);
  if (Number.isNaN(date.getTime())) return null;
  return `${IST_FORMATTER.format(date)} IST`;
}

function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

/**
 * Flags activities occurring outside the configured IST deployment window.
 */
export function isOutsideApprovedWindowIst(utcInput, startIst = '09:00', endIst = '21:00') {
  const date = utcInput instanceof Date ? utcInput : new Date(utcInput);
  if (Number.isNaN(date.getTime())) return false;
  const parts = IST_CLOCK_FORMATTER.format(date); // HH:MM
  const mins = toMinutes(parts);
  const startMins = toMinutes(startIst);
  const endMins = toMinutes(endIst);

  if (startMins <= endMins) {
    return mins < startMins || mins > endMins;
  }
  // Overnight window case
  return mins < startMins && mins > endMins;
}
