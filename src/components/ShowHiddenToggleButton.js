export default function ShowHiddenToggleButton({ showHidden, searchParams, hiddenCount = null }) {
  const hasCount = typeof hiddenCount === 'number';
  const isEmpty = hasCount && hiddenCount === 0 && !showHidden;
  const preservedEntries = Object.entries(searchParams || {}).filter(([key]) => key !== 'showHidden');
  const hiddenInputs = [];

  preservedEntries.forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => {
        if (entry !== undefined) {
          hiddenInputs.push(
            <input key={`${key}-${index}`} type="hidden" name={key} value={String(entry)} />
          );
        }
      });
      return;
    }
    if (value !== undefined) {
      hiddenInputs.push(
        <input key={key} type="hidden" name={key} value={String(value)} />
      );
    }
  });

  const label = showHidden
    ? 'Hide hidden'
    : hasCount && hiddenCount > 0
      ? `Show hidden (${hiddenCount})`
      : 'Show hidden';

  const title = isEmpty
    ? 'No hidden posts in this section'
    : showHidden
      ? 'Hide hidden posts'
      : hasCount
        ? `Show ${hiddenCount} hidden ${hiddenCount === 1 ? 'post' : 'posts'}`
        : 'Show hidden posts';

  return (
    <form method="get">
      {hiddenInputs}
      {showHidden ? null : <input type="hidden" name="showHidden" value="1" />}
      <button
        type="submit"
        className={`section-toggle-btn${isEmpty ? ' is-empty' : ''}`}
        disabled={isEmpty}
        aria-disabled={isEmpty || undefined}
        aria-label={label}
        title={title}
      >
        <span className="section-toggle-btn__icon" aria-hidden="true">{showHidden ? '🙈' : '👁'}</span>
        <span className="section-toggle-btn__text">{label}</span>
        {hasCount && hiddenCount > 0 ? <span className="section-toggle-btn__badge">{hiddenCount}</span> : null}
      </button>
    </form>
  );
}
