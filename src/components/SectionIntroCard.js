'use client';

import SectionNotifyBell from './SectionNotifyBell';

export default function SectionIntroCard({
  title,
  description,
  notifySectionKeys,
  headerActions,
}) {
  return (
    <section className="card section-intro-card">
      <div className="section-intro section-intro--slim">
        <div className="section-intro__meta">
          <h2 className="section-title section-intro__title">{title}</h2>
          {description ? <p className="section-intro__desc">{description}</p> : null}
        </div>
        {headerActions || notifySectionKeys ? (
          <div className="section-intro__actions section-intro__actions--post-style">
            {headerActions}
            {notifySectionKeys ? (
              <SectionNotifyBell sectionKeys={notifySectionKeys} label={title} />
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
