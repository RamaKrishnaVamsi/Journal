/**
 * Format a Date or date string into YYYY-MM-DD in the given IANA timezone (default Asia/Kolkata).
 */
const toDateKey = (dateInput = new Date(), timeZone = 'Asia/Kolkata') => {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleDateString('en-CA', { timeZone });
  }
  // en-CA formats as YYYY-MM-DD
  return date.toLocaleDateString('en-CA', { timeZone });
};

const getTodayDateKey = (timeZone = 'Asia/Kolkata') => toDateKey(new Date(), timeZone);

module.exports = { toDateKey, getTodayDateKey };
