export const FORUM_TIME_ZONE = 'America/Los_Angeles';
const MS_PER_DAY = 1000 * 60 * 60 * 24;

function parseTimestamp(timestamp) {
  if (timestamp == null || timestamp === '' || timestamp === false) {
    return null;
  }
  if (timestamp instanceof Date) {
    return Number.isNaN(timestamp.getTime()) ? null : timestamp;
  }
  if (typeof timestamp === 'number') {
    if (!Number.isFinite(timestamp) || timestamp <= 0) {
      return null;
    }
    return new Date(timestamp);
  }
  if (typeof timestamp === 'string') {
    const trimmed = timestamp.trim();
    if (!trimmed) return null;
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      if (!Number.isFinite(num) || num <= 0) return null;
      return new Date(num);
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function formatTimeInZone(date) {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: FORUM_TIME_ZONE,
  });
}

function isSameYearInZone(dateA, dateB) {
  const partsA = getDateTimePartsInTimeZone(dateA.getTime(), FORUM_TIME_ZONE);
  const partsB = getDateTimePartsInTimeZone(dateB.getTime(), FORUM_TIME_ZONE);
  return Boolean(partsA && partsB && partsA.year === partsB.year);
}

/**
 * Convert a timestamp to an ISO-8601 string for <time dateTime="...">.
 */
export function toIsoDateTime(timestamp) {
  const date = parseTimestamp(timestamp);
  return date ? date.toISOString() : undefined;
}

/**
 * Format a timestamp to full date/time text in forum timezone.
 * e.g. "December 25, 2026 at 3:56 PM"
 */
export function formatDateTime(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) {
    return 'Unknown';
  }
  const dateStr = date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: FORUM_TIME_ZONE,
  });
  return `${dateStr} at ${formatTimeInZone(date)}`;
}

/**
 * Compact date/time for tablet/medium viewports.
 * e.g. "Dec 25, 2026, 3:56 PM"
 */
export function formatDateTimeCompact(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) {
    return 'Unknown';
  }
  const dateStr = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: FORUM_TIME_ZONE,
  });
  return `${dateStr}, ${formatTimeInZone(date)}`;
}

/**
 * Short date/time for mobile/narrow viewports.
 * e.g. "Dec 25, 3:56 PM" or "Dec 25, 2025, 3:56 PM" when year differs.
 */
export function formatDateTimeShort(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) {
    return 'Unknown';
  }
  const sameYear = isSameYearInZone(date, new Date());
  const dateStr = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
    timeZone: FORUM_TIME_ZONE,
  });
  return `${dateStr}, ${formatTimeInZone(date)}`;
}

/**
 * Format a timestamp to a full date-only string (no time).
 * e.g. "December 25, 2026"
 */
export function formatDate(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) {
    return 'Unknown';
  }
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: FORUM_TIME_ZONE,
  });
}

/**
 * Format a timestamp to a compact date-only string (no time).
 * e.g. "Dec 25, 2026"
 */
export function formatDateCompact(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) {
    return 'Unknown';
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: FORUM_TIME_ZONE,
  });
}

/**
 * Format a timestamp to a short date-only string (omits year when current year).
 * e.g. "Dec 25" or "Dec 25, 2025"
 */
export function formatDateShort(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) {
    return 'Unknown';
  }
  const sameYear = isSameYearInZone(date, new Date());
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
    timeZone: FORUM_TIME_ZONE,
  });
}

/**
 * Format a timestamp to full month/day (omits year when current year).
 * e.g. "December 25" or "December 25, 2027"
 */
export function formatEventDateFull(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) {
    return 'Unknown';
  }
  const sameYear = isSameYearInZone(date, new Date());
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
    timeZone: FORUM_TIME_ZONE,
  });
}

/**
 * Format a timestamp to a relative time string (e.g., "2 hours ago")
 */
export function formatTimeAgo(timestamp) {
  // Ensure timestamp is a valid number
  const ts = Number(timestamp);
  if (!ts || isNaN(ts) || ts <= 0) {
    return 'just now';
  }
  
  const now = Date.now();
  const diff = now - ts;
  
  // Handle future timestamps or invalid diffs
  if (diff < 0) {
    return 'just now';
  }
  
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  if (hours > 0) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  if (minutes > 0) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  return 'just now';
}

/**
 * Check if an event timestamp is in the future
 */
export function isEventUpcoming(timestamp) {
  return timestamp > Date.now();
}

/**
 * Format event date with better formatting (full month fallback)
 */
export function formatEventDate(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) {
    return 'Unknown';
  }
  const nowTs = Date.now();
  const eventDay = getDayIndexInTimeZone(date.getTime(), FORUM_TIME_ZONE);
  const todayDay = getDayIndexInTimeZone(nowTs, FORUM_TIME_ZONE);
  const diffDays = eventDay === null || todayDay === null ? null : eventDay - todayDay;

  if (diffDays !== null) {
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays === -1) return 'Yesterday';
    if (diffDays > 0 && diffDays <= 7) return `In ${diffDays} ${diffDays === 1 ? 'day' : 'days'}`;
    if (diffDays < 0 && diffDays >= -7) return `${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? 'day' : 'days'} ago`;
  }

  return formatEventDateFull(date);
}

/**
 * Format compact event date (Today/Tomorrow/Yesterday/relative ±7d, else "Dec 25" / "Dec 25, 2027")
 */
export function formatEventDateShort(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) {
    return 'Unknown';
  }
  const nowTs = Date.now();
  const eventDay = getDayIndexInTimeZone(date.getTime(), FORUM_TIME_ZONE);
  const todayDay = getDayIndexInTimeZone(nowTs, FORUM_TIME_ZONE);
  const diffDays = eventDay === null || todayDay === null ? null : eventDay - todayDay;

  if (diffDays !== null) {
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays === -1) return 'Yesterday';
    if (diffDays > 0 && diffDays <= 7) return `In ${diffDays} ${diffDays === 1 ? 'day' : 'days'}`;
    if (diffDays < 0 && diffDays >= -7) return `${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? 'day' : 'days'} ago`;
  }

  return formatDateShort(date);
}

/**
 * Format event date in large, prominent format (Month Day, Year)
 */
export function formatEventDateLarge(timestamp) {
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) {
    return 'Unknown';
  }
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: FORUM_TIME_ZONE
  });
}

/**
 * Format relative event date (for upcoming events)
 */
export function formatRelativeEventDate(timestamp) {
  const eventTs = Number(timestamp);
  if (!Number.isFinite(eventTs) || eventTs <= 0) {
    return 'Unknown';
  }

  const nowTs = Date.now();
  const eventDay = getDayIndexInTimeZone(eventTs, FORUM_TIME_ZONE);
  const todayDay = getDayIndexInTimeZone(nowTs, FORUM_TIME_ZONE);
  const dayDiff = eventDay === null || todayDay === null ? null : eventDay - todayDay;

  if (dayDiff === null) {
    return 'Unknown';
  }

  const absDays = Math.abs(dayDiff);
  const weeks = Math.floor(absDays / 7);
  const months = Math.floor(absDays / 30);

  if (dayDiff === 0) return 'Today';
  if (dayDiff === 1) return 'Tomorrow';
  if (dayDiff === -1) return 'Yesterday';

  if (dayDiff < 0) {
    if (absDays < 7) return `${absDays} ${absDays === 1 ? 'day' : 'days'} ago`;
    if (weeks < 4) return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
    if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'} ago`;
    return 'Over a year ago';
  }

  if (absDays < 14) return `In ${absDays} ${absDays === 1 ? 'day' : 'days'}`;
  if (weeks < 4) return `In ${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  if (months < 12) return `In ${months} ${months === 1 ? 'month' : 'months'}`;
  return 'Over a year away';
}

/**
 * Format event time portion
 */
export function formatEventTime(timestamp) {
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) {
    return 'Unknown';
  }
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: FORUM_TIME_ZONE
  });
}

export function formatDateTimeLocalInputInForumTime(timestamp, timeZone = FORUM_TIME_ZONE) {
  if (!timestamp && timestamp !== 0) {
    return '';
  }
  const parts = getDateTimePartsInTimeZone(Number(timestamp), timeZone);
  return partsToDateTimeLocalValue(parts);
}

export function getCurrentDateTimeLocalInputInForumTime(timeZone = FORUM_TIME_ZONE) {
  const parts = getDateTimePartsInTimeZone(Date.now(), timeZone);
  return partsToDateTimeLocalValue(parts);
}

/**
 * Parse a datetime-local string and convert it to UTC milliseconds.
 * Inputs are interpreted in the forum timezone (America/Los_Angeles),
 * so event day boundaries stay consistent with display/completion rules.
 *
 * @param {string} localDateTimeString - String in format "YYYY-MM-DDTHH:mm"
 * @param {string} timeZone - IANA timezone, defaults to forum timezone
 * @returns {number|null} - UTC timestamp in milliseconds, or null if invalid
 */
export function parseLocalDateTimeToUTC(localDateTimeString, timeZone = FORUM_TIME_ZONE) {
  if (!localDateTimeString || typeof localDateTimeString !== 'string') {
    return null;
  }
  const trimmed = localDateTimeString.trim();
  if (!trimmed) return null;
  
  // datetime-local format: "YYYY-MM-DDTHH:mm"
  const [datePart, timePart] = trimmed.split('T');
  if (!datePart || !timePart) return null;
  
  // Validate time format has both hours and minutes
  const timeParts = timePart.split(':');
  if (timeParts.length !== 2) return null;
  
  const [year, month, day] = datePart.split('-').map(Number);
  const [hours, minutes] = timeParts.map(Number);
  
  // Validate parsed values (check for undefined as well as NaN)
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day) || 
      Number.isNaN(hours) || Number.isNaN(minutes) ||
      hours === undefined || minutes === undefined) {
    return null;
  }
  
  // Basic range checks before timezone conversion
  if (
    month < 1 || month > 12 ||
    day < 1 || day > 31 ||
    hours < 0 || hours > 23 ||
    minutes < 0 || minutes > 59
  ) {
    return null;
  }

  const utcMs = zonedDateTimeToUtcMs(
    {
      year,
      month,
      day,
      hour: hours,
      minute: minutes,
      second: 0,
      millisecond: 0,
    },
    timeZone
  );

  return Number.isFinite(utcMs) ? utcMs : null;
}

function partsToNumberMap(parts) {
  return parts.reduce((acc, part) => {
    if (part.type !== 'literal') {
      acc[part.type] = Number(part.value);
    }
    return acc;
  }, {});
}

function getTimeZoneOffsetMs(timestamp, timeZone) {
  const date = new Date(timestamp);
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = partsToNumberMap(dtf.formatToParts(date));
  const asUtc = Date.UTC(
    parts.year,
    (parts.month || 1) - 1,
    parts.day || 1,
    parts.hour || 0,
    parts.minute || 0,
    parts.second || 0,
    0
  );
  return asUtc - date.getTime();
}

function zonedDateTimeToUtcMs({ year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0 }, timeZone) {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
  const offset1 = getTimeZoneOffsetMs(utcGuess, timeZone);
  const corrected = utcGuess - offset1;
  const offset2 = getTimeZoneOffsetMs(corrected, timeZone);
  if (offset2 !== offset1) {
    return utcGuess - offset2;
  }
  return corrected;
}

/**
 * Returns the UTC timestamp for the end of the calendar day of an event in the forum timezone.
 * This keeps events "open" through 11:59:59 PM local forum time.
 */
export function getEventDayCompletionTimestamp(timestamp, timeZone = FORUM_TIME_ZONE) {
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || ts <= 0) {
    return 0;
  }
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) {
    return 0;
  }

  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = partsToNumberMap(dtf.formatToParts(date));
  if (!parts.year || !parts.month || !parts.day) {
    return 0;
  }

  return zonedDateTimeToUtcMs(
    {
      year: parts.year,
      month: parts.month,
      day: parts.day,
      hour: 23,
      minute: 59,
      second: 59,
      millisecond: 999,
    },
    timeZone
  );
}

function getDateTimePartsInTimeZone(timestamp, timeZone = FORUM_TIME_ZONE) {
  if (!Number.isFinite(timestamp)) {
    return null;
  }
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const parts = partsToNumberMap(dtf.formatToParts(date));
  if (!parts.year || !parts.month || !parts.day) {
    return null;
  }

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: (parts.hour || 0) % 24,
    minute: parts.minute || 0,
  };
}

function partsToDateTimeLocalValue(parts) {
  if (!parts) {
    return '';
  }
  const pad = (value) => String(value).padStart(2, '0');
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

function getDayIndexInTimeZone(timestamp, timeZone = FORUM_TIME_ZONE) {
  const parts = getDateTimePartsInTimeZone(timestamp, timeZone);
  if (!parts) {
    return null;
  }
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / MS_PER_DAY);
}
