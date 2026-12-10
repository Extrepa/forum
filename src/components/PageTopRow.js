import Link from 'next/link';

export default function PageTopRow({ items, right }) {
  const trail = Array.isArray(items) ? items.filter(Boolean) : [];
  if (!right && trail.length === 0) return null;
  const currentItem = trail[trail.length - 1] || null;
  const parents = trail.slice(0, -1).filter((item) => item?.label && item.label !== currentItem?.label);
  const showPath = Boolean(currentItem);

  return (
    <div className={`page-top-row${trail.length === 0 ? ' page-top-row--solo' : ' page-top-row--context'}`}>
      {showPath ? (
        <nav className="page-top-row-context" aria-label="Breadcrumb">
          {parents.map((item, idx) => (
            <span key={`${item.href || item.label}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Link
                className="page-top-row-context__section"
                href={item.href === '/' ? '/?home=1' : (item.href || '/')}
                title={item.label || ''}
              >
                {item.label || ''}
              </Link>
              <span className="page-top-row-context__sep" aria-hidden="true">›</span>
            </span>
          ))}
          <span className="page-top-row-context__current" title={currentItem?.label || ''}>
            {currentItem?.label || ''}
          </span>
        </nav>
      ) : null}
      <div className="page-top-row-right">{right}</div>
    </div>
  );
}
