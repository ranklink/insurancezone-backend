const REPORT_MONTHS = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(
  ' ',
);

/** Business Report uses English month abbreviations and two-digit years in the 2000s. */
export function reportDateISO(value: string): string {
  const match = /^(\d{1,2})-([A-Z]{3})-(\d{2}|\d{4})$/.exec(
    value.toUpperCase(),
  );
  if (!match) return value;
  const [, day = '', month = '', year = ''] = match;
  const monthNumber = REPORT_MONTHS.indexOf(month) + 1;
  return [
    year.length === 2 ? '20' + year : year,
    String(monthNumber).padStart(2, '0'),
    day.padStart(2, '0'),
  ].join('-');
}
