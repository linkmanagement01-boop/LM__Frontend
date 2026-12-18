import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
    Target, Search, RefreshCw, Loader2, Plus, Trash2, Pencil, Sparkles, Send, ShoppingCart, Download, ArrowLeft,
    ExternalLink, AlertTriangle, Info, X, CheckCircle2, Radar, Globe, FileText, Lightbulb, Wand2, Package
} from 'lucide-react';
import { clientAnalyzerAPI, packageOrdersAPI } from '../lib/api';
import { ContentStrategyV2 } from './ContentStrategyV2.jsx';
import { ContentStrategyV3, BuildSettings } from './ContentStrategyV3.jsx';
import { useToast } from '../context/ToastContext';

/**
 * Client Analyzer (admin + manager)
 * Phase 1: client URL → authority / traffic / competitors / link gap / our matching sites → link plan
 * Phase 2: plan → Outreach Team (sites we don't have) or an order for a team member (our sites); progress per site.
 */

// ─── small helpers ──────────────────────────────────────────────────
const n0 = (v) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 }));
const usd = (v, d = 2) => (v === null || v === undefined ? '—' : `$${Number(v).toFixed(d)}`);
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
const errMsg = (err, fb) => err?.response?.data?.message || err?.message || fb;
const short = (url) => { try { const u = new URL(url); return (u.pathname === '/' ? u.hostname.replace(/^www\./, '') : u.pathname).slice(0, 60); } catch { return url; } };
const muted = { color: 'var(--text-muted)' };
const strong = { color: 'var(--text-primary)' };

const ITEM_STATUS = {
    planned: ['Ready to order', 'bg-sky-50 text-sky-700 border-sky-200'],
    to_outreach: ['Needs outreach', 'bg-amber-50 text-amber-700 border-amber-200'],
    in_outreach: ['With Outreach Team', 'bg-violet-50 text-violet-700 border-violet-200'],
    not_possible: ['Outreach: not possible', 'bg-slate-100 text-slate-600 border-slate-200'],
    ordered: ['Ordered', 'bg-blue-50 text-blue-700 border-blue-200'],
    live: ['Link live', 'bg-emerald-50 text-emerald-700 border-emerald-200'],
    order_rejected: ['Order rejected', 'bg-rose-50 text-rose-700 border-rose-200']
};
const PROJECT_STATUS = {
    new: ['New', 'bg-slate-100 text-slate-600 border-slate-200'],
    running: ['Analyzing…', 'bg-violet-50 text-violet-700 border-violet-200'],
    ready: ['Ready', 'bg-emerald-50 text-emerald-700 border-emerald-200'],
    failed: ['Failed', 'bg-rose-50 text-rose-700 border-rose-200']
};
const Pill = ({ map, status }) => <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${map[status]?.[1] || ''}`}>{map[status]?.[0] || status}</span>;
const Th = ({ children, className = '' }) => <th className={`px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap ${className}`} style={muted}>{children}</th>;
const Td = ({ children, className = '', ...rest }) => <td className={`px-3 py-2.5 align-top ${className}`} {...rest}>{children}</td>;
const Empty = ({ cols, children }) => <tr><td colSpan={cols} className="px-4 py-10 text-center text-sm" style={muted}>{children}</td></tr>;

const Stat = ({ label, value, hint }) => (
    <div className="rounded-xl border border-[var(--border)] p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>{label}</p>
        <p className="text-2xl font-bold mt-1" style={strong}>{value}</p>
        {hint && <p className="text-xs mt-0.5" style={muted}>{hint}</p>}
    </div>
);

/** Today's spend vs the daily cap */
const BudgetLine = ({ cfg }) => !cfg ? null : (
    <p className="text-xs" style={muted}>
        Today: <b style={strong}>{usd(cfg.spent_today)}</b> of {usd(cfg.daily_cap)} used · one analysis ≈ {usd(cfg.estimate?.normal)} (deep ≈ {usd(cfg.estimate?.deep)}) · opening a saved analysis is free
    </p>
);

// ════════════════════════════════════════════════════════════════════
// List + new analysis
// ════════════════════════════════════════════════════════════════════
export function ClientAnalyzerList({ role = 'admin' }) {
    const { showSuccess, showError } = useToast();
    const navigate = useNavigate();
    const [cfg, setCfg] = useState(null);
    const [projects, setProjects] = useState(null);
    const [search, setSearch] = useState('');
    const [form, setForm] = useState({ client_domain: '', client_name: '', name: '', country: 'us', keywords: '', competitors: '', deep: false });
    const [busy, setBusy] = useState(false);

    const load = useCallback(async (q = '') => {
        try {
            const [c, l] = await Promise.all([clientAnalyzerAPI.config(role), clientAnalyzerAPI.list(role, q ? { search: q } : {})]);
            setCfg(c); setProjects(l.projects || []);
        } catch (err) { showError(errMsg(err, 'Failed to load Client Analyzer')); setProjects([]); }
    }, [role]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { const t = setTimeout(() => load(search.trim()), 300); return () => clearTimeout(t); }, [search, load]);
    // keep "Analyzing…" rows moving
    useEffect(() => {
        if (!projects?.some(p => p.status === 'running')) return undefined;
        const t = setTimeout(() => load(search.trim()), 4000);
        return () => clearTimeout(t);
    }, [projects]); // eslint-disable-line react-hooks/exhaustive-deps

    const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
    const est = form.deep ? cfg?.estimate?.deep : cfg?.estimate?.normal;

    const submit = async (e) => {
        e.preventDefault();
        try {
            setBusy(true);
            const d = await clientAnalyzerAPI.create(role, { ...form, keywords: form.keywords });
            showSuccess(d.message);
            navigate(`/${role}/client-analyzer/${d.project.id}`);
        } catch (err) { showError(errMsg(err, 'Could not start the analysis')); } finally { setBusy(false); }
    };

    const missingKeys = cfg && !cfg.configured?.dataforseo;

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold flex items-center gap-2" style={strong}><Target className="h-6 w-6" style={{ color: 'var(--primary-cyan)' }} /> Client Analyzer</h2>
                <p className="text-sm mt-1" style={muted}>Paste a client’s website → their strength, competitors, the sites linking to competitors but not to them, and a link plan from our sites.</p>
            </div>

            {missingKeys && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">DataForSEO isn’t set up on the server (DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD) – analyses can’t run yet.</div>
            )}

            <form onSubmit={submit} className="premium-card p-5 space-y-4">
                <p className="font-bold flex items-center gap-2" style={strong}><Sparkles size={16} style={{ color: 'var(--primary-cyan)' }} />New analysis</p>
                <div className="grid md:grid-cols-3 gap-4">
                    <div>
                        <label className="premium-label">Client website <span className="text-red-400">*</span></label>
                        <input className="premium-input w-full" value={form.client_domain} onChange={set('client_domain')} placeholder="example.com" required />
                    </div>
                    <div>
                        <label className="premium-label">Client name</label>
                        <input className="premium-input w-full" value={form.client_name} onChange={set('client_name')} placeholder="Used on orders" />
                    </div>
                    <div>
                        <label className="premium-label">Country (Google)</label>
                        <select className="premium-input w-full" value={form.country} onChange={set('country')}>
                            {(cfg?.countries || [{ code: 'us', name: 'United States' }]).map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                        </select>
                    </div>
                    <div className="md:col-span-2">
                        <label className="premium-label">Main keywords <span className="font-normal" style={muted}>(optional, up to 5, comma separated – needed only for new sites that don’t rank yet)</span></label>
                        <input className="premium-input w-full" value={form.keywords} onChange={set('keywords')} placeholder="e.g. dentist in austin, teeth whitening" />
                    </div>
                    <div>
                        <label className="premium-label">Project name</label>
                        <input className="premium-input w-full" value={form.name} onChange={set('name')} placeholder="Defaults to the website" />
                    </div>
                    <div className="md:col-span-3">
                        <label className="premium-label">Competitors <span className="font-normal" style={muted}>(optional, up to 5 websites, comma separated – leave empty and we find them automatically)</span></label>
                        <input className="premium-input w-full" value={form.competitors} onChange={set('competitors')} placeholder="e.g. competitor1.com, competitor2.com" />
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                        <input type="checkbox" checked={form.deep} onChange={set('deep')} />
                        Deep mode – up to 200 linking sites per competitor (≈ {usd(cfg?.estimate?.deep)} instead of {usd(cfg?.estimate?.normal)})
                    </label>
                    <button disabled={busy || missingKeys} className="premium-btn premium-btn-primary px-5 py-2.5 inline-flex items-center gap-2 disabled:opacity-60">
                        {busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}Analyze {est ? `(≈ ${usd(est)})` : ''}
                    </button>
                </div>
                <BudgetLine cfg={cfg} />
            </form>

            <div className="premium-card overflow-hidden">
                <div className="p-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                    <p className="font-bold" style={strong}>Client projects</p>
                    <div className="relative w-full max-w-xs">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={muted} />
                        <input className="premium-input w-full pl-9 py-2 text-sm" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search project, client or website…" />
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead style={{ background: 'var(--surface-muted)' }}><tr>
                            <Th>Project</Th><Th>Country</Th><Th>Authority</Th><Th>Traffic / mo</Th><Th>Competitors</Th><Th>Link plan</Th><Th>Status</Th><Th>Last run</Th><Th />
                        </tr></thead>
                        <tbody>
                            {projects === null ? <Empty cols={9}>Loading…</Empty>
                                : !projects.length ? <Empty cols={9}>{search ? 'No projects match your search' : 'No analyses yet – start one above'}</Empty>
                                    : projects.map(p => (
                                        <tr key={p.id} className="border-t border-[var(--border)] hover:bg-[var(--surface-muted)] cursor-pointer" onClick={() => navigate(`/${role}/client-analyzer/${p.id}`)}>
                                            <Td><p className="font-semibold" style={strong}>{p.name}</p><p className="text-xs" style={muted}>{p.client_domain}{p.client_name ? ` · ${p.client_name}` : ''}</p></Td>
                                            <Td className="uppercase text-xs" style={muted}>{p.country}</Td>
                                            <Td style={strong}>{n0(p.authority)}</Td>
                                            <Td style={strong}>{n0(p.etv)}</Td>
                                            <Td style={strong}>{p.competitors || '—'}</Td>
                                            <Td className="text-xs" style={muted}>{p.items ? <><b style={strong}>{p.items}</b> sites · {p.in_outreach} outreach · {p.ordered} ordered · <span className="text-emerald-600 font-semibold">{p.live} live</span></> : '—'}</Td>
                                            <Td><Pill map={PROJECT_STATUS} status={p.status} /></Td>
                                            <Td className="text-xs whitespace-nowrap" style={muted}>{fmt(p.analyzed_at)}<br />{p.last_cost ? usd(p.last_cost, 3) : ''}</Td>
                                            <Td className="text-right"><span className="text-sm font-semibold" style={{ color: 'var(--primary-cyan)' }}>Open</span></Td>
                                        </tr>
                                    ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

// ════════════════════════════════════════════════════════════════════
// One project
// ════════════════════════════════════════════════════════════════════
const TABS = [['overview', 'Overview'], ['competitors', 'Competitors'], ['content', 'Content strategy'], ['gap', 'Link gap'], ['ours', 'Our sites'], ['plan', 'Link plan']];
const JOB_LABEL = { analysis: 'Analyzing', content: 'Building the content strategy', plan: 'Building the suggested plan' };

export function ClientAnalyzerProject({ role = 'admin' }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const { showSuccess, showError } = useToast();
    const [d, setD] = useState(null);
    const [cfg, setCfg] = useState(null);
    const [tab, setTab] = useState('overview');
    const [busy, setBusy] = useState('');
    const [editing, setEditing] = useState(false);

    const load = useCallback(async () => {
        try { setD(await clientAnalyzerAPI.get(role, id)); } catch (err) { showError(errMsg(err, 'Failed to load the project')); }
    }, [role, id]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { load(); clientAnalyzerAPI.config(role).then(setCfg).catch(() => {}); }, [load, role]);
    const running = d?.project?.status === 'running';
    useEffect(() => {
        if (!running) return undefined;
        const t = setTimeout(load, 3000);
        return () => clearTimeout(t);
    }, [d, running, load]);

    const act = async (kind, fn, after) => {
        try {
            setBusy(kind);
            const r = await fn();
            if (r?.message) showSuccess(r.message);
            if (after) after(r);
            await load();
            return r;
        } catch (err) { showError(errMsg(err, 'Something went wrong')); return null; } finally { setBusy(''); }
    };

    if (!d) return <div className="py-20 text-center" style={muted}><Loader2 className="animate-spin inline mr-2" size={18} />Loading…</div>;
    const { project: p, data, suggestions = [], items = [] } = d;

    const refresh = (deep) => {
        const est = deep ? cfg?.estimate?.deep : cfg?.estimate?.normal;
        if (!window.confirm(`Run the analysis again for ${p.client_domain}?\nThis costs about ${usd(est)} from the DataForSEO balance.`)) return;
        act('refresh', () => clientAnalyzerAPI.refresh(role, p.id, deep), () => clientAnalyzerAPI.config(role).then(setCfg).catch(() => {}));
    };
    const del = () => {
        if (!window.confirm(`Delete the project "${p.name}"? The analysis and link plan are removed.`)) return;
        act('delete', () => clientAnalyzerAPI.remove(role, p.id), () => navigate(`/${role}/client-analyzer`));
    };
    const addToPlan = (list) => act('add', () => clientAnalyzerAPI.addItems(role, p.id, list), () => setTab('plan'));
    const startExtra = (kind, settings) => {
        const est = cfg?.estimate?.[kind];
        const what = kind === 'content' ? `build the content strategy${settings ? ` (${settings.posts_per_month} posts/month × ${settings.months} months)` : ''}` : 'suggest a full link plan';
        if (!window.confirm(`${what[0].toUpperCase() + what.slice(1)} for ${p.client_domain}?\nThis costs about ${usd(est)}${kind === 'content' ? ' from the DataForSEO balance + AI and takes about 10 minutes' : ' (AI)'}.`)) return;
        act(kind, () => kind === 'content' ? clientAnalyzerAPI.buildContent(role, p.id, settings) : clientAnalyzerAPI.suggestPlan(role, p.id), () => clientAnalyzerAPI.config(role).then(setCfg).catch(() => {}));
    };
    const reportUrl = `/${role}/client-analyzer/${p.id}/report`;

    return (
        <div className="space-y-5">
            <Link to={`/${role}/client-analyzer`} className="inline-flex items-center gap-1 text-sm font-semibold" style={{ color: 'var(--primary-cyan)' }}><ArrowLeft size={14} />All projects</Link>

            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-2xl font-bold flex items-center gap-2 flex-wrap" style={strong}>
                        {p.name} <Pill map={PROJECT_STATUS} status={p.status} />
                    </h2>
                    <p className="text-sm mt-1 flex flex-wrap items-center gap-x-3 gap-y-1" style={muted}>
                        <a href={`https://${p.client_domain}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold hover:underline" style={{ color: 'var(--primary-cyan)' }}><Globe size={13} />{p.client_domain}</a>
                        {p.client_name && <span>Client: <b style={strong}>{p.client_name}</b></span>}
                        <span>Google {cfg?.countries?.find(c => c.code === p.country)?.name || p.country.toUpperCase()}</span>
                        {p.keywords?.length > 0 && <span>Keywords: {p.keywords.join(', ')}</span>}
                        <span>Analyzed {fmt(p.analyzed_at)} · last run {usd(p.last_cost, 3)} · total {usd(p.total_cost, 3)}</span>
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {/* a link styled as a button – keep the text white (the theme recolours links on hover) */}
                    <a href={reportUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#fff' }} className={`premium-btn premium-btn-primary px-3 py-2 inline-flex items-center gap-1.5 text-sm ${data.client ? '' : 'pointer-events-none opacity-50'}`}><FileText size={14} />Client report</a>
                    <button onClick={() => setEditing(true)} className="premium-btn px-3 py-2 border border-[var(--border)] inline-flex items-center gap-1.5 text-sm"><Pencil size={14} />Edit</button>
                    <button onClick={() => refresh(p.deep)} disabled={running || !!busy} className="premium-btn px-3 py-2 border border-[var(--border)] inline-flex items-center gap-1.5 text-sm disabled:opacity-60">
                        <RefreshCw size={14} className={running || busy === 'refresh' ? 'animate-spin' : ''} />Refresh ({usd(p.deep ? cfg?.estimate?.deep : cfg?.estimate?.normal)})
                    </button>
                    {!p.deep && <button onClick={() => refresh(true)} disabled={running || !!busy} className="premium-btn px-3 py-2 border border-[var(--border)] text-sm disabled:opacity-60" title="Up to 200 linking sites per competitor">Deep refresh ({usd(cfg?.estimate?.deep)})</button>}
                    <button onClick={del} disabled={running || !!busy} className="premium-btn px-3 py-2 border border-rose-200 text-rose-600 inline-flex items-center gap-1.5 text-sm disabled:opacity-60"><Trash2 size={14} />Delete</button>
                </div>
            </div>

            {running && (
                <div className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-800 flex items-center gap-2">
                    <Loader2 size={16} className="animate-spin" /><b>{JOB_LABEL[p.job] || 'Analyzing'}:</b> {p.progress || '…'} <span className="opacity-70">({p.job === 'content' ? 'about 5 minutes' : 'about a minute'} – you can leave this page)</span>
                </div>
            )}
            {p.error && !running && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{p.error}</div>}
            {p.competitors_manual?.length > 0 && <p className="text-xs" style={muted}>Competitors entered by the team: {p.competitors_manual.join(', ')}</p>}
            {(data.notes || []).map((n, i) => <div key={i} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 flex gap-2"><AlertTriangle size={16} className="shrink-0 mt-0.5" />{n}</div>)}

            <div className="flex flex-wrap gap-1 border-b border-[var(--border)]">
                {TABS.map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)}
                        className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors ${tab === k ? 'border-[var(--primary-cyan)] text-[var(--primary-cyan)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>
                        {l}{k === 'plan' && items.length ? ` (${items.length})` : k === 'gap' && data.gap_found ? ` (${data.gap_found})` : k === 'ours' && suggestions.length ? ` (${suggestions.length})` : ''}
                    </button>
                ))}
            </div>

            {!data.client && !running ? (
                <div className="premium-card p-10 text-center text-sm" style={muted}>No analysis yet – press Refresh to run it.</div>
            ) : tab === 'overview' ? <Overview data={data} items={items} />
                : tab === 'competitors' ? <Competitors data={data} />
                    : tab === 'content' ? <ContentTab role={role} p={p} data={data} running={running} busy={busy} cfg={cfg} onBuild={(s) => startExtra('content', s)} />
                    : tab === 'gap' ? <GapTab data={data} items={items} busy={busy} onAdd={addToPlan} />
                        : tab === 'ours' ? <OurSites suggestions={suggestions} data={data} items={items} busy={busy} onAdd={addToPlan} />
                            : <Plan role={role} p={p} data={data} items={items} busy={busy} act={act} running={running} cfg={cfg} onSuggest={() => startExtra('plan')} />}

            {editing && <EditProject role={role} p={p} cfg={cfg} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
        </div>
    );
}

// ─── Overview ───────────────────────────────────────────────────────
function Overview({ data, items }) {
    const c = data.client || {};
    const comps = data.competitors || [];
    const avg = (k) => { const v = comps.map(x => x[k]).filter(x => x !== null && x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const avgRd = avg('referring_domains');
    const live = items.filter(i => i.status === 'live').length;
    return (
        <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                <Stat label="Authority" value={n0(c.authority)} hint="0–100 (DataForSEO rank)" />
                <Stat label="Referring domains" value={n0(c.referring_domains)} hint={avgRd !== null ? `competitors avg ${n0(avgRd)}` : null} />
                <Stat label="Backlinks" value={n0(c.backlinks)} />
                <Stat label="Organic traffic / mo" value={n0(c.etv)} hint="estimated" />
                <Stat label="Keywords ranking" value={n0(c.keywords)} hint={`${n0(c.top10)} in top 10`} />
                <Stat label="Link plan" value={items.length} hint={`${live} live`} />
            </div>

            {data.ai && (
                <div className="premium-card p-5 space-y-2">
                    <p className="font-bold flex items-center gap-2" style={strong}><Sparkles size={16} style={{ color: 'var(--primary-cyan)' }} />{data.ai.brand || 'About the client'}</p>
                    {data.ai.summary && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{data.ai.summary}</p>}
                    <div className="flex flex-wrap gap-2 text-xs">
                        {data.ai.category && <span className="rounded-full px-2.5 py-1 bg-violet-50 text-violet-700 border border-violet-200 font-semibold">Category: {data.ai.category}</span>}
                        {(data.ai.niche_keywords || []).map(k => <span key={k} className="rounded-full px-2.5 py-1 border border-[var(--border)]" style={{ color: 'var(--text-secondary)' }}>{k}</span>)}
                    </div>
                </div>
            )}

            {avgRd !== null && c.referring_domains !== null && (
                <div className="rounded-xl border border-[var(--border)] px-4 py-3 text-sm flex gap-2" style={{ color: 'var(--text-secondary)' }}>
                    <Info size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--primary-cyan)' }} />
                    {c.referring_domains < avgRd
                        ? <span>The client has <b>{n0(c.referring_domains)}</b> referring domains – competitors average <b>{n0(avgRd)}</b>. That’s a gap of about <b>{n0(avgRd - c.referring_domains)}</b> sites.</span>
                        : <span>The client already has more referring domains (<b>{n0(c.referring_domains)}</b>) than the competitors’ average (<b>{n0(avgRd)}</b>) – focus on relevant, high-authority links.</span>}
                </div>
            )}

            <div className="grid xl:grid-cols-2 gap-5">
                <div className="premium-card overflow-hidden">
                    <p className="px-4 py-3 font-bold border-b border-[var(--border)]" style={strong}>Top pages (link targets)</p>
                    <div className="overflow-x-auto"><table className="w-full text-sm">
                        <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Page</Th><Th>Traffic</Th><Th>Keywords</Th></tr></thead>
                        <tbody>{!(data.top_pages || []).length ? <Empty cols={3}>No ranking pages found</Empty> : data.top_pages.map(pg => (
                            <tr key={pg.url} className="border-t border-[var(--border)]">
                                <Td><a href={pg.url} target="_blank" rel="noopener noreferrer" className="hover:underline font-medium" style={strong} title={pg.url}>{short(pg.url)}</a><p className="text-xs" style={muted}>{pg.top_keyword}</p></Td>
                                <Td style={strong}>{n0(pg.etv)}</Td><Td style={muted}>{pg.keywords}</Td>
                            </tr>))}</tbody>
                    </table></div>
                </div>
                <div className="premium-card overflow-hidden">
                    <p className="px-4 py-3 font-bold border-b border-[var(--border)]" style={strong}>Top keywords</p>
                    <div className="overflow-x-auto max-h-[420px]"><table className="w-full text-sm">
                        <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Keyword</Th><Th>Volume</Th><Th>Position</Th><Th>Traffic</Th></tr></thead>
                        <tbody>{!(data.top_keywords || []).length ? <Empty cols={4}>No keywords found</Empty> : data.top_keywords.map((k, i) => (
                            <tr key={i} className="border-t border-[var(--border)]">
                                <Td style={strong}>{k.keyword}</Td><Td style={muted}>{n0(k.volume)}</Td><Td style={strong}>{k.position ?? '—'}</Td><Td style={muted}>{n0(k.etv)}</Td>
                            </tr>))}</tbody>
                    </table></div>
                </div>
            </div>
        </div>
    );
}

// ─── Competitors ────────────────────────────────────────────────────
function Competitors({ data }) {
    const rows = [{ ...(data.client || {}), domain: data.client?.domain, isClient: true }, ...(data.competitors || [])];
    return (
        <div className="premium-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)]">
                <p className="font-bold" style={strong}>Client vs competitors</p>
                {data.competitor_source && <p className="text-xs mt-0.5" style={muted}>Found with: {data.competitor_source}</p>}
            </div>
            <div className="overflow-x-auto"><table className="w-full text-sm">
                <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Site</Th><Th>Authority</Th><Th>Referring domains</Th><Th>Backlinks</Th><Th>Traffic / mo</Th><Th>Keywords</Th><Th>Shared keywords</Th></tr></thead>
                <tbody>{rows.length <= 1 ? <Empty cols={7}>No competitors found – add main keywords (Edit) and refresh</Empty> : rows.map(r => (
                    <tr key={r.domain} className={`border-t border-[var(--border)] ${r.isClient ? 'bg-violet-50/60' : ''}`}>
                        <Td><a href={`https://${r.domain}`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline" style={strong}>{r.domain}</a>{r.isClient && <span className="ml-2 text-[10px] font-bold uppercase text-violet-600">Client</span>}</Td>
                        <Td style={strong}>{n0(r.authority)}</Td><Td style={strong}>{n0(r.referring_domains)}</Td><Td style={muted}>{n0(r.backlinks)}</Td>
                        <Td style={strong}>{n0(r.etv)}</Td><Td style={muted}>{n0(r.keywords_total ?? r.keywords)}</Td><Td style={muted}>{r.isClient ? '—' : n0(r.appearances)}</Td>
                    </tr>))}</tbody>
            </table></div>
        </div>
    );
}

// ─── Content strategy ───────────────────────────────────────────────
const FUNNEL = [
    ['tofu', 'TOFU – Top of funnel', 'Awareness: people learning about the problem', 'bg-sky-50 border-sky-200 text-sky-800'],
    ['mofu', 'MOFU – Middle of funnel', 'Consideration: people comparing options', 'bg-violet-50 border-violet-200 text-violet-800'],
    ['bofu', 'BOFU – Bottom of funnel', 'Decision: people ready to buy or book', 'bg-emerald-50 border-emerald-200 text-emerald-800']
];
const PRIORITY = { high: 'bg-rose-50 text-rose-700 border-rose-200', medium: 'bg-amber-50 text-amber-700 border-amber-200', low: 'bg-slate-100 text-slate-600 border-slate-200' };

function ContentTab({ role, p, data, running, busy, cfg, onBuild }) {
    const c = data.content;
    const [settings, setSettings] = useState({ posts_per_month: 10, months: 6, services: '', exclude: '' });
    if (c?.version === 3) return <ContentStrategyV3 role={role} p={p} c={c} running={running} busy={busy} cfg={cfg} onBuild={onBuild} />;
    if (c?.version === 2) return <ContentStrategyV2 role={role} p={p} c={c} running={running} busy={busy} cfg={cfg} onBuild={() => onBuild(settings)} />;
    if (!c) {
        return (
            <div className="premium-card p-8 text-center space-y-3">
                <Lightbulb className="mx-auto" size={32} style={{ color: 'var(--primary-cyan)' }} />
                <p className="font-bold text-lg" style={strong}>Content strategy (TOFU · MOFU · BOFU)</p>
                <p className="text-sm max-w-2xl mx-auto" style={muted}>The content-strategist pillar plan, built on real data: the client’s existing blog (audit + refreshes), competitor keyword gaps, long-tail volumes and live Google checks → cluster map with step-by-step progression, unique topics, a monthly content calendar (H1 + checked meta titles), keyword map, lead magnets, priority pages, AI visibility plan – and the Excel. Takes about 10 minutes.</p>
                <div className="flex justify-center"><BuildSettings value={settings} onChange={setSettings} /></div>
                <button onClick={() => onBuild(settings)} disabled={running || !!busy} className="premium-btn premium-btn-primary px-5 py-2.5 inline-flex items-center gap-2 disabled:opacity-60">
                    {busy === 'content' ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}Build content strategy (≈ {usd(cfg?.estimate?.content)})
                </button>
            </div>
        );
    }
    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs" style={muted}>Built {fmt(c.generated_at)} · {c.keyword_gap_total} gap keywords found · cost {usd(c.cost, 3)}</p>
                <button onClick={onBuild} disabled={running || !!busy} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm inline-flex items-center gap-1.5 disabled:opacity-60"><RefreshCw size={14} />Rebuild (≈ {usd(cfg?.estimate?.content)})</button>
            </div>
            <div className="premium-card p-5 space-y-3">
                <p className="font-bold flex items-center gap-2" style={strong}><Lightbulb size={16} style={{ color: 'var(--primary-cyan)' }} />Where the client stands</p>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{c.summary}</p>
                {c.positioning && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}><b style={strong}>Positioning: </b>{c.positioning}</p>}
            </div>

            <div className="grid xl:grid-cols-3 gap-4">
                {FUNNEL.map(([k, title, sub, cls]) => {
                    const s = c.funnel?.[k] || { ideas: [] };
                    return (
                        <div key={k} className="premium-card overflow-hidden flex flex-col">
                            <div className={`px-4 py-3 border-b ${cls}`}>
                                <p className="font-bold">{title}</p>
                                <p className="text-xs opacity-80">{sub}</p>
                            </div>
                            <div className="p-4 space-y-3 flex-1">
                                {s.goal && <p className="text-sm" style={strong}><b>Goal:</b> {s.goal}</p>}
                                {s.why && <p className="text-xs" style={muted}>{s.why}</p>}
                                <ol className="space-y-2.5">
                                    {s.ideas.map((i, n) => (
                                        <li key={n} className="text-sm rounded-lg border border-[var(--border)] p-2.5">
                                            <p className="font-semibold" style={strong}>{i.title}</p>
                                            <p className="text-xs mt-0.5" style={muted}>
                                                {i.keyword && <>Keyword: <b>{i.keyword}</b>{i.volume ? ` (${n0(i.volume)}/mo)` : ''} · </>}{i.format}
                                            </p>
                                            {i.note && <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{i.note}</p>}
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        </div>
                    );
                })}
            </div>

            {c.site_changes?.length > 0 && (
                <div className="premium-card overflow-hidden">
                    <p className="px-4 py-3 font-bold border-b border-[var(--border)]" style={strong}>Changes needed on the client’s website</p>
                    <div className="overflow-x-auto"><table className="w-full text-sm">
                        <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Priority</Th><Th>Area</Th><Th>Problem</Th><Th>What to change</Th></tr></thead>
                        <tbody>{c.site_changes.map((s, i) => (
                            <tr key={i} className="border-t border-[var(--border)]">
                                <Td><span className={`rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${PRIORITY[s.priority]}`}>{s.priority}</span></Td>
                                <Td className="font-semibold whitespace-nowrap" style={strong}>{s.area}</Td>
                                <Td style={muted}>{s.issue}</Td><Td style={{ color: 'var(--text-secondary)' }}>{s.fix}</Td>
                            </tr>))}</tbody>
                    </table></div>
                </div>
            )}

            <div className="grid xl:grid-cols-2 gap-5">
                {c.roadmap?.length > 0 && (
                    <div className="premium-card p-5">
                        <p className="font-bold mb-3" style={strong}>Roadmap</p>
                        <div className="space-y-3">{c.roadmap.map((r, i) => (
                            <div key={i} className="rounded-lg border border-[var(--border)] p-3">
                                <p className="font-semibold text-sm" style={strong}>{r.period} – {r.focus}</p>
                                <ul className="list-disc pl-5 mt-1 text-sm space-y-0.5" style={{ color: 'var(--text-secondary)' }}>{r.tasks.map((t, j) => <li key={j}>{t}</li>)}</ul>
                            </div>))}</div>
                    </div>
                )}
                {c.competitor_insights?.length > 0 && (
                    <div className="premium-card p-5">
                        <p className="font-bold mb-3" style={strong}>What competitors do well</p>
                        <div className="space-y-2">{c.competitor_insights.map((x, i) => (
                            <p key={i} className="text-sm" style={{ color: 'var(--text-secondary)' }}><b style={strong}>{x.competitor}:</b> {x.insight}</p>))}</div>
                    </div>
                )}
            </div>

            <div className="premium-card overflow-hidden">
                <p className="px-4 py-3 font-bold border-b border-[var(--border)]" style={strong}>Keyword gap – competitors rank top 20, the client doesn’t rank <span className="font-normal text-xs" style={muted}>(raw list – the strategy above uses the relevant ones)</span></p>
                <div className="overflow-x-auto max-h-[420px]"><table className="w-full text-sm">
                    <thead className="sticky top-0" style={{ background: 'var(--surface-muted)' }}><tr><Th>Keyword</Th><Th>Volume</Th><Th>Difficulty</Th><Th>Funnel</Th><Th>Competitors ranking</Th></tr></thead>
                    <tbody>{(c.keyword_gap || []).map(k => (
                        <tr key={k.keyword} className="border-t border-[var(--border)]">
                            <Td style={strong}>{k.keyword}</Td><Td style={muted}>{n0(k.volume)}</Td><Td style={muted}>{k.difficulty ?? '—'}</Td>
                            <Td className="uppercase text-xs font-semibold" style={muted}>{k.funnel}</Td><Td className="text-xs" style={muted}>{k.competitors.join(', ')}</Td>
                        </tr>))}</tbody>
                </table></div>
            </div>

            <div className="rounded-xl border border-violet-200 bg-violet-50 p-5 text-center">
                <p className="font-bold text-violet-900">{c.cta?.headline}</p>
                <p className="text-sm text-violet-800 mt-1 max-w-2xl mx-auto">{c.cta?.text}</p>
                <p className="text-xs text-violet-700 mt-2">In the client report this ends with a “Book a call” button that opens the LinkBrain support chat.</p>
            </div>
        </div>
    );
}

/** Default link type, target page and anchor for the next plan items – rotates through the AI's targets / anchors */
const useDefaults = (data, items) => useCallback((index, prices = {}) => {
    const targets = data.ai?.targets?.length ? data.ai.targets : [{ url: `https://${data.client?.domain || ''}/`, anchors: [] }];
    const t = targets[(items.length + index) % targets.length];
    const a = t.anchors?.length ? t.anchors[Math.floor((items.length + index) / targets.length) % t.anchors.length]?.text : '';
    return { link_type: prices.gp ? 'GP' : prices.ne ? 'NE' : 'GP', target_url: t.url, anchor: a || data.ai?.brand || '' };
}, [data, items]);

// ─── Link gap ───────────────────────────────────────────────────────
function GapTab({ data, items, busy, onAdd }) {
    const [filter, setFilter] = useState('all');
    const [sel, setSel] = useState(new Set());
    const defaults = useDefaults(data, items);
    const gap = data.gap || [];
    const rows = gap.filter(g => filter === 'all' || (filter === 'ours' ? g.ours : !g.ours));
    const toggle = (dm) => setSel(s => { const x = new Set(s); x.has(dm) ? x.delete(dm) : x.add(dm); return x; });
    const addSel = () => {
        const list = rows.filter(g => sel.has(g.domain) && !g.in_plan).map((g, i) => ({
            domain: g.domain, site_id: g.ours?.site_id, ...defaults(i, { gp: g.ours?.gp, ne: g.ours?.ne })
        }));
        if (list.length) onAdd(list).then(() => setSel(new Set()));
    };
    const oursCount = gap.filter(g => g.ours).length;
    return (
        <div className="premium-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="font-bold" style={strong}>Sites linking to competitors but not to the client</p>
                    <p className="text-xs mt-0.5" style={muted}>{data.gap_found || 0} found{data.gap_total ? ` (of ${n0(data.gap_total)} total)` : ''} · best {data.gap_shown || 0} shown · <b className="text-emerald-600">{oursCount} we already have</b> – the rest can go to the Outreach Team</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {[['all', 'All'], ['ours', 'We have it'], ['outreach', 'Not ours']].map(([k, l]) => (
                        <button key={k} onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${filter === k ? 'bg-[var(--primary-cyan)] text-white border-transparent' : 'border-[var(--border)] text-[var(--text-secondary)]'}`}>{l}</button>
                    ))}
                    <button onClick={addSel} disabled={!sel.size || busy === 'add'} className="premium-btn premium-btn-primary px-3 py-1.5 text-sm inline-flex items-center gap-1.5 disabled:opacity-50">
                        {busy === 'add' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}Add {sel.size || ''} to plan
                    </button>
                </div>
            </div>
            <div className="overflow-x-auto max-h-[640px]"><table className="w-full text-sm">
                <thead className="sticky top-0" style={{ background: 'var(--surface-muted)' }}><tr><Th /><Th>Site</Th><Th>Authority</Th><Th>Links to competitors</Th><Th>Status</Th></tr></thead>
                <tbody>{!rows.length ? <Empty cols={5}>{gap.length ? 'Nothing in this filter' : 'No link-gap sites found'}</Empty> : rows.map(g => (
                    <tr key={g.domain} className="border-t border-[var(--border)]">
                        <Td><input type="checkbox" disabled={g.in_plan} checked={sel.has(g.domain)} onChange={() => toggle(g.domain)} /></Td>
                        <Td><a href={`https://${g.domain}`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline inline-flex items-center gap-1" style={strong}>{g.domain}<ExternalLink size={11} style={muted} /></a></Td>
                        <Td style={strong}>{n0(g.authority)}</Td>
                        <Td><span className="font-semibold" style={strong}>{g.linked_to.length}</span> <span className="text-xs" style={muted} title={g.linked_to.join(', ')}>{g.linked_to.slice(0, 3).join(', ')}{g.linked_to.length > 3 ? '…' : ''}</span></Td>
                        <Td>
                            {g.in_plan ? <span className="text-xs font-semibold text-violet-600">In plan</span>
                                : g.ours ? <span className="text-xs font-semibold text-emerald-600">We have it · GP {usd(g.ours.gp, 0)} · NE {usd(g.ours.ne, 0)}</span>
                                    : g.outreach_status ? <span className="text-xs" style={muted}>Outreach: {g.outreach_status.replace('_', ' ')}</span>
                                        : <span className="text-xs" style={muted}>Not ours</span>}
                        </Td>
                    </tr>))}</tbody>
            </table></div>
        </div>
    );
}

// ─── Our sites (suggestions) ────────────────────────────────────────
function OurSites({ suggestions, data, items, busy, onAdd }) {
    const [sel, setSel] = useState(new Set());
    const [type, setType] = useState('auto');
    const defaults = useDefaults(data, items);
    const toggle = (id) => setSel(s => { const x = new Set(s); x.has(id) ? x.delete(id) : x.add(id); return x; });
    const add = (list) => onAdd(list.map((s, i) => {
        const def = defaults(i, { gp: s.gp_price, ne: s.ne_price });
        return { site_id: s.site_id, domain: s.domain, ...def, link_type: type === 'auto' ? def.link_type : type };
    })).then(() => setSel(new Set()));
    const chosen = suggestions.filter(s => sel.has(s.site_id) && !s.in_plan && !s.already_links);
    const linkedCount = suggestions.filter(s => s.already_links).length;
    const total = chosen.reduce((a, s) => a + (((type === 'NE' ? s.ne_price : type === 'GP' ? s.gp_price : s.gp_price || s.ne_price)) || 0), 0);
    return (
        <div className="premium-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="font-bold" style={strong}>Our approved sites that fit this client</p>
                    <p className="text-xs mt-0.5" style={muted}>Ranked by: links to competitors, same category{data.ai?.category ? ` (${data.ai.category})` : ''}, related niche, DR, traffic and country. Prices are blogger prices.</p>
                    <p className="text-xs mt-0.5" style={muted}>
                        {data.client_linked ? <>Checked {data.client_linked.checked} of our sites for links the client already has – <b className={linkedCount ? 'text-rose-600' : 'text-emerald-600'}>{linkedCount ? `${linkedCount} already link to the client (shown last, can’t be added)` : 'none already link to the client'}</b>.</>
                            : <>Already-linking check: our past orders are checked now; the full check runs with the next Refresh or “Suggest plan”.{linkedCount ? <b className="text-rose-600"> {linkedCount} already have a live link from our orders.</b> : null}</>}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {chosen.length > 0 && <span className="text-sm" style={muted}>{chosen.length} selected · ≈ <b style={strong}>{usd(total, 0)}</b></span>}
                    <select value={type} onChange={e => setType(e.target.value)} className="premium-input py-1.5 text-sm">
                        <option value="auto">GP (or NE if no GP)</option><option value="GP">Guest Post</option><option value="NE">Niche Edit</option>
                    </select>
                    <button onClick={() => add(chosen)} disabled={!chosen.length || busy === 'add'} className="premium-btn premium-btn-primary px-3 py-1.5 text-sm inline-flex items-center gap-1.5 disabled:opacity-50">
                        {busy === 'add' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}Add to plan
                    </button>
                </div>
            </div>
            <div className="overflow-x-auto max-h-[640px]"><table className="w-full text-sm">
                <thead className="sticky top-0" style={{ background: 'var(--surface-muted)' }}><tr><Th /><Th>Site</Th><Th>DR</Th><Th>DA</Th><Th>Traffic</Th><Th>GP</Th><Th>NE</Th><Th>Category</Th><Th>Why</Th></tr></thead>
                <tbody>{!suggestions.length ? <Empty cols={9}>No matching sites in our inventory{data.ai?.category ? '' : ' – no category was found for this client'}</Empty> : suggestions.map(s => (
                    <tr key={s.site_id} className={`border-t border-[var(--border)] ${s.already_links ? 'opacity-60' : ''}`}>
                        <Td><input type="checkbox" disabled={s.in_plan || !!s.already_links} checked={sel.has(s.site_id)} onChange={() => toggle(s.site_id)} /></Td>
                        <Td>
                            <a href={`https://${s.domain}`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline" style={strong}>{s.domain}</a>{s.in_plan && <span className="ml-2 text-[10px] font-bold uppercase text-violet-600">In plan</span>}
                            {s.already_links && <p className="text-[11px] font-semibold text-rose-600">{s.already_links === 'our_order' ? 'We already built a live link here for this client' : 'Already links to the client'}</p>}
                        </Td>
                        <Td style={strong}>{n0(s.dr)}</Td><Td style={muted}>{n0(s.da)}</Td><Td style={strong}>{n0(s.traffic)}</Td>
                        <Td style={strong}>{usd(s.gp_price, 0)}</Td><Td style={muted}>{usd(s.ne_price, 0)}</Td>
                        <Td className="text-xs max-w-[160px]" style={muted}>{s.category || '—'}</Td>
                        <Td><div className="flex flex-wrap gap-1">{s.reasons.map(r => <span key={r} className={`text-[11px] rounded-full px-2 py-0.5 border ${r.startsWith('Links') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'border-[var(--border)]'}`} style={r.startsWith('Links') ? undefined : muted}>{r}</span>)}</div></Td>
                    </tr>))}</tbody>
            </table></div>
        </div>
    );
}

// ─── Link plan (Phase 2 actions) ────────────────────────────────────
function PlanRow({ role, p, it, targets, selected, onSelect, act }) {
    const init = () => ({ link_type: it.link_type, target_url: it.target_url, anchor: it.anchor, budget: it.budget ?? '', topic: it.topic || '', post_url: it.post_url || '' });
    const [row, setRow] = useState(init);
    useEffect(() => { setRow(init()); }, [it]); // eslint-disable-line react-hooks/exhaustive-deps
    const editable = ['planned', 'to_outreach', 'not_possible', 'order_rejected'].includes(it.status);
    const isPkg = it.kind === 'package';
    const save = (patch) => {
        const next = { ...row, ...patch };
        setRow(next);
        const changed = Object.keys(patch).some(k => String(patch[k] ?? '') !== String(it[k] ?? ''));
        if (changed) act('item', () => clientAnalyzerAPI.updateItem(role, p.id, it.id, next));
    };
    const anchors = targets.find(t => t.url === row.target_url)?.anchors || [];
    const listId = `anchors-${it.id}`;
    return (
        <tr className="border-t border-[var(--border)]">
            <Td><input type="checkbox" checked={selected} onChange={onSelect} disabled={isPkg || !['planned', 'to_outreach', 'not_possible', 'order_rejected'].includes(it.status)} /></Td>
            <Td>
                {isPkg ? <p className="font-semibold inline-flex items-center gap-1.5" style={strong}><Package size={14} style={{ color: 'var(--primary-cyan)' }} />{it.details?.name || it.package_code}</p>
                    : <a href={`https://${it.domain}`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline" style={strong}>{it.domain}</a>}
                <p className="text-xs" style={muted}>{isPkg ? `${it.details?.category || 'Package'}${it.details?.links ? ` · ${it.details.links} links` : ''}` : it.kind === 'ours' ? `Our site${it.dr !== null ? ` · DR ${it.dr}` : ''}` : 'Not ours – outreach'}</p>
            </Td>
            <Td>
                {isPkg ? <span className="text-xs font-bold" style={strong}>{it.link_type}</span> : (
                    <select disabled={!editable} value={row.link_type} onChange={e => save({ link_type: e.target.value })} className="premium-input py-1 text-xs disabled:opacity-70">
                        <option value="GP">GP</option><option value="NE">NE</option>
                    </select>
                )}
            </Td>
            <Td>
                <input disabled={!editable} list={`targets-${p.id}`} value={row.target_url || ''} onChange={e => setRow(r => ({ ...r, target_url: e.target.value }))} onBlur={e => save({ target_url: e.target.value })}
                    className="premium-input py-1 text-xs w-56 disabled:opacity-70" placeholder="https://client.com/page" />
            </Td>
            <Td>
                <input disabled={!editable} list={listId} value={row.anchor || ''} onChange={e => setRow(r => ({ ...r, anchor: e.target.value }))} onBlur={e => save({ anchor: e.target.value })}
                    className="premium-input py-1 text-xs w-44 disabled:opacity-70" placeholder="Anchor text" />
                <datalist id={listId}>{anchors.map(a => <option key={a.text} value={a.text}>{a.type}</option>)}</datalist>
            </Td>
            <Td>
                {isPkg ? (
                    <div className="text-xs max-w-[260px]" style={muted}>
                        {it.details?.headline ? <p><b style={strong}>Headline:</b> {it.details.headline}</p> : null}
                        {it.details?.topics?.length ? <p title={it.details.topics.join('\n')}><b style={strong}>{it.details.topics.length} topics:</b> {it.details.topics.slice(0, 2).join(' · ')}{it.details.topics.length > 2 ? ' …' : ''}</p> : null}
                    </div>
                ) : row.link_type === 'NE' ? (
                    <input disabled={!editable} value={row.post_url} onChange={e => setRow(r => ({ ...r, post_url: e.target.value }))} onBlur={e => save({ post_url: e.target.value })}
                        className="premium-input py-1 text-xs w-56 disabled:opacity-70" placeholder="Post to edit (team picks if empty)" title={row.post_url} />
                ) : (
                    <input disabled={!editable} value={row.topic} onChange={e => setRow(r => ({ ...r, topic: e.target.value }))} onBlur={e => save({ topic: e.target.value })}
                        className="premium-input py-1 text-xs w-56 disabled:opacity-70" placeholder="Article topic" title={row.topic} />
                )}
            </Td>
            <Td className="whitespace-nowrap">
                {it.kind !== 'outreach' ? <span className="font-semibold" style={strong}>{usd(it.price, 0)}</span>
                    : <span className="inline-flex items-center gap-1 text-xs" style={muted}>max $<input disabled={!editable} type="number" min="1" value={row.budget} onChange={e => setRow(r => ({ ...r, budget: e.target.value }))} onBlur={e => save({ budget: e.target.value })} className="premium-input py-1 text-xs w-20 disabled:opacity-70" placeholder="budget" /></span>}
            </Td>
            <Td>
                <Pill map={ITEM_STATUS} status={it.status} />
                <p className="text-xs mt-1" style={muted}>
                    {it.status === 'in_outreach' && (it.outreach_member ? `${it.outreach_member} · ${String(it.outreach_status || '').replace('_', ' ')}` : 'Not assigned yet')}
                    {['ordered', 'live', 'order_rejected'].includes(it.status) && it.order_ref && <>Order #{it.order_ref}</>}
                </p>
                {it.live_url && <a href={it.live_url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold inline-flex items-center gap-1 text-emerald-600">Live link<ExternalLink size={10} /></a>}
            </Td>
            <Td className="text-right">
                {!['in_outreach', 'ordered', 'live'].includes(it.status) && (
                    <button onClick={() => window.confirm(`Remove ${it.domain} from the plan?`) && act('item', () => clientAnalyzerAPI.removeItem(role, p.id, it.id))} className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500" title="Remove"><Trash2 size={14} /></button>
                )}
            </Td>
        </tr>
    );
}

/** All PBN + Press Release packages – add any of them to the link plan (instead of, or as well as, the suggested one) */
function ExplorePackages({ role, p, items, suggested = [], act, onClose }) {
    const [list, setList] = useState(null);
    useEffect(() => { packageOrdersAPI.packages(role).then(d => setList((d.packages || []).filter(x => x.active))).catch(() => setList([])); }, [role]);
    const inPlan = new Map(items.filter(i => i.kind === 'package').map(i => [i.package_code, i]));
    const groups = list ? [...new Set(list.map(x => x.category_name))].map(name => ({ name, packages: list.filter(x => x.category_name === name) })) : [];
    return (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onMouseDown={onClose}>
            <div onMouseDown={e => e.stopPropagation()} className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl" style={{ background: 'var(--card-background)' }}>
                <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
                    <div>
                        <p className="text-lg font-bold flex items-center gap-2" style={strong}><Package size={18} style={{ color: 'var(--primary-cyan)' }} />Explore packages</p>
                        <p className="text-xs" style={muted}>Keep the suggested package, or add any other PBN / press release package to {p.client_domain}’s plan. Remove one from the plan with its bin icon.</p>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]"><X size={18} /></button>
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                    {!list ? <p className="text-center py-10" style={muted}>Loading…</p> : groups.map(g => (
                        <div key={g.name}>
                            <p className="font-bold mb-3" style={strong}>{g.name}</p>
                            <div className="grid md:grid-cols-3 gap-3">
                                {g.packages.map(k => {
                                    const added = inPlan.has(k.code);
                                    const rec = suggested.includes(k.code);
                                    return (
                                        <div key={k.code} className={`rounded-xl border p-4 flex flex-col ${rec ? 'border-violet-300 ring-2 ring-violet-100' : 'border-[var(--border)]'}`}>
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="text-[11px] font-bold uppercase tracking-wider" style={muted}>{k.tier}</p>
                                                {rec && <span className="text-[10px] font-bold uppercase rounded-full bg-violet-600 text-white px-2 py-0.5">Suggested</span>}
                                            </div>
                                            <p className="font-semibold mt-1" style={strong}>{k.name}</p>
                                            <p className="text-2xl font-bold mt-1" style={strong}>{usd(k.price, 0)}{k.per_link && <span className="text-sm font-medium" style={muted}> / link</span>}</p>
                                            <p className="text-xs" style={muted}>{k.per_link ? 'Priced per link · added as 5 links' : k.category === 'press_release' ? '400+ media sites' : `${k.links} link${k.links > 1 ? 's' : ''}`} · {k.delivery_days} days</p>
                                            <ul className="text-xs mt-2 space-y-1 flex-1" style={{ color: 'var(--text-secondary)' }}>{k.features.slice(0, 5).map((f, i) => <li key={i} className="flex gap-1.5"><CheckCircle2 size={12} className="shrink-0 mt-0.5 text-emerald-500" />{f}</li>)}</ul>
                                            <button disabled={added} onClick={() => act('pkg', () => clientAnalyzerAPI.addPackage(role, p.id, k.code))}
                                                className={`mt-3 premium-btn px-3 py-1.5 text-sm inline-flex items-center justify-center gap-1.5 ${added ? 'border border-[var(--border)] opacity-70' : 'premium-btn-primary'}`}>
                                                {added ? <><CheckCircle2 size={14} />In the plan</> : <><Plus size={14} />Add to plan</>}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

/** The system's suggested full plan: GP (with titles), NE (with the post), PBN + PR packages – "Add to link plan" */
function SuggestedPlan({ role, p, data, busy, running, cfg, onSuggest, act, onExplore }) {
    const s = data.plan_suggestion;
    const [open, setOpen] = useState(true);
    if (!s) {
        return (
            <div className="premium-card p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="font-bold flex items-center gap-2" style={strong}><Wand2 size={16} style={{ color: 'var(--primary-cyan)' }} />Suggest a full link plan</p>
                    <p className="text-sm mt-0.5" style={muted}>How many guest posts and niche edits, which PBN and press release package – with article topics, anchors, target pages and the best post for each niche edit.</p>
                </div>
                <button onClick={onSuggest} disabled={running || !!busy} className="premium-btn premium-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5 disabled:opacity-60">
                    {busy === 'plan' ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}Suggest plan (≈ {usd(cfg?.estimate?.plan)})
                </button>
            </div>
        );
    }
    const apply = (sections) => act('apply', () => clientAnalyzerAPI.applyPlan(role, p.id, sections));
    const Head = ({ children }) => <p className="text-xs font-bold uppercase tracking-wider mt-4 mb-2" style={muted}>{children}</p>;
    return (
        <div className="premium-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="font-bold flex items-center gap-2" style={strong}><Wand2 size={16} style={{ color: 'var(--primary-cyan)' }} />Suggested plan – {s.gp.length} GP · {s.ne.length} NE · {s.packages.map(k => k.name).join(' · ')}</p>
                    <p className="text-xs mt-0.5" style={muted}><b>{s.level_label}.</b> {s.reason} Total ≈ <b style={strong}>{usd(s.totals?.all, 0)}</b> (GP {usd(s.totals?.gp, 0)} · NE {usd(s.totals?.ne, 0)} · packages {usd(s.totals?.packages, 0)})</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button onClick={() => setOpen(o => !o)} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm">{open ? 'Hide' : 'Show'} details</button>
                    <button onClick={onSuggest} disabled={running || !!busy} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm inline-flex items-center gap-1.5 disabled:opacity-60"><RefreshCw size={14} />Suggest again</button>
                    <button onClick={() => apply()} disabled={!!busy} className="premium-btn premium-btn-primary px-3 py-1.5 text-sm inline-flex items-center gap-1.5 disabled:opacity-60">
                        {busy === 'apply' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}Add all to link plan
                    </button>
                </div>
            </div>
            {open && (
                <div className="px-4 pb-4 text-sm">
                    {s.why && <p className="mt-3" style={{ color: 'var(--text-secondary)' }}>{s.why}</p>}
                    {s.notes?.map((n, i) => <p key={i} className="mt-2 text-xs text-amber-700 flex gap-1.5"><AlertTriangle size={13} className="shrink-0 mt-0.5" />{n}</p>)}
                    <Head>Guest posts ({s.gp.length}) <button onClick={() => apply(['gp'])} className="ml-2 normal-case font-semibold" style={{ color: 'var(--primary-cyan)' }}>add only these</button></Head>
                    <div className="overflow-x-auto"><table className="w-full text-sm"><tbody>{s.gp.map(g => (
                        <tr key={g.site_id} className="border-t border-[var(--border)]">
                            <Td className="font-semibold whitespace-nowrap" style={strong}>{g.domain}<p className="text-xs font-normal" style={muted}>DR {g.dr ?? '—'} · {usd(g.price, 0)}</p></Td>
                            <Td><p style={strong}>{g.title || '—'}</p><p className="text-xs" style={muted}>Anchor <b>“{g.anchor}”</b> → {short(g.target_url)}</p></Td>
                        </tr>))}</tbody></table></div>
                    <Head>Niche edits ({s.ne.length}) <button onClick={() => apply(['ne'])} className="ml-2 normal-case font-semibold" style={{ color: 'var(--primary-cyan)' }}>add only these</button></Head>
                    <div className="overflow-x-auto"><table className="w-full text-sm"><tbody>{!s.ne.length ? <Empty cols={2}>No niche-edit sites fit</Empty> : s.ne.map(n => (
                        <tr key={n.site_id} className="border-t border-[var(--border)]">
                            <Td className="font-semibold whitespace-nowrap" style={strong}>{n.domain}<p className="text-xs font-normal" style={muted}>DR {n.dr ?? '—'} · {usd(n.price, 0)}</p></Td>
                            <Td>
                                <p className="text-xs" style={muted}>Anchor <b style={strong}>“{n.anchor}”</b> → {short(n.target_url)}</p>
                                <p className="text-xs mt-0.5" style={muted}>Insert into: {n.post_url ? <a href={n.post_url} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline" style={{ color: 'var(--primary-cyan)' }}>{n.post_title || n.post_url}</a> : <i>team picks the best post</i>}</p>
                            </Td>
                        </tr>))}</tbody></table></div>
                    <Head>Packages <button onClick={() => apply(['packages'])} className="ml-2 normal-case font-semibold" style={{ color: 'var(--primary-cyan)' }}>add only these</button>
                        <button onClick={onExplore} className="ml-3 normal-case font-semibold inline-flex items-center gap-1" style={{ color: 'var(--primary-cyan)' }}><Package size={12} />explore all packages</button></Head>
                    <div className="grid md:grid-cols-2 gap-3">{s.packages.map(k => (
                        <div key={k.code} className="rounded-xl border border-[var(--border)] p-3">
                            <p className="font-semibold flex items-center gap-1.5" style={strong}><Package size={14} style={{ color: 'var(--primary-cyan)' }} />{k.quantity > 1 ? `${k.quantity} × ` : ''}{k.name} · {usd(k.price * (k.quantity || 1), 0)}</p>
                            <p className="text-xs" style={muted}>{k.category} · → {short(k.target_url)}</p>
                            {k.headline && <p className="text-sm mt-2" style={strong}>“{k.headline}”</p>}
                            {k.angle && <p className="text-xs mt-1" style={muted}>{k.angle}</p>}
                            {k.topics?.length > 0 && <ul className="list-disc pl-5 mt-2 text-xs space-y-0.5" style={{ color: 'var(--text-secondary)' }}>{k.topics.map((t, i) => <li key={i}>{t}</li>)}</ul>}
                            {k.anchors?.length > 0 && <p className="text-xs mt-2" style={muted}>Anchors: {k.anchors.join(' · ')}</p>}
                        </div>))}</div>
                </div>
            )}
        </div>
    );
}

function Plan({ role, p, data, items, busy, act, running, cfg, onSuggest }) {
    const [sel, setSel] = useState(new Set());
    const [exploring, setExploring] = useState(false);
    const [ordering, setOrdering] = useState(null); // 'GP' | 'NE'
    const [manual, setManual] = useState('');
    const targets = data.ai?.targets?.length ? data.ai.targets : [{ url: `https://${p.client_domain}/`, anchors: [] }];
    const toggle = (id) => setSel(s => { const x = new Set(s); x.has(id) ? x.delete(id) : x.add(id); return x; });
    const chosen = items.filter(i => sel.has(i.id));
    const forOutreach = chosen.filter(i => i.kind === 'outreach' && ['to_outreach', 'not_possible'].includes(i.status));
    const forOrder = (t) => chosen.filter(i => i.kind === 'ours' && ['planned', 'order_rejected'].includes(i.status) && i.link_type === t);
    const count = (s) => items.filter(i => i.status === s).length;
    const ourTotal = items.filter(i => i.kind === 'ours').reduce((a, i) => a + (i.price || 0), 0);
    const pkgTotal = items.filter(i => i.kind === 'package').reduce((a, i) => a + (i.price || 0), 0);
    const budgetTotal = items.filter(i => i.kind === 'outreach').reduce((a, i) => a + (i.budget || 0), 0);

    const addManual = () => {
        const domains = manual.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
        if (!domains.length) return;
        act('add', () => clientAnalyzerAPI.addItems(role, p.id, domains.map((dm, i) => ({ domain: dm, target_url: targets[(items.length + i) % targets.length].url, anchor: targets[(items.length + i) % targets.length].anchors?.[0]?.text || '' }))), () => setManual(''));
    };
    const pushOutreach = () => {
        if (!window.confirm(`Send ${forOutreach.length} site${forOutreach.length > 1 ? 's' : ''} to Outreach Requests? An Outreach Team member is then assigned there.`)) return;
        act('outreach', () => clientAnalyzerAPI.pushOutreach(role, p.id, forOutreach.map(i => i.id)), () => setSel(new Set()));
    };

    const exportCsv = () => {
        const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
        const rows = [['Site / package', 'Kind', 'Type', 'Target page', 'Anchor', 'Article topic / post to edit / package topics', 'Price / budget (USD)', 'Status', 'Order', 'Live URL'],
            ...items.map(i => [i.kind === 'package' ? (i.details?.name || i.package_code) : i.domain, i.kind === 'ours' ? 'Our site' : i.kind === 'package' ? 'Package' : 'Outreach', i.link_type, i.target_url, i.anchor,
                i.kind === 'package' ? (i.details?.headline || (i.details?.topics || []).join(' | ')) : i.link_type === 'NE' ? i.post_url : i.topic,
                i.kind === 'outreach' ? i.budget : i.price, ITEM_STATUS[i.status]?.[0] || i.status, i.order_ref || '', i.live_url || ''])];
        const blob = new Blob(['﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `link-plan-${p.client_domain}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
    };

    return (
        <div className="space-y-4">
            <SuggestedPlan role={role} p={p} data={data} busy={busy} running={running} cfg={cfg} onSuggest={onSuggest} act={act} onExplore={() => setExploring(true)} />
            {exploring && <ExplorePackages role={role} p={p} items={items} suggested={(data.plan_suggestion?.packages || []).map(k => k.code)} act={act} onClose={() => setExploring(false)} />}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <Stat label="Ready to order" value={count('planned')} />
                <Stat label="Needs outreach" value={count('to_outreach')} />
                <Stat label="With Outreach Team" value={count('in_outreach')} />
                <Stat label="Ordered" value={count('ordered')} />
                <Stat label="Link live" value={count('live')} />
            </div>

            <div className="premium-card overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="font-bold" style={strong}>Link plan</p>
                        <p className="text-xs mt-0.5" style={muted}>Our sites: <b style={strong}>{usd(ourTotal, 0)}</b> (blogger prices) · packages: <b style={strong}>{usd(pkgTotal, 0)}</b> · outreach budget: <b style={strong}>{usd(budgetTotal, 0)}</b> · add sites from <i>Link gap</i> or <i>Our sites</i>, or type domains below</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button onClick={() => setExploring(true)} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm inline-flex items-center gap-1.5"><Package size={14} />Explore packages</button>
                        <button onClick={exportCsv} disabled={!items.length} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm inline-flex items-center gap-1.5 disabled:opacity-50"><Download size={14} />Export CSV</button>
                        <button onClick={pushOutreach} disabled={!forOutreach.length || !!busy} className="premium-btn px-3 py-1.5 text-sm inline-flex items-center gap-1.5 border border-violet-200 text-violet-700 disabled:opacity-50">
                            {busy === 'outreach' ? <Loader2 size={14} className="animate-spin" /> : <Radar size={14} />}Send to Outreach ({forOutreach.length})
                        </button>
                        <button onClick={() => setOrdering('GP')} disabled={!forOrder('GP').length || !!busy} className="premium-btn premium-btn-primary px-3 py-1.5 text-sm inline-flex items-center gap-1.5 disabled:opacity-50"><ShoppingCart size={14} />Order GP ({forOrder('GP').length})</button>
                        <button onClick={() => setOrdering('NE')} disabled={!forOrder('NE').length || !!busy} className="premium-btn premium-btn-primary px-3 py-1.5 text-sm inline-flex items-center gap-1.5 disabled:opacity-50"><ShoppingCart size={14} />Order NE ({forOrder('NE').length})</button>
                    </div>
                </div>
                <datalist id={`targets-${p.id}`}>{targets.map(t => <option key={t.url} value={t.url} />)}</datalist>
                <div className="overflow-x-auto"><table className="w-full text-sm">
                    <thead style={{ background: 'var(--surface-muted)' }}><tr>
                        <Th><input type="checkbox" checked={items.length > 0 && sel.size === items.length} onChange={e => setSel(e.target.checked ? new Set(items.map(i => i.id)) : new Set())} /></Th>
                        <Th>Site</Th><Th>Type</Th><Th>Target page</Th><Th>Anchor</Th><Th>Topic / post</Th><Th>Price</Th><Th>Status</Th><Th />
                    </tr></thead>
                    <tbody>{!items.length ? <Empty cols={9}>The plan is empty – pick sites in <b>Link gap</b> or <b>Our sites</b></Empty>
                        : items.map(it => <PlanRow key={it.id} role={role} p={p} it={it} targets={targets} selected={sel.has(it.id)} onSelect={() => toggle(it.id)} act={act} />)}</tbody>
                </table></div>
                <div className="px-4 py-3 border-t border-[var(--border)] flex flex-wrap items-center gap-2">
                    <input value={manual} onChange={e => setManual(e.target.value)} onKeyDown={e => e.key === 'Enter' && addManual()} className="premium-input py-1.5 text-sm flex-1 min-w-[220px]" placeholder="Add sites by domain (comma separated) – ours are detected automatically" />
                    <button onClick={addManual} disabled={!manual.trim() || busy === 'add'} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm inline-flex items-center gap-1.5 disabled:opacity-50"><Plus size={14} />Add</button>
                </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] px-4 py-3 text-xs space-y-1" style={muted}>
                <p><b style={strong}>Needs outreach</b> → tick them, enter a max budget, “Send to Outreach”. They appear in <Link to={`/${role}/${role === 'admin' ? 'marketplace-outreach' : 'outreach-requests'}`} className="font-semibold underline">Outreach Requests</Link> – assign a member there. When approved, the site is added to Sites and here it turns “Ready to order”.</p>
                <p><b style={strong}>Ready to order</b> → tick them, “Order GP / NE” → a normal order is created and pushed to the team member, with the sites, target pages and anchors in the instructions. It turns “Link live” when the blogger’s link is completed.</p>
            </div>

            {ordering && <OrderModal role={role} p={p} linkType={ordering} items={forOrder(ordering)} act={act} onClose={() => setOrdering(null)} onDone={() => { setOrdering(null); setSel(new Set()); }} />}
        </div>
    );
}

const GP_PACKAGES = ['Basic Ahrefs Traffic 500 To 1000', 'Silver Ahrefs Traffic 1000 To 3000', 'Gold Ahrefs Traffic 3000 To 5000', 'Platinum Ahrefs Traffic 5000 To 10000', 'Enterprise Ahrefs Traffic 10000+'];
const NE_PACKAGES = ['Basic Ahrefs Ref-Domain Upto 400', 'Standard Ahrefs Ref-Domain 400 to 1000', 'Pro Min. Ahrefs Ref-Domain 1000+', 'Elite Ahrefs Ref-Domain 3000+'];

function OrderModal({ role, p, linkType, items, act, onClose, onDone }) {
    const [teams, setTeams] = useState([]);
    const [f, setF] = useState({ team_id: '', order_ref: '', order_package: '', category: '', fc: false, notes: '' });
    useEffect(() => { clientAnalyzerAPI.teams(role).then(d => setTeams(d.teams || [])).catch(() => setTeams([])); }, [role]);
    const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
    const total = items.reduce((a, i) => a + (i.price || 0), 0);
    const submit = async () => {
        const r = await act('order', () => clientAnalyzerAPI.createOrder(role, p.id, { ...f, link_type: linkType, item_ids: items.map(i => i.id) }));
        if (r) onDone();
    };
    return (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onMouseDown={onClose}>
            <div onMouseDown={e => e.stopPropagation()} className="w-full max-w-xl rounded-2xl shadow-2xl" style={{ background: 'var(--card-background)' }}>
                <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
                    <p className="text-lg font-bold flex items-center gap-2" style={strong}><ShoppingCart size={18} style={{ color: 'var(--primary-cyan)' }} />Create {linkType === 'NE' ? 'Niche Edit' : 'Guest Post'} order</p>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]"><X size={18} /></button>
                </div>
                <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
                    <div className="rounded-xl border border-[var(--border)] p-3 text-sm">
                        <p style={strong}><b>{items.length}</b> site{items.length > 1 ? 's' : ''} for <b>{p.client_name || p.name}</b> ({p.client_domain}) · ≈ <b>{usd(total, 0)}</b> blogger cost</p>
                        <p className="text-xs mt-1" style={muted}>{items.map(i => i.domain).join(', ')}</p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                        <div><label className="premium-label">Assign team <span className="text-red-400">*</span></label>
                            <select className="premium-input w-full" value={f.team_id} onChange={set('team_id')}><option value="">Select team member</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
                        <div><label className="premium-label">Order reference ID <span className="text-red-400">*</span></label>
                            <input className="premium-input w-full" value={f.order_ref} onChange={set('order_ref')} placeholder="e.g. DK120" /></div>
                        <div><label className="premium-label">Package level</label>
                            <select className="premium-input w-full" value={f.order_package} onChange={set('order_package')}><option value="">Select package</option>{(linkType === 'NE' ? NE_PACKAGES : GP_PACKAGES).map(o => <option key={o}>{o}</option>)}</select></div>
                        <div><label className="premium-label">Category</label>
                            <input className="premium-input w-full" value={f.category} onChange={set('category')} placeholder="e.g. Health and Fitness" /></div>
                    </div>
                    <label className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}><input type="checkbox" checked={f.fc} onChange={set('fc')} />Foreign currency (FC)</label>
                    <div><label className="premium-label">Extra instructions</label>
                        <textarea className="premium-input w-full min-h-[80px] text-sm" value={f.notes} onChange={set('notes')} placeholder="The sites, target pages and anchors are added automatically" /></div>
                </div>
                <div className="px-6 py-4 border-t border-[var(--border)] flex justify-end gap-2">
                    <button onClick={onClose} className="premium-btn px-4 py-2 border border-[var(--border)] text-sm">Cancel</button>
                    <button onClick={submit} disabled={!f.team_id || !f.order_ref.trim()} className="premium-btn premium-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5 disabled:opacity-60"><Send size={14} />Create & push to team</button>
                </div>
            </div>
        </div>
    );
}

// ─── Edit project ───────────────────────────────────────────────────
function EditProject({ role, p, cfg, onClose, onSaved }) {
    const { showSuccess, showError } = useToast();
    const [f, setF] = useState({ name: p.name, client_name: p.client_name, country: p.country, keywords: (p.keywords || []).join(', '), competitors: (p.competitors_manual || []).join(', '), notes: p.notes });
    const [busy, setBusy] = useState(false);
    const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }));
    const save = async () => {
        try { setBusy(true); const r = await clientAnalyzerAPI.update(role, p.id, f); showSuccess(r.message); onSaved(); }
        catch (err) { showError(errMsg(err, 'Could not save')); } finally { setBusy(false); }
    };
    return (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onMouseDown={onClose}>
            <div onMouseDown={e => e.stopPropagation()} className="w-full max-w-lg rounded-2xl shadow-2xl" style={{ background: 'var(--card-background)' }}>
                <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
                    <p className="text-lg font-bold" style={strong}>Edit project</p>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]"><X size={18} /></button>
                </div>
                <div className="px-6 py-5 space-y-4">
                    <div><label className="premium-label">Project name</label><input className="premium-input w-full" value={f.name} onChange={set('name')} /></div>
                    <div><label className="premium-label">Client name</label><input className="premium-input w-full" value={f.client_name} onChange={set('client_name')} /></div>
                    <div><label className="premium-label">Country (Google)</label>
                        <select className="premium-input w-full" value={f.country} onChange={set('country')}>{(cfg?.countries || []).map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
                    <div><label className="premium-label">Main keywords (up to 5)</label><input className="premium-input w-full" value={f.keywords} onChange={set('keywords')} placeholder="comma separated" /></div>
                    <div><label className="premium-label">Competitors (up to 5 – empty = find automatically)</label><input className="premium-input w-full" value={f.competitors} onChange={set('competitors')} placeholder="competitor1.com, competitor2.com" /></div>
                    <div><label className="premium-label">Notes</label><textarea className="premium-input w-full min-h-[70px] text-sm" value={f.notes} onChange={set('notes')} /></div>
                    <p className="text-xs" style={muted}>Country, keyword and competitor changes are used on the next Refresh.</p>
                </div>
                <div className="px-6 py-4 border-t border-[var(--border)] flex justify-end gap-2">
                    <button onClick={onClose} className="premium-btn px-4 py-2 border border-[var(--border)] text-sm">Cancel</button>
                    <button onClick={save} disabled={busy} className="premium-btn premium-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5 disabled:opacity-60">{busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}Save</button>
                </div>
            </div>
        </div>
    );
}
