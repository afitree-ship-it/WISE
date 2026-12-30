import React, { lazy } from 'react';
import { tabStore } from './store';

/**
 * Loads a part of the site only when it is opened. If the site was updated while this page was open, the old file
 * is gone from the server, so the page reloads once to pick up the new version.
 */
export const lazyPage = <T extends React.ComponentType<any>>(load: () => Promise<{ default: T }>) => lazy(async () => {
  const KEY = 'wise_reloaded_for_update';
  try {
    const page = await load();
    tabStore.del(KEY);
    return page;
  } catch (err) {
    if (navigator.onLine !== false && !tabStore.get(KEY)) {
      tabStore.set(KEY, '1');
      if (tabStore.get(KEY)) { window.location.reload(); return new Promise<{ default: T }>(() => {}); }
    }
    throw err;
  }
});

/** Shown while a part of the site is on its way. */
export const PageLoading: React.FC<{ className?: string }> = ({ className = 'min-h-[60vh]' }) => (
  <div role="status" aria-label="กำลังโหลด" className={`${className} flex items-center justify-center`}>
    <span className="w-9 h-9 rounded-full border-[3px] border-[#630330]/20 dark:border-white/15 border-t-[#630330] dark:border-t-[#e8cf7a] animate-spin" />
  </div>
);
