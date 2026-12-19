'use client';

import { useMemo, useState } from 'react';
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
        onClick={() => setOpen(true)}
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
          <div className="quick-post-section-picker" role="group" aria-label="Choose a section">
            <span className="quick-post-section-picker__label">Post in:</span>
            <div className="quick-post-section-picker__pills">
              {sections.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`quick-post-section-pill${activeSection === item.id ? ' is-active' : ''}`}
                  aria-pressed={activeSection === item.id}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="quick-post-composer-body" key={activeSection}>
            {renderComposer()}
          </div>
        </CreatePostModal>
      ) : null}
    </>
  );
}
