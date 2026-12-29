import { useEffect, useState } from 'react';
import { managerAPI } from '../lib/api';

// New rejected orders (blogger / writer rejected them after the manager last opened the list)
export const REJECTED_NEW_CHANGED = 'rejected:new-changed';
const notify = () => window.dispatchEvent(new Event(REJECTED_NEW_CHANGED));

/** Sidebar numbers: { bloggers, writers, total }; refreshes every minute and when a list is opened */
export function useRejectedNewCounts(enabled = true) {
  const [counts, setCounts] = useState({ bloggers: 0, writers: 0, total: 0 });
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const load = () => managerAPI.getRejectedNewCounts()
      .then((d) => { if (alive && d) setCounts({ bloggers: d.bloggers || 0, writers: d.writers || 0, total: d.total || 0 }); })
      .catch(() => {});
    load();
    const t = setInterval(load, 60000);
    window.addEventListener(REJECTED_NEW_CHANGED, load);
    return () => { alive = false; clearInterval(t); window.removeEventListener(REJECTED_NEW_CHANGED, load); };
  }, [enabled]);
  return counts;
}

/**
 * Opening a list clears its number. Returns the time it was last opened before now,
 * so rows that came in after it can be tagged "New" on this visit.
 */
// One "opened" call per visit: a page that sets up twice (React dev mode) reuses the same answer
const recent = {};
const markSeen = (kind) => {
  const r = recent[kind];
  if (r && Date.now() - r.t < 3000) return r.p;
  const p = managerAPI.markRejectedSeen(kind)
    .then((d) => { notify(); return d?.previous_seen_at ? new Date(d.previous_seen_at) : null; });
  recent[kind] = { t: Date.now(), p };
  return p;
};
export function useMarkRejectedSeen(kind) {
  const [since, setSince] = useState(null);
  useEffect(() => {
    let alive = true;
    markSeen(kind).then((s) => { if (alive) setSince(s); }).catch(() => {});
    return () => { alive = false; };
  }, [kind]);
  return since;
}

export const isNewSince = (since, row) => !!since && !!row?.updated_at && new Date(row.updated_at) > since;
