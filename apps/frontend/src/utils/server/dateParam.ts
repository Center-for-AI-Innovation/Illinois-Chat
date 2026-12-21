/**
 * Validates an optional from_date/to_date request value. Absent or empty is
 * fine (no filter); anything else must be a string that parses as a date, so
 * a malformed value gets a 400 here instead of an all-zero result downstream.
 */
export function isValidDateParam(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
}
