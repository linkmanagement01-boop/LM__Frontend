import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SearchCheck, Search, Save, Loader2, KeyRound, Wallet, ChevronLeft, ChevronRight, RefreshCw, ExternalLink } from 'lucide-react';
import { adminAPI } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

/**
 * Admin → SEO Audits (marketplace)
 * Every full audit (analysis + content strategy + link plan) a marketplace client ran: who, which website, paid with
 * credits or their own API keys, finished or failed (credits refunded), and the real DataForSEO + OpenAI cost.
 * Also the price of one audit paid with credits.
 */
const money = (n, d = 2) => (n === null || n === undefined ? '—' : `$${Number(n).toFixed(d)}`);
const when = (d) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
const mins = (a, b) => (a && b ? `${Math.max(1, Math.round((new Date(b) - new Date(a)) / 60000))} min` : '');
const muted = { color: 'var(--text-muted)' };
const strong = { color: 'var(--text-primary)' };

const STATUS = {
    running: ['Running', 'bg-violet-50 text-violet-700 border-violet-200'],
    done: ['Finished', 'bg-emerald-50 text-emerald-700 border-emerald-200'],
    failed: ['Failed', 'bg-rose-50 text-rose-700 border-rose-200']
};
const CHARGE = { charged: 'charged', used: 'paid', refunded: 'refunded' };
const Pill = ({ s }) => <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS[s]?.[1] || ''}`}>{STATUS[s]?.[0] || s}</span>;
const Th = ({ children, className = '' }) => <th className={`px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap ${className}`} style={muted}>{children}</th>;
const Td = ({ children, className = '' }) => <td className={`px-3 py-2.5 align-top ${className}`}>{children}</td>;
const Stat = ({ label, value, hint, tone }) => (
    <div className="premium-card p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>{label}</p>
        <p className={`text-2xl font-bold mt-1 ${tone || ''}`} style={tone ? undefined : strong}>{value}</p>
        {hint && <p className="text-xs mt-0.5" style={muted}>{hint}</p>}
    </div>
);

export function MarketplaceAudits() {
    const { showSuccess, showError } = useToast();
    const [d, setD] = useState(null);
    const [filters, setFilters] = useState({ search: '', pay: '', status: '', page: 1 });
    const [price, setPrice] = useState('');
    const [saving, setSaving] = useState(false);

    const load = useCallback(async (f) => {
        try {
            const r = await adminAPI.getMarketplaceAudits({ ...f, search: f.search.trim() || undefined, pay: f.pay || undefined, status: f.status || undefined });
            setD(r);
            setPrice(p => (p === '' ? String(r.price) : p));
        } catch (err) { showError(err?.response?.data?.message || 'Failed to load the audits'); }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { const t = setTimeout(() => load(filters), 300); return () => clearTimeout(t); }, [filters, load]);
    // keep running audits moving
    useEffect(() => {
        if (!d?.audits?.some(a => a.status === 'running')) return undefined;
        const t = setTimeout(() => load(filters), 8000);
        return () => clearTimeout(t);
    }, [d]); // eslint-disable-line react-hooks/exhaustive-deps

    const set = (k) => (e) => setFilters(f => ({ ...f, [k]: e.target.value, page: 1 }));
    const savePrice = async (e) => {
        e.preventDefault();
        try { setSaving(true); const r = await adminAPI.updateAuditPrice(Number(price)); showSuccess(r.message); setPrice(String(r.price)); load(filters); }
        catch (err) { showError(err?.response?.data?.message || 'Could not save the price'); } finally { setSaving(false); }
    };

    const st = d?.stats;
    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-2" style={strong}><SearchCheck className="h-6 w-6" style={{ color: 'var(--primary-cyan)' }} />SEO Audits</h2>
                    <p className="text-sm mt-1" style={muted}>Full audits run by marketplace clients – who ran them, how they paid and what they really cost us.</p>
                </div>
                <form onSubmit={savePrice} className="premium-card px-4 py-3 flex items-end gap-3">
                    <div>
                        <label className="premium-label">Price of one full audit (credits)</label>
                        <div className="flex items-center gap-1.5"><span style={muted}>$</span><input type="number" min="0.5" step="0.5" className="premium-input w-28" value={price} onChange={e => setPrice(e.target.value)} /></div>
                    </div>
                    <button disabled={saving || !price} className="premium-btn premium-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5 disabled:opacity-60">{saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}Save</button>
                </form>
            </div>

            {st && (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                    <Stat label="Audits" value={st.runs} hint={`${st.this_month} this month · ${st.clients} client${st.clients === 1 ? '' : 's'}`} />
                    <Stat label="Paid with credits" value={st.credit_runs} hint={`${st.key_runs} on own API keys`} />
                    <Stat label="Credits earned" value={money(st.revenue)} hint={st.refunded ? `${st.refunded} refunded (${money(st.refunded_amount)})` : 'no refunds'} />
                    <Stat label="Our API cost" value={money(st.our_cost)} hint="credit audits only" />
                    <Stat label="Margin" value={money(st.margin)} tone={st.margin >= 0 ? 'text-emerald-600' : 'text-rose-600'} hint="earned − our API cost" />
                    <Stat label="Failed" value={st.failed} hint={st.running ? `${st.running} running now` : 'none running'} />
                </div>
            )}

            <div className="premium-card overflow-hidden">
                <div className="p-4 border-b border-[var(--border)] flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[220px] max-w-sm">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={muted} />
                        <input className="premium-input w-full pl-9 py-2 text-sm" value={filters.search} onChange={set('search')} placeholder="Search client or website…" />
                    </div>
                    <select className="premium-input py-2 text-sm" value={filters.pay} onChange={set('pay')}>
                        <option value="">Any payment</option><option value="credits">Credits</option><option value="keys">Own API keys</option>
                    </select>
                    <select className="premium-input py-2 text-sm" value={filters.status} onChange={set('status')}>
                        <option value="">Any status</option><option value="done">Finished</option><option value="failed">Failed</option><option value="running">Running</option>
                    </select>
                    <button onClick={() => load(filters)} className="premium-btn px-3 py-2 border border-[var(--border)] text-sm inline-flex items-center gap-1.5"><RefreshCw size={14} />Refresh</button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead style={{ background: 'var(--surface-muted)' }}><tr>
                            <Th>Client</Th><Th>Website</Th><Th>Paid with</Th><Th>Client paid</Th><Th>API cost</Th><Th>Status</Th><Th>Started</Th><Th />
                        </tr></thead>
                        <tbody>
                            {!d ? <tr><td colSpan={8} className="px-4 py-10 text-center text-sm" style={muted}>Loading…</td></tr>
                                : !d.audits.length ? <tr><td colSpan={8} className="px-4 py-10 text-center text-sm" style={muted}>{filters.search || filters.pay || filters.status ? 'No audits match these filters' : 'No client has run an audit yet'}</td></tr>
                                    : d.audits.map(a => (
                                        <tr key={a.id} className="border-t border-[var(--border)]">
                                            <Td><p className="font-semibold" style={strong}>{a.client.name || '—'}</p><p className="text-xs" style={muted}>{a.client.email}</p></Td>
                                            <Td><a href={`https://${a.domain}`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline inline-flex items-center gap-1" style={strong}>{a.domain}<ExternalLink size={11} style={muted} /></a></Td>
                                            <Td>
                                                {a.pay_with === 'credits'
                                                    ? <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700"><Wallet size={12} />Credits</span>
                                                    : <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700"><KeyRound size={12} />Own API keys</span>}
                                            </Td>
                                            <Td>
                                                {a.pay_with === 'credits'
                                                    ? <><p className="font-semibold" style={strong}>{money(a.price)}</p><p className={`text-xs ${a.charge_status === 'refunded' ? 'text-rose-600 font-semibold' : ''}`} style={a.charge_status === 'refunded' ? undefined : muted}>{CHARGE[a.charge_status] || a.charge_status || ''}</p></>
                                                    : <span className="text-xs whitespace-nowrap" style={muted}>free (own keys)</span>}
                                            </Td>
                                            <Td>
                                                <p className="font-semibold" style={strong}>{money(a.cost, 3)}</p>
                                                <p className="text-xs" style={muted}>{a.pay_with === 'credits' ? 'paid by us' : 'on the client’s keys'}</p>
                                            </Td>
                                            <Td><Pill s={a.status} />{a.error && <p className="text-xs text-rose-600 mt-1 max-w-[260px]">{a.error}</p>}</Td>
                                            <Td className="text-xs whitespace-nowrap" style={muted}>{when(a.started_at)}<br />{mins(a.started_at, a.finished_at)}</Td>
                                            <Td className="text-right whitespace-nowrap">
                                                {a.project_exists
                                                    ? <Link to={`/admin/client-analyzer/${a.project_id}`} className="text-sm font-semibold" style={{ color: 'var(--primary-cyan)' }}>Open</Link>
                                                    : <span className="text-xs" style={muted}>deleted by client</span>}
                                            </Td>
                                        </tr>
                                    ))}
                        </tbody>
                    </table>
                </div>
                {d && d.pagination.pages > 1 && (
                    <div className="px-4 py-3 border-t border-[var(--border)] flex items-center justify-between text-sm" style={muted}>
                        <span>Page {d.pagination.page} of {d.pagination.pages} · {d.pagination.total} audits</span>
                        <div className="flex gap-2">
                            <button disabled={filters.page <= 1} onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))} className="premium-btn px-2 py-1.5 border border-[var(--border)] disabled:opacity-40"><ChevronLeft size={16} /></button>
                            <button disabled={filters.page >= d.pagination.pages} onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))} className="premium-btn px-2 py-1.5 border border-[var(--border)] disabled:opacity-40"><ChevronRight size={16} /></button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default MarketplaceAudits;
