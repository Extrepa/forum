'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const SLOT_ID = 'site-header-page-actions';
let activeReplaceCount = 0;

export default function HeaderActionSlot({ children, replaceNewPost = false }) {
  const [target, setTarget] = useState(null);

  useEffect(() => {
    const el = document.getElementById(SLOT_ID);
    if (!el) return undefined;
    setTarget(el);

    if (replaceNewPost) {
      activeReplaceCount += 1;
      el.setAttribute('data-replace-new-post', 'true');
    }

    return () => {
      if (replaceNewPost) {
        activeReplaceCount = Math.max(0, activeReplaceCount - 1);
        if (activeReplaceCount === 0) {
          el.removeAttribute('data-replace-new-post');
        }
      }
    };
  }, [replaceNewPost]);

  if (!target || !children) return null;
  return createPortal(children, target);
}
