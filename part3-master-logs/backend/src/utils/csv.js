const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = typeof value === 'object' ? JSON.stringify(value) : String(value);
  // Prevent CSV formula injection when opened in Excel/Google Sheets
  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildActivitiesCsv(activities) {
  const headers = [
    'Activity ID',
    'Store Name',
    'Shop Domain',
    'Category',
    'Action',
    'Resource Type',
    'Resource ID',
    'Resource Name',
    'Description',
    'Actor Name',
    'Actor Type',
    'Attribution Complete',
    'Source',
    'Changed Fields',
    'Diff Status',
    'Outside Deployment Window (IST)',
    'Event Timestamp (IST)',
    'Event Timestamp (UTC)',
    'Received At (UTC)',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const a of activities) {
    rows.push(
      [
        a.id,
        a.storeName,
        a.shopDomain,
        a.category,
        a.action,
        a.resourceType,
        a.resourceId,
        a.resourceName,
        a.description,
        a.actorName,
        a.actorType,
        a.attributionComplete,
        a.source,
        (a.changedFields || []).join('; '),
        a.diffStatus,
        a.outsideDeploymentWindow,
        a.eventTimestampIst,
        a.eventTimestampUtc,
        a.receivedAtUtc,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return rows.join('\r\n');
}
