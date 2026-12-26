'use client';

import Username from './Username';
import LikeButton from './LikeButton';
import FormattedDate from './FormattedDate';

/**
 * PostHeader - Standardized header for detail pages
 * 
 * Layout:
 * Top Row:
 *   Left: Post Title by <username>
 *   Right: Like Button
 * 
 * Note: View count is displayed at the bottom right of the entire post card,
 * not in this header component.
 */
export default function PostHeader({
  title,
  author,
  authorColorIndex,
  authorPreferredColorIndex,
  authorAvatarKey, // Added authorAvatarKey
  createdAt,
  likeButton,
  className = '',
  showUpdatedAt = false,
  updatedAt = null
}) {
  return (
    <div className={className}>
      {/* Top Row */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'flex-start', 
        marginBottom: '6px',
        flexWrap: 'nowrap',
        gap: '10px'
      }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 className="section-title post-detail-title" style={{ marginBottom: '4px', wordBreak: 'break-word' }}>{title}</h2>
          <div className="list-meta" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
            <Username 
              name={author} 
              colorIndex={authorColorIndex}
              preferredColorIndex={authorPreferredColorIndex}
              avatarKey={authorAvatarKey} 
              style={{ verticalAlign: 'middle' }} // Apply vertical-align
            />
            {createdAt && (
              <>
                <span style={{ verticalAlign: 'middle' }}>·</span>
                <FormattedDate timestamp={createdAt} style={{ verticalAlign: 'middle' }} />
              </>
            )}
            {showUpdatedAt && updatedAt && updatedAt !== createdAt && (
              <>
                <span style={{ verticalAlign: 'middle' }}>·</span>
                <span style={{ verticalAlign: 'middle' }}>Updated</span>
                <FormattedDate timestamp={updatedAt} style={{ verticalAlign: 'middle' }} />
              </>
            )}
          </div>
        </div>
        <div style={{ flexShrink: 0 }}>
          {likeButton}
        </div>
      </div>

    </div>
  );
}
