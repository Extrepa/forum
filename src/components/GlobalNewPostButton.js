'use client';

import { useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import CreatePostModal from './CreatePostModal';
import PostForm from './PostForm';
import GenericPostForm from './GenericPostForm';
import MusicPostForm from './MusicPostForm';
import ProjectForm from './ProjectForm';
import DevLogForm from './DevLogForm';

const BASE_SECTIONS = [
  { id: 'general', label: 'General' },
  { id: 'art-nostalgia', label: 'Art & Nostalgia' },
  { id: 'music', label: 'Music' },
  { id: 'projects', label: 'Projects' },
  { id: 'events', label: 'Events' },
  { id: 'bugs-rant', label: 'Bugs & Rants' },
  { id: 'lore-memories', label: 'Lore & Memories' },
  { id: 'shitposts', label: 'Shitposts' },
];

// When the global New Post button is used from a section page, pre-select that section.
const PATH_TO_SECTION = {
  devlog: 'devlog',
  announcements: 'announcements',
  timeline: 'announcements',
  music: 'music',
  projects: 'projects',
  events: 'events',
  'bugs-rant': 'bugs-rant',
  'lore-memories': 'lore-memories',
  'art-nostalgia': 'art-nostalgia',
  shitposts: 'shitposts',
  lobby: 'general',
};

function sectionFromPath(pathname) {
  const first = String(pathname || '').split('/').filter(Boolean)[0];
  return PATH_TO_SECTION[first] || null;
}

export default function GlobalNewPostButton({
  label = 'New Post',
  compact = false,
  className = '',
  isAdmin = false,
  canViewNomads = false,
  disabled = false,
  defaultSection = 'general',
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [section, setSection] = useState(defaultSection);

  const sections = useMemo(() => {
    const list = [...BASE_SECTIONS];
    if (isAdmin) {
      list.push({ id: 'announcements', label: 'Announcements' });
      list.push({ id: 'devlog', label: 'Development' });
    }
    return list;
  }, [isAdmin]);

  const activeSection = sections.find((s) => s.id === section) ? section : 'general';

  const renderComposer = () => {
    switch (activeSection) {
      case 'art-nostalgia':
        return (
          <GenericPostForm
            action="/api/posts"
            showNomadVisibilityToggle={canViewNomads}
            allowedTypes={['art', 'nostalgia']}
            titleLabel="Title (optional)"
            titlePlaceholder="Untitled"
            bodyLabel="Caption (optional)"
            bodyPlaceholder="Add a caption (optional)"
            buttonLabel="Post"
            showImage={true}
            requireImage={false}
            titleRequired={false}
            bodyRequired={false}
            showPrivateToggle={false}
          />
        );
      case 'music':
        return <MusicPostForm showNomadVisibilityToggle={canViewNomads} />;
      case 'projects':
        return <ProjectForm showNomadVisibilityToggle={canViewNomads} />;
      case 'events':
        return (
          <PostForm
            action="/api/events"
            showNomadVisibilityToggle={canViewNomads}
            titleLabel="Event title"
            bodyLabel="Details (optional)"
            buttonLabel="Add Event"
            showDate
            showOptionalEndDate
            bodyRequired={false}
            showImage={true}
          />
        );
      case 'bugs-rant':
        return (
          <GenericPostForm
            action="/api/posts"
            showNomadVisibilityToggle={canViewNomads}
            allowedTypes={['bugs', 'rant']}
            titleLabel="Title"
            titlePlaceholder="What's bugging you?"
            bodyLabel="Details"
            bodyPlaceholder="Share the details..."
            buttonLabel="Post"
            showImage={true}
            requireImage={false}
            titleRequired={false}
            bodyRequired={true}
            showPrivateToggle={false}
          />
        );
      case 'lore-memories':
        return (
          <GenericPostForm
            action="/api/posts"
            showNomadVisibilityToggle={canViewNomads}
            allowedTypes={['lore', 'memories']}
            titleLabel="Title"
            titlePlaceholder="Name this lore or memory"
            bodyLabel="Story"
            bodyPlaceholder="Write it down..."
            buttonLabel="Post"
            showImage={true}
            requireImage={false}
            titleRequired={false}
            bodyRequired={true}
            showPrivateToggle={false}
          />
        );
      case 'shitposts':
        return (
          <PostForm
            action="/api/shitposts"
            titleLabel="Title (optional)"
            bodyLabel="Post whatever you want"
            buttonLabel="Post"
            titleRequired={false}
            showImage={true}
          />
        );
      case 'announcements':
        return (
          <PostForm
            action="/api/timeline"
            titleLabel="Title"
            bodyLabel="Update"
            buttonLabel="Post Announcement"
            titleRequired={false}
            showImage={true}
          />
        );
      case 'devlog':
        return <DevLogForm />;
      case 'general':
      default:
        return (
          <PostForm
            action="/api/threads"
            titleLabel="Post title"
            bodyLabel="Share your thoughts"
            buttonLabel="Post"
            showImage={true}
          />
        );
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSection(sectionFromPath(pathname) || defaultSection);
          setOpen(true);
        }}
        disabled={disabled}
        className={`global-new-post-btn ${compact ? 'global-new-post-btn--compact' : ''} ${className}`.trim()}
        title={disabled ? 'Complete account setup to create posts' : 'Create a new post'}
        aria-label="Create a new post"
      >
        <span className="global-new-post-btn__plus" aria-hidden="true">+</span>
        <span className="global-new-post-btn__label">{label}</span>
      </button>

      {open ? (
        <CreatePostModal
          isOpen={open}
          onClose={() => setOpen(false)}
          title="Create New Post"
          variant="wide"
        >
          <div className="quick-post-section-picker">
            <label htmlFor="quick-post-section-select" className="quick-post-section-picker__label">
              Post in
            </label>
            <select
              id="quick-post-section-select"
              className="quick-post-section-select"
              value={activeSection}
              onChange={(e) => setSection(e.target.value)}
            >
              {sections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="quick-post-composer-body" key={activeSection}>
            {renderComposer()}
          </div>
        </CreatePostModal>
      ) : null}
    </>
  );
}
