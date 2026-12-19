import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, FileText, Link2, UserCheck, Store, Clock, Save } from 'lucide-react';
import { adminAPI } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../../manager/pages/orders/ClientOrders.jsx';

/**
 * Admin → LinkBrain Orders → one Guest Post / Niche Edit order (read-only tracking).
 * Shows every site with its step (waiting for the manager → with the blogger → submitted → live),
 * the live links, and lets the admin move the order to another manager.
 */
const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const fmt = (d) => (d ? new Date(d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

// new_order_process_details.status → what it means for this site
const SITE_STEP = {
    none: ['Waiting for the manager', 'amber'],
    5: ['With the blogger', 'purple'],
    7: ['Link submitted – needs approval', 'blue'],
    8: ['Live', 'emerald'],
    11: ['Sent back to the blogger', 'red'],
    12: ['Rejected', 'red']
};
const ORDER_STATUS = {
    pending_review: ['Pending review', 'amber'],
    sent_to_writer: ['With writer', 'blue'],
    pushed_to_blogger: ['Pushed to blogger', 'purple'],
    completed: ['Completed', 'emerald'],
    rejected: ['Rejected & refunded', 'red']
};

export function LinkBrainOrderDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { showSuccess, showError } = useToast();
    const [data, setData] = useState(null);
    const [managers, setManagers] = useState([]);
    const [managerId, setManagerId] = useState('');
    const [saving, setSaving] = useState(false);

    const load = () => adminAPI.getClientOrderDetail(id)
        .then(d => { setData(d); setManagerId(d.order.assigned_to ? String(d.order.assigned_to) : ''); })
        .catch(err => showError(err.message));
    useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        adminAPI.getUsers().then(r => setManagers((r?.users || []).filter(m => m.role === 'Manager' && m.status === 1))).catch(() => {});
    }, []);

    const reassign = async () => {
        try {
            setSaving(true);
            const r = await adminAPI.reassignClientOrder(id, managerId);
            showSuccess(r?.message || 'Order reassigned');
            await load();
        } catch (err) {
            showError(err.message);
        } finally {
            setSaving(false);
        }
    };

    if (!data) return <div className="premium-card p-10 text-center text-sm text-[var(--text-muted)]">Loading…</div>;
    const { order, details } = data;
    const isGP = order.order_type === 'Guest Post';
    const live = details.filter(d => Number(d.process_detail_status) === 8).length;
    const [statusLabel, statusTone] = order.status === 'completed' || (details.length && live === details.length)
        ? ORDER_STATUS.completed : ORDER_STATUS[order.status] || [String(order.status || '').replace(/_/g, ' '), 'gray'];
    const current = managers.find(m => String(m.id) === String(order.assigned_to));
    const back = `/admin/linkbrain-orders/${isGP ? 'guest-posts' : 'niche-edits'}`;

    return (
        <div className="max-w-6xl mx-auto space-y-5">
            <div className="flex items-start gap-3">
                <button onClick={() => navigate(back)} className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)]" aria-label="Back"><ArrowLeft size={18} /></button>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{order.order_number || `#${order.id}`}</h1>
                        <Badge tone={isGP ? 'blue' : 'teal'}>{isGP ? <FileText size={12} /> : <Link2 size={12} />}{order.order_type}</Badge>
                        <Badge tone={statusTone}>{statusLabel}</Badge>
                        {order.marketplace && <Badge tone="violet"><Store size={12} />LinkBrain</Badge>}
                    </div>
                    <p className="text-sm text-[var(--text-muted)] mt-1">
                        {order.client_name_user || 'Client'} · {order.client_email} · <Clock size={12} className="inline -mt-0.5" /> {fmt(order.created_at)}
                    </p>
                </div>
                <div className="text-right">
                    <p className="text-2xl font-bold text-[var(--text-primary)]">{money(order.total_price)}</p>
                    <p className="text-xs text-[var(--text-muted)]">{live} of {details.length} live</p>
                </div>
            </div>

            <div className="premium-card p-4 flex flex-wrap items-center gap-3">
                <UserCheck size={18} className="text-[var(--text-muted)]" />
                <span className="text-sm text-[var(--text-secondary)]">Manager: <b className="text-[var(--text-primary)]">{current?.name || (order.assigned_to ? `#${order.assigned_to}` : 'Unassigned')}</b></span>
                <div className="flex items-center gap-2 ml-auto">
                    <select className="premium-input py-2 text-sm" value={managerId} onChange={e => setManagerId(e.target.value)}>
                        <option value="">Choose a manager…</option>
                        {managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                    <button onClick={reassign} disabled={saving || !managerId || String(managerId) === String(order.assigned_to)} className="premium-btn premium-btn-primary px-4 py-2 text-sm"><Save size={14} />Reassign</button>
                </div>
            </div>

            <div className="premium-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-[var(--surface-muted)] text-left text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                            <tr>
                                <th className="px-4 py-3">Site</th>
                                <th className="px-4 py-3">Anchor → target</th>
                                <th className="px-4 py-3">{isGP ? 'Content' : 'Post'}</th>
                                <th className="px-4 py-3">Step</th>
                                <th className="px-4 py-3">Live link</th>
                                <th className="px-4 py-3 text-right">Price</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                            {details.map(d => {
                                const [step, tone] = SITE_STEP[d.process_detail_status ?? 'none'] || [`Status ${d.process_detail_status}`, 'gray'];
                                const content = isGP ? (d.content_by === 'us' ? 'Written by us' : d.doc_url) : d.post_url;
                                return (
                                    <tr key={d.id} className="align-top">
                                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{d.root_domain || `Site #${d.site_id}`}</td>
                                        <td className="px-4 py-3 text-[var(--text-secondary)] max-w-[280px]">
                                            <b className="font-medium">"{d.anchor_text}"</b>
                                            <span className="block text-xs text-[var(--text-muted)] break-all">{d.target_url}</span>
                                        </td>
                                        <td className="px-4 py-3 max-w-[220px]">
                                            {content && /^https?:\/\//.test(content)
                                                ? <a href={content} target="_blank" rel="noreferrer" className="text-[var(--primary-cyan)] hover:underline break-all inline-flex items-center gap-1">Open<ExternalLink size={12} /></a>
                                                : <span className="text-[var(--text-muted)]">{content || '—'}</span>}
                                        </td>
                                        <td className="px-4 py-3"><Badge tone={tone}>{step}</Badge>{d.process_detail_reject_reason && <p className="text-xs text-red-600 mt-1">{d.process_detail_reject_reason}</p>}</td>
                                        <td className="px-4 py-3 max-w-[240px]">
                                            {d.submit_url
                                                ? <a href={d.submit_url} target="_blank" rel="noreferrer" className="text-[var(--primary-cyan)] hover:underline break-all inline-flex items-center gap-1">{d.submit_url}<ExternalLink size={12} className="shrink-0" /></a>
                                                : <span className="text-[var(--text-muted)]">—</span>}
                                        </td>
                                        <td className="px-4 py-3 text-right font-semibold text-[var(--text-primary)]">{money(d.price)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
            <p className="text-xs text-[var(--text-muted)]">The assigned manager processes this order (push to blogger, approve the live links). The client sees every step on LinkBrain.</p>
        </div>
    );
}

export default LinkBrainOrderDetail;
