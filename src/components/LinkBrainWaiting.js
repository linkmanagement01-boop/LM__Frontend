import { useEffect, useState } from 'react';
import api from '../lib/api';

// Fired after a manager approves / rejects a blogger submission so the menu numbers update at once
export const LINKBRAIN_WAITING_CHANGED = 'linkbrain:waiting-changed';
export const notifyLinkBrainWaitingChanged = () => window.dispatchEvent(new Event(LINKBRAIN_WAITING_CHANGED));

/**
 * LinkBrain orders where a blogger submitted the live link and the manager must approve or reject it.
 * role: 'manager' (own orders) | 'admin' (all). Returns { guest_post, niche_edit, total }.
 */
export function useLinkBrainWaitingCounts(role, enabled = true) {
  const [counts, setCounts] = useState({ guest_post: 0, niche_edit: 0, total: 0 });
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const load = () => api.get(`/${role}/client-orders/waiting-counts`)
      .then(({ data }) => { if (alive && data) setCounts({ guest_post: data.guest_post || 0, niche_edit: data.niche_edit || 0, total: data.total || 0 }); })
      .catch(() => {});
    load();
    const t = setInterval(load, 60000);
    window.addEventListener(LINKBRAIN_WAITING_CHANGED, load);
    return () => { alive = false; clearInterval(t); window.removeEventListener(LINKBRAIN_WAITING_CHANGED, load); };
  }, [role, enabled]);
  return counts;
}

// Menu link: open straight on the waiting orders when there are some
export const waitingLink = (base, n) => (n > 0 ? `${base}?status=waiting_approval` : base);
