import {
  formatDate,
  formatDateCompact,
  formatDateShort,
  formatDateTime,
  formatDateTimeCompact,
  formatDateTimeShort,
  formatEventDateFull,
  formatEventDateLarge,
  formatEventDateShort,
  formatEventTime,
  formatTimeAgo,
  toIsoDateTime,
} from '../lib/dates';

export default function FormattedDate({
  timestamp,
  mode = 'datetime',
  relativeText = null,
  fallback = 'Unknown',
  className = '',
  style = undefined,
}) {
  const hasTimestamp = timestamp !== null && timestamp !== undefined && timestamp !== '' && timestamp !== 0;

  if (!hasTimestamp && !(mode === 'relative' && relativeText)) {
    return fallback ? (
      <span className={className || undefined} style={style}>
        {fallback}
      </span>
    ) : null;
  }

  const iso = hasTimestamp ? toIsoDateTime(timestamp) : undefined;

  if (mode === 'relative') {
    const fullTooltip = hasTimestamp ? formatDateTime(timestamp) : 'Unknown';
    return (
      <time
        dateTime={iso}
        title={fullTooltip !== 'Unknown' ? fullTooltip : undefined}
        className={className || undefined}
        style={style}
        suppressHydrationWarning
      >
        {relativeText || formatTimeAgo(timestamp)}
      </time>
    );
  }

  let full = 'Unknown';
  let compact = 'Unknown';
  let short = 'Unknown';

  if (mode === 'date') {
    full = formatDate(timestamp);
    compact = formatDateCompact(timestamp);
    short = compact;
  } else if (mode === 'joinDate') {
    full = formatDateTime(timestamp);
    compact = formatDateTimeCompact(timestamp);
    short = formatDateCompact(timestamp);
  } else if (mode === 'event') {
    const dateLarge = formatEventDateLarge(timestamp);
    const timeStr = formatEventTime(timestamp);
    if (dateLarge !== 'Unknown' && timeStr !== 'Unknown') {
      full = `${dateLarge} at ${timeStr}`;
      compact = `${formatDateCompact(timestamp)}, ${timeStr}`;
      short = `${formatEventDateShort(timestamp)}, ${timeStr}`;
    }
  } else if (mode === 'eventDate') {
    full = formatEventDateFull(timestamp);
    compact = formatDateShort(timestamp);
    short = compact;
  } else {
    full = formatDateTime(timestamp);
    compact = formatDateTimeCompact(timestamp);
    short = formatDateTimeShort(timestamp);
  }

  if (full === 'Unknown') {
    return fallback ? (
      <span className={className || undefined} style={style}>
        {fallback}
      </span>
    ) : null;
  }

  return (
    <time
      dateTime={iso}
      title={full}
      className={`responsive-time${className ? ` ${className}` : ''}`}
      style={style}
      suppressHydrationWarning
    >
      <span className="responsive-time__full">{full}</span>
      <span className="responsive-time__compact">{compact}</span>
      <span className="responsive-time__short">{short}</span>
    </time>
  );
}
