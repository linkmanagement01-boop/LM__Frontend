import React, { useMemo, useState } from 'react';
import { Lightbulb, RefreshCw, Download, Loader2, ChevronDown, ChevronRight, CheckCircle2, XCircle, Search, Magnet, BookOpen, Layers, CalendarDays, Bot, FileSearch, Sparkles, KeyRound, FileWarning, Star } from 'lucide-react';
import { clientAnalyzerAPI } from '../lib/api';

/**
 * Content strategy v3 – the content-strategist skill's pillar plan & calendar (same tabs as its v3 sheet),
 * built from real data: existing content audit, cluster map with step progression, unique topics, monthly calendar
 * (H1 vs meta title + QA), keyword map, lead magnets, priority pages – plus AI visibility, research and methodology.
 */
const muted = { color: 'var(--text-muted)' };
const strong = { color: 'var(--text-primary)' };
const sec = { color: 'var(--text-secondary)' };
const n0 = (v) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 }));
const usd = (v, d = 2) => (v === null || v === undefined ? '—' : `$${Number(v).toFixed(d)}`);
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
const vol = (v) => (v === null || v === undefined ? <span className="text-xs" style={muted}>no tool data</span> : n0(v));
const kwv = (list) => (list || []).map(k => `${k.keyword} (${k.volume === null || k.volume === undefined ? 'no data' : n0(k.volume)})`).join('; ');
const FUNNEL_CLS = { TOFU: 'bg-emerald-50 text-emerald-700 border-emerald-200', MOFU: 'bg-amber-50 text-amber-700 border-amber-200', BOFU: 'bg-orange-50 text-orange-700 border-orange-200' };
const PRIO_CLS = { P1: 'bg-violet-600 text-white border-violet-600', P2: 'bg-violet-100 text-violet-700 border-violet-200', P3: 'bg-slate-100 text-slate-600 border-slate-200' };
const PRIORITY = { high: 'bg-rose-50 text-rose-700 border-rose-200', medium: 'bg-amber-50 text-amber-700 border-amber-200', low: 'bg-slate-100 text-slate-600 border-slate-200' };
const SIGNALS = [['tool_volume', 'Search volume'], ['people_also_ask', 'People Also Ask'], ['autocomplete_related', 'Related / suggest'], ['forum_threads', 'Forum threads'], ['paid_ads', 'Ads / CPC'], ['competitor_page', 'Competitor ranks'], ['ai_answers', 'AI Overview'], ['gsc_impressions', 'GSC (not provided)'], ['sales_support', 'Sales / support (n/a)']];

const Th = ({ children, className = '' }) => <th className={`px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap ${className}`} style={muted}>{children}</th>;
const Td = ({ children, className = '', ...rest }) => <td className={`px-3 py-2 align-top ${className}`} {...rest}>{children}</td>;
const Chip = ({ children, cls = '' }) => <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${cls}`}>{children}</span>;
const Card = ({ title, icon: Icon, children, right }) => (
    <div className="premium-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold flex items-center gap-2" style={strong}>{Icon && <Icon size={16} style={{ color: 'var(--primary-cyan)' }} />}{title}</p>{right}
        </div>
        {children}
    </div>
);
const Stat = ({ label, value, hint, tone }) => (
    <div className="rounded-xl border border-[var(--border)] p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>{label}</p>
        <p className={`text-xl font-bold mt-0.5 ${tone || ''}`} style={tone ? undefined : strong}>{value}</p>
        {hint && <p className="text-xs" style={muted}>{hint}</p>}
    </div>
);
const QA = ({ qa }) => (qa?.pass
    ? <span className="text-emerald-600 font-semibold inline-flex items-center gap-1 text-xs"><CheckCircle2 size={13} />PASS</span>
    : <span className="text-rose-600 font-semibold inline-flex items-center gap-1 text-xs"><XCircle size={13} />FAIL</span>);
const Scroll = ({ children, max = 'max-h-[640px]' }) => <div className={`overflow-auto ${max}`}>{children}</div>;

/** Settings shown with Build / Rebuild: posts per month + number of months */
export function BuildSettings({ value, onChange }) {
    return (
        <div className="flex flex-wrap items-center gap-2 text-sm" style={sec}>
            <label className="inline-flex items-center gap-1.5">Posts / month
                <input type="number" min={2} max={20} value={value.posts_per_month} onChange={e => onChange({ ...value, posts_per_month: e.target.value })} className="premium-input py-1 w-16 text-sm" />
            </label>
            <label className="inline-flex items-center gap-1.5">Months
                <input type="number" min={1} max={12} value={value.months} onChange={e => onChange({ ...value, months: e.target.value })} className="premium-input py-1 w-16 text-sm" />
            </label>
            <span className="text-xs" style={muted}>= {(parseInt(value.posts_per_month) || 0) * (parseInt(value.months) || 0)} posts</span>
            <input value={value.services || ''} onChange={e => onChange({ ...value, services: e.target.value })} placeholder="Client's services (optional, comma-separated)" title="Only these services get content. Empty = read from the client's site." className="premium-input py-1 w-72 text-sm" />
            <input value={value.exclude || ''} onChange={e => onChange({ ...value, exclude: e.target.value })} placeholder="Never write about (optional)" title="Topics / services the client does NOT offer" className="premium-input py-1 w-52 text-sm" />
        </div>
    );
}

/** One post row (calendar / cluster map), expandable */
function PostRow({ x, cols, showMonth = true }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <tr className={`border-t border-[var(--border)] cursor-pointer hover:bg-[var(--surface-muted)] ${x.qa?.pass ? '' : 'bg-rose-50'}`} onClick={() => setOpen(o => !o)}>
                <Td>{open ? <ChevronDown size={14} style={muted} /> : <ChevronRight size={14} style={muted} />}</Td>
                {showMonth && <Td className="text-xs whitespace-nowrap" style={muted}>{x.publish_date ? fmt(x.publish_date) : x.month}</Td>}
                <Td><p className="font-semibold" style={strong}>{x.h1}</p><p className="text-xs" style={muted}>Meta: {x.meta_title} <b>({x.qa?.chars})</b></p></Td>
                <Td style={sec}>{x.primary_keyword}<p className="text-[11px]" style={muted}>{x.tier}</p></Td>
                <Td className="whitespace-nowrap" style={strong}>{vol(x.volume)}</Td>
                <Td><QA qa={x.qa} /></Td>
                <Td><Chip cls={FUNNEL_CLS[x.funnel]}>{x.funnel}</Chip><p className="text-[11px] mt-1" style={muted}>{x.awareness}</p></Td>
                <Td><Chip cls={PRIO_CLS[x.priority]}>{x.priority}</Chip></Td>
                <Td className="text-xs" style={muted}>{x.pillar}{x.step ? <> · step {x.step}</> : null}</Td>
            </tr>
            {open && (
                <tr className="border-t border-[var(--border)]" style={{ background: 'var(--surface-muted)' }}>
                    <td colSpan={cols} className="px-5 py-4">
                        <div className="grid lg:grid-cols-3 gap-5 text-sm">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider mb-1" style={muted}>Secondary keywords</p>
                                <p style={sec}>{kwv(x.secondary_vol) || '—'}</p>
                                <p className="text-xs font-bold uppercase tracking-wider mt-3 mb-1" style={muted}>Sub-intents</p>
                                <ul className="list-disc pl-4 space-y-0.5" style={sec}>{(x.sub_intents || []).map((s, i) => <li key={i}>{s}</li>)}</ul>
                            </div>
                            <div>
                                <p className="text-xs" style={muted}><b>Format:</b> {x.format} · <b>Hook:</b> {x.hook}{x.kd !== null && x.kd !== undefined ? ` · KD ${x.kd}` : ''}</p>
                                <p className="text-xs mt-1" style={muted}><b>Landing / service page:</b> {x.landing_page || '—'}</p>
                                {x.internal_links?.length > 0 && <p className="text-xs mt-1" style={muted}><b>Internal links:</b> {x.internal_links.join(' · ')}</p>}
                                {(x.progression_role || x.why_unique) && <p className="text-xs mt-1" style={sec}>{x.progression_role || x.why_unique}</p>}
                                {x.notes && <p className="text-xs mt-1 text-amber-700">{x.notes}</p>}
                                <p className="text-xs font-bold uppercase tracking-wider mt-3 mb-1" style={muted}>Demand evidence ({x.des}/9)</p>
                                <div className="flex flex-wrap gap-1">{SIGNALS.map(([k, l]) => <Chip key={k} cls={x.des_signals?.[k] ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-slate-400 border-slate-200'}>{x.des_signals?.[k] ? '✓' : '·'} {l}</Chip>)}</div>
                            </div>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider mb-1" style={muted}>AI visibility</p>
                                {x.ai ? (<>
                                    <p className="font-semibold" style={strong}>“{x.ai.answer_target}”</p>
                                    <p className="mt-1 rounded-lg border border-[var(--border)] p-2 text-xs" style={{ ...sec, background: 'var(--card-background)' }}>{x.ai.answer_block} <span style={muted}>({x.ai.answer_words} words)</span></p>
                                    <p className="text-xs mt-1" style={muted}>Citable: {x.ai.citable_asset} · Schema: {x.ai.schema?.join(', ')}</p>
                                </>) : <p className="text-xs" style={muted}>{x.status === 'Reserve' ? 'Reserve topic – planned when it is scheduled' : '—'}</p>}
                            </div>
                        </div>
                    </td>
                </tr>
            )}
        </>
    );
}

const VIEWS = [
    ['overview', 'README', Lightbulb], ['audit', 'Existing content audit', FileSearch], ['clusters', 'Cluster map', Layers], ['unique', 'Unique topics', Star],
    ['calendar', 'Content calendar', CalendarDays], ['keywords', 'Keyword map', KeyRound], ['magnets', 'Lead magnets', Magnet], ['priority', 'Priority pages', FileWarning],
    ['ai', 'AI visibility', Bot], ['research', 'Research', Search], ['method', 'Methodology', BookOpen]
];

export function ContentStrategyV3({ role, p, c, running, busy, cfg, onBuild }) {
    const [view, setView] = useState('overview');
    const [funnel, setFunnel] = useState('');
    const [kwFilter, setKwFilter] = useState('');
    const [downloading, setDownloading] = useState(false);
    const [settings, setSettings] = useState({ posts_per_month: c.settings?.posts_per_month || 10, months: c.settings?.months || 6, services: c.settings?.services || '', exclude: c.settings?.exclude || '' });
    const st = c.stats || {};
    const d = c.dossier || {};
    const pages = c.pages || [];
    const sched = useMemo(() => pages.filter(x => x.status === 'Planned').sort((a, b) => (a.publish_date || '').localeCompare(b.publish_date || '')), [pages]);
    const reserve = pages.filter(x => x.status !== 'Planned');
    const stepNum = (s) => (/^local/i.test(s) ? 50 + (parseInt(String(s).replace(/\D/g, '')) || 1) : parseInt(s) || 99);

    const download = async () => {
        try {
            setDownloading(true);
            const blob = await clientAnalyzerAPI.contentXlsx(role, p.id);
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `content-strategy-${p.client_domain}.xlsx`;
            a.click();
            URL.revokeObjectURL(a.href);
        } catch { alert('Could not download the Excel – please try again'); } finally { setDownloading(false); }
    };
    const calHead = <thead className="sticky top-0 z-10" style={{ background: 'var(--surface-muted)' }}><tr><Th /><Th>Publish</Th><Th>H1 · meta title</Th><Th>Target keyword</Th><Th>Vol</Th><Th>Title QA</Th><Th>Funnel</Th><Th>Priority</Th><Th>Cluster</Th></tr></thead>;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs" style={muted}>{c.settings?.range} · {st.posts_per_month} posts / month · built {fmt(c.generated_at)} · cost {usd(c.cost, 3)}</p>
                <div className="flex flex-wrap items-center gap-2">
                    <BuildSettings value={settings} onChange={setSettings} />
                    <button onClick={() => onBuild(settings)} disabled={running || !!busy} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm inline-flex items-center gap-1.5 disabled:opacity-60"><RefreshCw size={14} />Rebuild (≈ {usd(cfg?.estimate?.content)})</button>
                    <button onClick={download} disabled={downloading} className="premium-btn premium-btn-primary px-3 py-1.5 text-sm inline-flex items-center gap-1.5 disabled:opacity-60">
                        {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}Download Excel
                    </button>
                </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
                {VIEWS.map(([k, l, Icon]) => (
                    <button key={k} onClick={() => setView(k)} className={`px-3 py-1.5 rounded-lg text-sm font-semibold border inline-flex items-center gap-1.5 ${view === k ? 'bg-[var(--primary-cyan)] text-white border-transparent' : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]'}`}>
                        <Icon size={14} />{l}
                    </button>
                ))}
            </div>

            {view === 'overview' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
                        <Stat label="Scheduled posts" value={st.scheduled} hint={`${st.reserve} reserve`} />
                        <Stat label="TOFU / MOFU / BOFU" value={`${st.funnel?.TOFU}/${st.funnel?.MOFU}/${st.funnel?.BOFU}`} />
                        <Stat label="Title QA" value={st.qa_fail ? `${st.qa_fail} fail` : 'All pass'} tone={st.qa_fail ? 'text-rose-600' : 'text-emerald-600'} />
                        <Stat label="Pillars" value={st.pillars} hint={`${st.unique_topics} unique topics`} />
                        <Stat label="Existing posts" value={st.audit_posts} hint={`${st.refreshes} to refresh`} />
                        <Stat label="Keywords mapped" value={st.keywords_mapped} hint={`${n0(st.keyword_volume_total)} searches/mo`} />
                        <Stat label="Priority pages" value={st.priority_pages} hint="needed by the plan" />
                        <Stat label="Demand modes" value={`A${st.demand_modes?.A} B${st.demand_modes?.B} C${st.demand_modes?.C}`} />
                    </div>
                    <Card title="Where the client stands" icon={Lightbulb}>
                        <div className="p-4 space-y-2 text-sm" style={sec}><p>{c.summary}</p>{c.positioning && <p><b style={strong}>Positioning: </b>{c.positioning}</p>}</div>
                    </Card>
                    <Card title="README – how this plan works" icon={BookOpen}>
                        <div className="divide-y divide-[var(--border)]">{(c.readme || []).map(([k, v]) => (
                            <div key={k} className="px-4 py-2.5 grid md:grid-cols-[220px_1fr] gap-2 text-sm"><b style={strong}>{k}</b><span style={sec}>{v}</span></div>))}</div>
                    </Card>
                    {c.site_changes?.length > 0 && (
                        <Card title="Changes needed on the client’s website" icon={Sparkles}>
                            <div className="overflow-x-auto"><table className="w-full text-sm">
                                <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Priority</Th><Th>Area</Th><Th>Problem</Th><Th>What to change</Th></tr></thead>
                                <tbody>{c.site_changes.map((s, i) => (<tr key={i} className="border-t border-[var(--border)]"><Td><Chip cls={`capitalize ${PRIORITY[s.priority]}`}>{s.priority}</Chip></Td><Td className="font-semibold whitespace-nowrap" style={strong}>{s.area}</Td><Td style={muted}>{s.issue}</Td><Td style={sec}>{s.fix}</Td></tr>))}</tbody>
                            </table></div>
                        </Card>
                    )}
                    {c.roadmap?.length > 0 && (
                        <Card title="Roadmap" icon={CalendarDays}>
                            <div className="p-4 grid md:grid-cols-2 xl:grid-cols-3 gap-3">{c.roadmap.map((r, i) => (
                                <div key={i} className="rounded-lg border border-[var(--border)] p-3"><p className="font-semibold text-sm" style={strong}>{r.period} – {r.focus}</p><ul className="list-disc pl-5 mt-1 text-sm space-y-0.5" style={sec}>{r.tasks.map((x, j) => <li key={j}>{x}</li>)}</ul></div>))}</div>
                        </Card>
                    )}
                    <div className="rounded-xl border border-violet-200 bg-violet-50 p-5 text-center">
                        <p className="font-bold text-violet-900">{c.cta?.headline}</p>
                        <p className="text-sm text-violet-800 mt-1 max-w-2xl mx-auto">{c.cta?.text}</p>
                        <p className="text-xs text-violet-700 mt-2">In the client report this ends with a “Book a call” button that opens the LinkBrain support chat.</p>
                    </div>
                </div>
            )}

            {view === 'audit' && (
                <Card title={`Existing content audit – ${(c.audit || []).length} posts from the client’s sitemap`} icon={FileSearch}>
                    {!(c.audit || []).length ? <p className="p-6 text-sm text-center" style={muted}>No blog posts were found in the client’s sitemap.</p> : (
                        <Scroll><table className="w-full text-sm">
                            <thead className="sticky top-0 z-10" style={{ background: 'var(--surface-muted)' }}><tr><Th>Title</Th><Th>Pillar</Th><Th>Action / flag</Th><Th>Refresh keyword</Th><Th>Vol</Th><Th>New meta title</Th><Th>Absorbs</Th><Th>Refresh</Th></tr></thead>
                            <tbody>{c.audit.map((a, i) => (
                                <tr key={i} className={`border-t border-[var(--border)] ${a.target_keyword ? 'bg-slate-50' : ''}`}>
                                    <Td><a href={a.url} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline" style={strong}>{a.title}</a><p className="text-[11px]" style={muted}>{a.month || ''}</p></Td>
                                    <Td className="text-xs" style={muted}>{a.pillar}</Td>
                                    <Td className="text-xs max-w-[320px]" style={sec}>{a.action || '—'}</Td>
                                    <Td className="text-xs" style={strong}>{a.target_keyword || '—'}</Td>
                                    <Td className="text-xs">{a.target_keyword ? vol(a.volume) : ''}</Td>
                                    <Td className="text-xs" style={sec}>{a.meta_title || '—'}{a.qa && !a.qa.pass ? <span className="text-rose-600 font-semibold"> (check)</span> : null}</Td>
                                    <Td className="text-xs max-w-[240px]" style={muted}>{kwv(a.absorbed_vol) || '—'}</Td>
                                    <Td className="text-xs whitespace-nowrap" style={muted}>{a.refresh_month || ''}</Td>
                                </tr>))}</tbody>
                        </table></Scroll>
                    )}
                </Card>
            )}

            {view === 'clusters' && (
                <div className="space-y-4">{(c.pillars || []).map(pl => {
                    const covered = (c.audit || []).filter(a => a.pillar === pl.name);
                    const posts = pages.filter(x => x.pillar === pl.name).sort((a, b) => stepNum(a.step) - stepNum(b.step));
                    return (
                        <Card key={pl.name} title={pl.name} icon={Layers} right={<span className="text-xs" style={muted}>Hub: <b>{pl.hub}</b>{pl.hub_exists ? '' : ' (proposed)'} · mode {pl.demand_mode}</span>}>
                            {/* only NEW posts here – existing posts and their refreshes live in the Existing content audit */}
                            {covered.length > 0 && <p className="px-4 pt-3 text-xs" style={muted}>
                                Client already has <b>{covered.length}</b> post{covered.length === 1 ? '' : 's'} in this pillar ({covered.filter(a => a.target_keyword).length} to refresh) – not repeated below.{' '}
                                <button onClick={() => setView('audit')} className="underline font-semibold">See Existing content audit</button>
                            </p>}
                            <div className="overflow-x-auto"><table className="w-full text-sm">
                                <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Step</Th><Th>New post: H1 · meta title</Th><Th>Primary keyword</Th><Th>Vol</Th><Th>Funnel</Th><Th>Progression role</Th><Th>Priority</Th><Th>Scheduled</Th></tr></thead>
                                <tbody>
                                    {posts.map(x => (
                                        <tr key={x.n} className={`border-t border-[var(--border)] ${x.qa?.pass ? '' : 'bg-rose-50'}`}>
                                            <Td><Chip cls={/^local/i.test(x.step) ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-violet-50 text-violet-700 border-violet-200'}>{x.step}</Chip></Td>
                                            <Td><p className="font-semibold" style={strong}>{x.h1}</p><p className="text-xs" style={muted}>Meta: {x.meta_title} ({x.qa?.chars})</p></Td>
                                            <Td style={sec}>{x.primary_keyword}</Td><Td>{vol(x.volume)}</Td>
                                            <Td><Chip cls={FUNNEL_CLS[x.funnel]}>{x.funnel}</Chip></Td>
                                            <Td className="text-xs max-w-[280px]" style={muted}>{x.progression_role}</Td>
                                            <Td><Chip cls={PRIO_CLS[x.priority]}>{x.priority}</Chip></Td>
                                            <Td className="text-xs whitespace-nowrap" style={muted}>{x.month}</Td>
                                        </tr>))}
                                </tbody>
                            </table></div>
                        </Card>
                    );
                })}</div>
            )}

            {view === 'unique' && (
                <Card title="Unique keyword topics – low competition, outside the pillars" icon={Star}>
                    <div className="overflow-x-auto"><table className="w-full text-sm">
                        <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>H1 · meta title</Th><Th>Primary keyword</Th><Th>Vol</Th><Th>KD</Th><Th>Funnel</Th><Th>Why it’s unique</Th><Th>Priority</Th><Th>Scheduled</Th></tr></thead>
                        <tbody>{pages.filter(x => x.type === 'unique').map(x => (
                            <tr key={x.n} className="border-t border-[var(--border)]">
                                <Td><p className="font-semibold" style={strong}>{x.h1}</p><p className="text-xs" style={muted}>Meta: {x.meta_title}</p></Td>
                                <Td style={sec}>{x.primary_keyword}</Td><Td>{vol(x.volume)}</Td><Td style={muted}>{x.kd ?? '–'}</Td>
                                <Td><Chip cls={FUNNEL_CLS[x.funnel]}>{x.funnel}</Chip></Td><Td className="text-xs max-w-[320px]" style={sec}>{x.why_unique}</Td>
                                <Td><Chip cls={PRIO_CLS[x.priority]}>{x.priority}</Chip></Td><Td className="text-xs" style={muted}>{x.month}</Td>
                            </tr>))}</tbody>
                    </table></div>
                </Card>
            )}

            {view === 'calendar' && (
                <Card title={`Content calendar – ${sched.length} posts, ${st.posts_per_month} per month`} icon={CalendarDays} right={
                    <div className="flex gap-1">{['', 'TOFU', 'MOFU', 'BOFU'].map(f => (
                        <button key={f || 'all'} onClick={() => setFunnel(f)} className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${funnel === f ? 'bg-[var(--primary-cyan)] text-white border-transparent' : 'border-[var(--border)] text-[var(--text-secondary)]'}`}>{f || 'All'}</button>))}</div>}>
                    <p className="px-4 pt-3 text-xs" style={muted}>H1 = reader-facing title · meta title must carry the keyword in the first 5 words, ≤ 60 characters (checked by code). Volume is real Google data – “no tool data” means none was found, never a guess. Click a post for secondary keywords, sub-intents, evidence and its AI answer.</p>
                    <Scroll max="max-h-[760px]"><table className="w-full text-sm">
                        {calHead}
                        <tbody>
                            {(st.months || []).map(m => {
                                const list = sched.filter(x => x.month === m && (!funnel || x.funnel === funnel));
                                if (!list.length) return null;
                                return (
                                    <React.Fragment key={m}>
                                        <tr><td colSpan={9} className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white" style={{ background: '#1F3864' }}>{m} – {sched.filter(x => x.month === m).length} posts</td></tr>
                                        {list.map(x => <PostRow key={x.n} x={x} cols={9} />)}
                                    </React.Fragment>
                                );
                            })}
                            {reserve.length > 0 && (
                                <>
                                    <tr><td colSpan={9} className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white" style={{ background: '#475569' }}>Reserve – {reserve.length} topics</td></tr>
                                    {reserve.filter(x => !funnel || x.funnel === funnel).map(x => <PostRow key={x.n} x={x} cols={9} />)}
                                </>
                            )}
                        </tbody>
                    </table></Scroll>
                </Card>
            )}

            {view === 'keywords' && (
                <Card title={`Keyword map – ${(c.keyword_map || []).length} keywords, each on exactly one page`} icon={KeyRound} right={
                    <input value={kwFilter} onChange={e => setKwFilter(e.target.value)} placeholder="Filter keywords…" className="premium-input py-1 text-sm w-56" />}>
                    <Scroll><table className="w-full text-sm">
                        <thead className="sticky top-0 z-10" style={{ background: 'var(--surface-muted)' }}><tr><Th>Keyword</Th><Th>Volume</Th><Th>KD</Th><Th>Role</Th><Th>Assigned page</Th><Th>Page type</Th><Th>Pillar</Th><Th>Month</Th></tr></thead>
                        <tbody>{(c.keyword_map || []).filter(k => !kwFilter || k.keyword.includes(kwFilter.toLowerCase())).map((k, i) => (
                            <tr key={i} className="border-t border-[var(--border)]">
                                <Td style={strong}>{k.keyword}</Td><Td>{vol(k.volume)}</Td><Td style={muted}>{k.kd ?? ''}</Td>
                                <Td><Chip cls={k.role === 'Primary' ? 'bg-violet-50 text-violet-700 border-violet-200' : 'bg-slate-50 text-slate-600 border-slate-200'}>{k.role}</Chip></Td>
                                <Td className="text-xs" style={sec}>{k.page}</Td><Td className="text-xs" style={muted}>{k.page_type}</Td><Td className="text-xs" style={muted}>{k.cluster}</Td><Td className="text-xs whitespace-nowrap" style={muted}>{k.month}</Td>
                            </tr>))}</tbody>
                    </table></Scroll>
                </Card>
            )}

            {view === 'magnets' && (
                <div className="space-y-4">
                    {c.lead_magnets?.primary && (
                        <Card title="Primary BOFU lead magnet" icon={Magnet}>
                            <div className="p-4 text-sm space-y-1.5" style={sec}>
                                <p className="text-lg font-bold" style={strong}>{c.lead_magnets.primary.title}</p>
                                <p><b style={strong}>Type:</b> {c.lead_magnets.primary.type} · <b style={strong}>Stage:</b> {c.lead_magnets.primary.stage} · <b style={strong}>Role:</b> {c.lead_magnets.primary.funnel_role}</p>
                                <p><b style={strong}>Placement:</b> {c.lead_magnets.primary.placement}</p>
                                <ol className="list-decimal pl-5">{c.lead_magnets.primary.contents.map((x, i) => <li key={i}>{x}</li>)}</ol>
                                <p><b style={strong}>Why:</b> {c.lead_magnets.primary.why}</p>
                            </div>
                        </Card>
                    )}
                    <div className="grid xl:grid-cols-3 gap-4">{(c.lead_magnets?.secondary || []).map((s, i) => (
                        <Card key={i} title={`MOFU touchpoint ${i + 1}`}>
                            <div className="p-4 text-sm space-y-1" style={sec}>
                                <p className="font-bold" style={strong}>{s.title}</p>
                                <p className="text-xs" style={muted}>{s.type} · attaches to: {s.attaches_to}</p>
                                <ul className="list-disc pl-5">{s.contents.map((x, j) => <li key={j}>{x}</li>)}</ul>
                            </div>
                        </Card>))}</div>
                </div>
            )}

            {view === 'priority' && (
                <Card title="Priority pages – pages the plan links to that don’t exist yet" icon={FileWarning}>
                    <div className="overflow-x-auto"><table className="w-full text-sm">
                        <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Needed by</Th><Th>Page</Th><Th>URL</Th><Th>Type</Th><Th>Target keyword</Th><Th>Meta title</Th><Th>Why / dependency</Th><Th>Status</Th></tr></thead>
                        <tbody>{(c.priority_pages || []).map((x, i) => (
                            <tr key={i} className="border-t border-[var(--border)]">
                                <Td className="whitespace-nowrap font-semibold" style={strong}>{x.needed_by}</Td><Td style={strong}>{x.page}</Td><Td className="text-xs" style={muted}>{x.url}</Td>
                                <Td className="text-xs" style={muted}>{x.type}</Td><Td className="text-xs" style={sec}>{x.target_keyword || '—'}{x.target_keyword ? <span style={muted}> ({x.volume ?? 'no tool data'})</span> : null}</Td>
                                <Td className="text-xs" style={sec}>{x.meta_title} <span style={muted}>({x.chars})</span></Td><Td className="text-xs max-w-[320px]" style={sec}>{x.why}</Td><Td><Chip cls={x.status === 'New' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-sky-50 text-sky-700 border-sky-200'}>{x.status}</Chip></Td>
                            </tr>))}</tbody>
                    </table></div>
                </Card>
            )}

            {view === 'ai' && (
                <Card title="AI visibility plan – to be cited by AI Overviews, ChatGPT, Perplexity, Gemini" icon={Bot}>
                    <div className="divide-y divide-[var(--border)]">{sched.map(x => (
                        <div key={x.n} className="p-4 grid lg:grid-cols-[1fr_1.4fr] gap-4 text-sm">
                            <div>
                                <p className="font-semibold" style={strong}>{x.h1}</p>
                                <p className="mt-1" style={sec}>Answer target: <b>“{x.ai?.answer_target}”</b></p>
                                {x.ai?.variants?.length > 0 && <p className="text-xs mt-1" style={muted}>Also asked as: {x.ai.variants.join(' · ')}</p>}
                                <p className="text-xs mt-1" style={muted}>AI Overview today: {x.serp_checked ? (x.currently_cited?.length ? x.currently_cited.join(', ') : 'none shown') : 'not checked'}</p>
                            </div>
                            <div>
                                <p className="rounded-lg border border-[var(--border)] p-2.5" style={sec}>{x.ai?.answer_block} <span className="text-xs" style={muted}>({x.ai?.answer_words} words)</span></p>
                                <p className="text-xs mt-1.5" style={muted}><b>Citable asset:</b> {x.ai?.citable_asset} · <b>H2s:</b> {x.ai?.h2s?.join(' · ')}</p>
                                <p className="text-xs mt-0.5" style={muted}><b>Schema:</b> {x.ai?.schema?.join(', ')} · <b>Off-site:</b> {x.ai?.offsite?.join(' · ')}</p>
                            </div>
                        </div>))}</div>
                </Card>
            )}

            {view === 'research' && (
                <div className="space-y-4">
                    <Card title="SERP & AI reality check (live Google)" icon={Search}>
                        <div className="overflow-x-auto"><table className="w-full text-sm">
                            <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Query</Th><Th>AI Overview</Th><Th>Cited in AI Overview</Th><Th>Top 5</Th><Th>Format · gap</Th></tr></thead>
                            <tbody>{(d.serp_findings || []).map(s => (
                                <tr key={s.query} className="border-t border-[var(--border)]">
                                    <Td className="font-semibold" style={strong}>{s.query}</Td><Td>{s.ai_overview ? <span className="text-emerald-600 font-semibold">Yes</span> : <span style={muted}>No</span>}</Td>
                                    <Td className="text-xs" style={sec}>{s.aio_cited?.join(', ') || '—'}</Td><Td className="text-xs" style={muted}>{(s.top5 || []).map((h, i) => `${h} (${s.top5_types?.[i]})`).join(', ')}</Td>
                                    <Td className="text-xs" style={sec}>{s.format}{s.gap ? ` – ${s.gap}` : ''}</Td>
                                </tr>))}</tbody>
                        </table></div>
                    </Card>
                    <div className="grid xl:grid-cols-2 gap-4">
                        <Card title="Buying journey"><div className="p-4 space-y-2">{(d.buying_journey || []).map((b, i) => <div key={i} className="text-sm"><b style={strong}>{b.stage}:</b> <span style={sec}>searches “{b.search}” · needs {b.need} · objection: {b.objection}</span></div>)}</div></Card>
                        <Card title="Pain language (customer → industry)"><div className="p-4 space-y-1">{(d.pain_language || []).map((x, i) => <p key={i} className="text-sm" style={sec}>“{x.customer}” → <span style={muted}>{x.industry}</span></p>)}</div></Card>
                        <Card title="Competitor gap"><div className="p-4 space-y-2">{(d.competitor_gap || []).map((x, i) => <div key={i} className="text-sm"><b style={strong}>{x.competitor}</b><p style={sec}>Owns: {x.owns} · Thin: {x.thin} · Missing: {x.missing}</p><p className="text-emerald-700">Opportunity: {x.opportunity}</p></div>)}</div></Card>
                        <Card title={`Entity map – ${d.entity_map?.central || ''}`}>
                            <div className="p-4 flex flex-wrap gap-1.5">{(d.entity_map?.connected || []).map((e, i) => <Chip key={i} cls={e.covered === 'yes' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : e.covered === 'partly' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-rose-50 text-rose-700 border-rose-200'}>{e.entity}</Chip>)}</div>
                        </Card>
                        <Card title={`People Also Ask (${d.paa?.length || 0})`}><ul className="p-4 list-disc pl-8 text-sm space-y-0.5 max-h-72 overflow-y-auto" style={sec}>{(d.paa || []).map((q, i) => <li key={i}>{q}</li>)}</ul></Card>
                        <Card title={`Reddit / Quora threads (${d.forum_threads?.length || 0})`}><ul className="p-4 list-disc pl-8 text-sm space-y-0.5 max-h-72 overflow-y-auto" style={sec}>{(d.forum_threads || []).map((f, i) => <li key={i}><span style={muted}>[{f.site}]</span> {f.title}</li>)}</ul></Card>
                    </div>
                </div>
            )}

            {view === 'method' && (
                <div className="grid xl:grid-cols-2 gap-4">
                    {[['Data sources used', c.methodology?.data_sources], ['Verified', c.methodology?.verified], ['Assumed', c.methodology?.assumed], ['Measurement plan', c.methodology?.measurement], ['Review triggers', c.methodology?.review_triggers], ['Limitations', c.methodology?.limitations]].map(([title, list]) => (
                        <Card key={title} title={title} icon={BookOpen}><ul className="p-4 pl-8 list-disc text-sm space-y-1" style={sec}>{(list || []).map((x, i) => <li key={i}>{x}</li>)}</ul></Card>
                    ))}
                    <Card title="How priority was decided" icon={BookOpen}><p className="p-4 text-sm" style={sec}>{c.methodology?.priority_logic}</p></Card>
                    {c.methodology?.service_fit && (() => {
                        const sf = c.methodology.service_fit;
                        return (<>
                            <Card title={`Service fit – ${sf.removed?.length || 0} removed`} icon={BookOpen}>
                                <div className="p-4 text-sm space-y-2" style={sec}>
                                    <p><b>Client sells{sf.given_by_agency ? ' (given by you)' : ' (read from the site)'}:</b> {sf.offers?.join(', ') || '—'}</p>
                                    {sf.not_offered?.length > 0 && <p><b>Not offered – not planned:</b> {sf.not_offered.join(', ')}</p>}
                                    <Scroll max="max-h-[320px]"><ul className="pl-4 list-disc space-y-0.5 text-xs">{(sf.removed || []).map((r, i) => <li key={i}><b>{r.title || r.keyword}</b>{r.title ? ` (${r.keyword})` : ''} – <span style={muted}>{r.why}</span></li>)}</ul></Scroll>
                                </div>
                            </Card>
                            <Card title={`Already published – ${sf.already_published?.length || 0} new posts not needed`} icon={BookOpen}>
                                <Scroll max="max-h-[380px]"><ul className="p-4 pl-8 list-disc text-xs space-y-1" style={sec}>{(sf.already_published || []).map((r, i) => <li key={i}><b>{r.new_title}</b> ({r.keyword}) → refresh of “{r.existing}”</li>)}</ul></Scroll>
                            </Card>
                            {sf.merged_same_topic?.length > 0 && (
                                <Card title={`Same topic – ${sf.merged_same_topic.length} posts merged`} icon={BookOpen}>
                                    <Scroll max="max-h-[320px]"><ul className="p-4 pl-8 list-disc text-xs space-y-1" style={sec}>{sf.merged_same_topic.map((r, i) => <li key={i}>“{r.merged}” → merged into <b>“{r.kept}”</b></li>)}</ul></Scroll>
                                </Card>
                            )}
                            {sf.no_real_search?.length > 0 && (
                                <Card title={`No real searches – ${sf.no_real_search.length} AI keyword ideas fixed or dropped`} icon={BookOpen}>
                                    <Scroll max="max-h-[320px]"><ul className="p-4 pl-8 list-disc text-xs space-y-1" style={sec}>{sf.no_real_search.map((r, i) => <li key={i}><b>{r.title}</b> – “{r.keyword}” {r.replaced_by ? <>→ now targets “{r.replaced_by}”</> : <span className="text-rose-600">dropped (no real search)</span>}</li>)}</ul></Scroll>
                                </Card>
                            )}
                        </>);
                    })()}
                </div>
            )}
        </div>
    );
}

export default ContentStrategyV3;
