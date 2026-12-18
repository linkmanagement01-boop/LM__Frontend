import React, { useMemo, useState } from 'react';
import { Lightbulb, RefreshCw, Download, Loader2, ChevronDown, ChevronRight, CheckCircle2, XCircle, Sparkles, Search, Magnet, BookOpen, Layers, CalendarDays, Bot } from 'lucide-react';
import { clientAnalyzerAPI } from '../lib/api';

/**
 * Content strategy v2 – the content-strategist skill's output, built from real data (utils/contentStrategy.js):
 * research dossier, clusters, content calendar with the title QA columns, Demand Evidence Score + real volume,
 * AI visibility plan per page, lead magnets, methodology, plus our extras (website changes, roadmap, CTA).
 */
const muted = { color: 'var(--text-muted)' };
const strong = { color: 'var(--text-primary)' };
const sec = { color: 'var(--text-secondary)' };
const n0 = (v) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 }));
const usd = (v, d = 2) => (v === null || v === undefined ? '—' : `$${Number(v).toFixed(d)}`);
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
const FUNNEL_CLS = { TOFU: 'bg-emerald-50 text-emerald-700 border-emerald-200', MOFU: 'bg-amber-50 text-amber-700 border-amber-200', BOFU: 'bg-orange-50 text-orange-700 border-orange-200' };
const PRIO_CLS = { P1: 'bg-violet-600 text-white', P2: 'bg-violet-100 text-violet-700', P3: 'bg-slate-100 text-slate-600' };
const PRIORITY = { high: 'bg-rose-50 text-rose-700 border-rose-200', medium: 'bg-amber-50 text-amber-700 border-amber-200', low: 'bg-slate-100 text-slate-600 border-slate-200' };
const SIGNALS = [['tool_volume', 'Search volume'], ['people_also_ask', 'People Also Ask'], ['autocomplete_related', 'Related / suggest'], ['forum_threads', 'Forum threads'], ['paid_ads', 'Ads / CPC'], ['competitor_page', 'Competitor ranks'], ['ai_answers', 'AI Overview'], ['gsc_impressions', 'GSC (not provided)'], ['sales_support', 'Sales / support (n/a)']];

const Th = ({ children, className = '' }) => <th className={`px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap ${className}`} style={muted}>{children}</th>;
const Td = ({ children, className = '', ...rest }) => <td className={`px-3 py-2.5 align-top ${className}`} {...rest}>{children}</td>;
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

/** One row of the calendar, expandable to the full page plan */
function PageRow({ p }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <tr className={`border-t border-[var(--border)] cursor-pointer hover:bg-[var(--surface-muted)] ${p.qa?.pass ? '' : 'bg-rose-50'}`} onClick={() => setOpen(o => !o)}>
                <Td>{open ? <ChevronDown size={14} style={muted} /> : <ChevronRight size={14} style={muted} />}</Td>
                <Td><Chip cls={PRIO_CLS[p.priority]}>{p.priority}</Chip></Td>
                <Td><p className="font-semibold" style={strong}>{p.title}</p><p className="text-xs" style={muted}>{p.role === 'Pillar' ? <b className="text-violet-600">Pillar · </b> : null}{p.cluster}</p></Td>
                <Td style={sec}>{p.primary_keyword}</Td>
                <Td className="whitespace-nowrap" style={strong}>{p.volume === null || p.volume === undefined ? <span className="text-xs" style={muted}>no tool data</span> : n0(p.volume)}</Td>
                <Td><span className={`font-bold ${p.des >= 6 ? 'text-emerald-600' : p.des >= 3 ? 'text-amber-600' : 'text-rose-600'}`}>{p.des}</span><span className="text-xs" style={muted}>/9</span></Td>
                <Td><Chip cls={FUNNEL_CLS[p.funnel]}>{p.funnel}</Chip><p className="text-xs mt-1" style={muted}>{p.awareness}</p></Td>
                <Td className="whitespace-nowrap text-xs">
                    {p.qa?.pass ? <span className="text-emerald-600 font-semibold inline-flex items-center gap-1"><CheckCircle2 size={13} />PASS</span> : <span className="text-rose-600 font-semibold inline-flex items-center gap-1"><XCircle size={13} />FAIL</span>}
                    <p style={muted}>{p.qa?.chars} chars</p>
                </Td>
                <Td className="text-xs whitespace-nowrap" style={muted}>Month {p.month}</Td>
            </tr>
            {open && (
                <tr className="border-t border-[var(--border)]" style={{ background: 'var(--surface-muted)' }}>
                    <td colSpan={9} className="px-5 py-4">
                        <div className="grid lg:grid-cols-3 gap-5 text-sm">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider mb-1" style={muted}>Sub-intents ({p.sub_intents?.length || 0})</p>
                                <ul className="list-disc pl-4 space-y-0.5" style={sec}>{(p.sub_intents || []).map((s, i) => <li key={i}>{s}</li>)}</ul>
                                {p.entities?.length > 0 && <><p className="text-xs font-bold uppercase tracking-wider mt-3 mb-1" style={muted}>Entities</p><p style={sec}>{p.entities.join(' · ')}</p></>}
                                {p.zero_volume_variants?.length > 0 && <><p className="text-xs font-bold uppercase tracking-wider mt-3 mb-1" style={muted}>Zero-volume variants absorbed</p><p style={sec}>{p.zero_volume_variants.join(' · ')}</p></>}
                            </div>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider mb-1" style={muted}>Demand evidence ({p.des}/9)</p>
                                <div className="flex flex-wrap gap-1">{SIGNALS.map(([k, l]) => <Chip key={k} cls={p.des_signals?.[k] ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-slate-400 border-slate-200'}>{p.des_signals?.[k] ? '✓' : '·'} {l}</Chip>)}</div>
                                <p className="text-xs mt-2" style={muted}>{p.format} · hook: {p.hook}{p.kd !== null && p.kd !== undefined ? ` · difficulty ${p.kd}` : ''}</p>
                                {p.links_to?.length > 0 && <p className="text-xs mt-1" style={muted}>Links to: {p.links_to.join(' · ')}</p>}
                                {p.notes && <p className="text-xs mt-1 text-amber-700">{p.notes}</p>}
                            </div>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider mb-1" style={muted}>AI visibility</p>
                                {p.ai ? (<>
                                    <p className="font-semibold" style={strong}>“{p.ai.answer_target}”</p>
                                    <p className="mt-1 rounded-lg border border-[var(--border)] p-2 text-xs" style={{ ...sec, background: 'var(--card-background)' }}>{p.ai.answer_block} <span style={muted}>({p.ai.answer_words} words)</span></p>
                                    <p className="text-xs mt-1" style={muted}>Citable: {p.ai.citable_asset} · Schema: {p.ai.schema?.join(', ')}</p>
                                    <p className="text-xs mt-1" style={muted}>AI Overview today: {p.serp_checked ? (p.currently_cited?.length ? p.currently_cited.join(', ') : 'no AI Overview') : 'not checked'}</p>
                                </>) : <p style={muted}>—</p>}
                            </div>
                        </div>
                    </td>
                </tr>
            )}
        </>
    );
}

const VIEWS = [['overview', 'Overview', Lightbulb], ['calendar', 'Content calendar', CalendarDays], ['clusters', 'Clusters', Layers], ['ai', 'AI visibility', Bot], ['research', 'Research', Search], ['magnets', 'Lead magnets', Magnet], ['method', 'Methodology', BookOpen]];

export function ContentStrategyV2({ role, p, c, running, busy, cfg, onBuild }) {
    const [view, setView] = useState('overview');
    const [funnel, setFunnel] = useState('');
    const [downloading, setDownloading] = useState(false);
    const st = c.stats || {};
    const d = c.dossier || {};
    const pages = useMemo(() => {
        const pr = { P1: 1, P2: 2, P3: 3 };
        return [...(c.pages || [])].sort((a, b) => pr[a.priority] - pr[b.priority] || a.month - b.month || (b.des - a.des));
    }, [c.pages]);
    const shown = pages.filter(x => !funnel || x.funnel === funnel);

    const download = async () => {
        try {
            setDownloading(true);
            const blob = await clientAnalyzerAPI.contentXlsx(role, p.id);
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `content-strategy-${p.client_domain}.xlsx`;
            a.click();
            URL.revokeObjectURL(a.href);
        } catch (e) { alert('Could not download the Excel – please try again'); } finally { setDownloading(false); }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs" style={muted}>Built {fmt(c.generated_at)} with the content-strategist method + real data · cost {usd(c.cost, 3)}</p>
                <div className="flex gap-2">
                    <button onClick={download} disabled={downloading} className="premium-btn premium-btn-primary px-3 py-1.5 text-sm inline-flex items-center gap-1.5 disabled:opacity-60">
                        {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}Download Excel (6 tabs)
                    </button>
                    <button onClick={onBuild} disabled={running || !!busy} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm inline-flex items-center gap-1.5 disabled:opacity-60"><RefreshCw size={14} />Rebuild (≈ {usd(cfg?.estimate?.content)})</button>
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
                        <Stat label="Pages" value={st.pages} hint={`${st.clusters} clusters`} />
                        <Stat label="TOFU / MOFU / BOFU" value={`${st.funnel?.TOFU}/${st.funnel?.MOFU}/${st.funnel?.BOFU}`} hint={`${st.funnel_pct?.TOFU}% / ${st.funnel_pct?.MOFU}% / ${st.funnel_pct?.BOFU}%`} />
                        <Stat label="Title QA" value={st.qa_fail ? `${st.qa_fail} fail` : 'All pass'} tone={st.qa_fail ? 'text-rose-600' : 'text-emerald-600'} />
                        <Stat label="Real volume" value={st.with_volume} hint="pages with tool volume" />
                        <Stat label="DES strong" value={st.des_strong} hint="score 6–9" />
                        <Stat label="DES valid" value={st.des_valid} hint="score 3–5" />
                        <Stat label="Product-Aware" value={st.product_aware} hint="review / vs / pricing" />
                        <Stat label="Demand modes" value={`A${st.demand_modes?.A} B${st.demand_modes?.B} C${st.demand_modes?.C}`} />
                    </div>
                    <Card title="Where the client stands" icon={Lightbulb}>
                        <div className="p-4 space-y-2 text-sm" style={sec}>
                            <p>{c.summary}</p>
                            {c.positioning && <p><b style={strong}>Positioning: </b>{c.positioning}</p>}
                        </div>
                    </Card>
                    <Card title="Clusters" icon={Layers}>
                        <div className="overflow-x-auto"><table className="w-full text-sm">
                            <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Cluster</Th><Th>Type</Th><Th>Demand mode</Th><Th>Pages</Th><Th>Why</Th></tr></thead>
                            <tbody>{(c.clusters || []).map(cl => (
                                <tr key={cl.name} className="border-t border-[var(--border)]">
                                    <Td className="font-semibold" style={strong}>{cl.name}</Td><Td style={muted}>{cl.type}</Td>
                                    <Td><Chip cls="bg-violet-50 text-violet-700 border-violet-200">{cl.demand_mode === 'A' ? 'A · Capture' : cl.demand_mode === 'B' ? 'B · Discovery' : 'C · Creation'}</Chip></Td>
                                    <Td style={strong}>{(c.pages || []).filter(x => x.cluster === cl.name).length}</Td>
                                    <Td className="text-xs" style={sec}>{cl.reasoning}</Td>
                                </tr>))}</tbody>
                        </table></div>
                    </Card>
                    {c.site_changes?.length > 0 && (
                        <Card title="Changes needed on the client’s website" icon={Sparkles}>
                            <div className="overflow-x-auto"><table className="w-full text-sm">
                                <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Priority</Th><Th>Area</Th><Th>Problem</Th><Th>What to change</Th></tr></thead>
                                <tbody>{c.site_changes.map((s, i) => (
                                    <tr key={i} className="border-t border-[var(--border)]">
                                        <Td><Chip cls={`capitalize ${PRIORITY[s.priority]}`}>{s.priority}</Chip></Td>
                                        <Td className="font-semibold whitespace-nowrap" style={strong}>{s.area}</Td><Td style={muted}>{s.issue}</Td><Td style={sec}>{s.fix}</Td>
                                    </tr>))}</tbody>
                            </table></div>
                        </Card>
                    )}
                    <div className="grid xl:grid-cols-2 gap-4">
                        {c.roadmap?.length > 0 && (
                            <Card title="Roadmap" icon={CalendarDays}>
                                <div className="p-4 space-y-3">{c.roadmap.map((r, i) => (
                                    <div key={i} className="rounded-lg border border-[var(--border)] p-3">
                                        <p className="font-semibold text-sm" style={strong}>{r.period} – {r.focus}</p>
                                        <ul className="list-disc pl-5 mt-1 text-sm space-y-0.5" style={sec}>{r.tasks.map((t, j) => <li key={j}>{t}</li>)}</ul>
                                    </div>))}</div>
                            </Card>
                        )}
                        {c.competitor_insights?.length > 0 && (
                            <Card title="What competitors do well">
                                <div className="p-4 space-y-2">{c.competitor_insights.map((x, i) => <p key={i} className="text-sm" style={sec}><b style={strong}>{x.competitor}:</b> {x.insight}</p>)}</div>
                            </Card>
                        )}
                    </div>
                    <div className="rounded-xl border border-violet-200 bg-violet-50 p-5 text-center">
                        <p className="font-bold text-violet-900">{c.cta?.headline}</p>
                        <p className="text-sm text-violet-800 mt-1 max-w-2xl mx-auto">{c.cta?.text}</p>
                        <p className="text-xs text-violet-700 mt-2">In the client report this ends with a “Book a call” button that opens the LinkBrain support chat.</p>
                    </div>
                </div>
            )}

            {view === 'calendar' && (
                <Card title={`Content calendar – ${pages.length} pages`} icon={CalendarDays} right={
                    <div className="flex gap-1">{['', 'TOFU', 'MOFU', 'BOFU'].map(f => (
                        <button key={f || 'all'} onClick={() => setFunnel(f)} className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${funnel === f ? 'bg-[var(--primary-cyan)] text-white border-transparent' : 'border-[var(--border)] text-[var(--text-secondary)]'}`}>{f || 'All'}</button>
                    ))}</div>}>
                    <p className="px-4 pt-3 text-xs" style={muted}>Click a page for its sub-intents, entities, demand evidence and AI answer. Volume is real Google data (DataForSEO) – “no tool data” means none was found, never a guess. DES = Demand Evidence Score, counted from real signals.</p>
                    <div className="overflow-x-auto"><table className="w-full text-sm">
                        <thead style={{ background: 'var(--surface-muted)' }}><tr><Th /><Th>Priority</Th><Th>Title</Th><Th>Primary keyword</Th><Th>Volume</Th><Th>DES</Th><Th>Funnel</Th><Th>Title QA</Th><Th>When</Th></tr></thead>
                        <tbody>{shown.map(x => <PageRow key={x.n} p={x} />)}</tbody>
                    </table></div>
                </Card>
            )}

            {view === 'clusters' && (
                <div className="grid xl:grid-cols-2 gap-4">
                    {(c.clusters || []).map(cl => {
                        const list = (c.pages || []).filter(x => x.cluster === cl.name).sort((a, b) => (a.role === 'Pillar' ? -1 : 1) - (b.role === 'Pillar' ? -1 : 1));
                        return (
                            <Card key={cl.name} title={cl.name} icon={Layers} right={<Chip cls="bg-violet-50 text-violet-700 border-violet-200">Mode {cl.demand_mode}</Chip>}>
                                <div className="p-4 space-y-2">
                                    {list.map(x => (
                                        <div key={x.n} className={`rounded-lg border p-2.5 ${x.role === 'Pillar' ? 'border-violet-300 bg-violet-50/50' : 'border-[var(--border)]'}`}>
                                            <p className="text-sm font-semibold" style={strong}>{x.role === 'Pillar' ? '★ ' : ''}{x.title}</p>
                                            <p className="text-xs" style={muted}>{x.primary_keyword} · {x.volume === null || x.volume === undefined ? 'no tool data' : `${n0(x.volume)}/mo`} · {x.funnel} · {x.awareness}</p>
                                            {x.links_to?.length > 0 && <p className="text-xs mt-0.5" style={muted}>→ links to: {x.links_to.join(' · ')}</p>}
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        );
                    })}
                </div>
            )}

            {view === 'ai' && (
                <Card title="AI visibility plan – to be cited by AI Overviews, ChatGPT, Perplexity, Gemini" icon={Bot}>
                    <div className="divide-y divide-[var(--border)]">{pages.map(x => (
                        <div key={x.n} className="p-4 grid lg:grid-cols-[1fr_1.4fr] gap-4 text-sm">
                            <div>
                                <p className="font-semibold" style={strong}>{x.title}</p>
                                <p className="mt-1" style={sec}>Answer target: <b>“{x.ai?.answer_target}”</b></p>
                                {x.ai?.variants?.length > 0 && <p className="text-xs mt-1" style={muted}>Also asked as: {x.ai.variants.join(' · ')}</p>}
                                <p className="text-xs mt-1" style={muted}>AI Overview today: {x.serp_checked ? (x.currently_cited?.length ? x.currently_cited.join(', ') : 'none shown') : 'not checked'}</p>
                            </div>
                            <div>
                                <p className="rounded-lg border border-[var(--border)] p-2.5" style={sec}>{x.ai?.answer_block} <span className="text-xs" style={muted}>({x.ai?.answer_words} words)</span></p>
                                <p className="text-xs mt-1.5" style={muted}><b>Citable asset:</b> {x.ai?.citable_asset}</p>
                                <p className="text-xs mt-0.5" style={muted}><b>H2s:</b> {x.ai?.h2s?.join(' · ')}</p>
                                <p className="text-xs mt-0.5" style={muted}><b>Schema:</b> {x.ai?.schema?.join(', ')} · <b>Off-site:</b> {x.ai?.offsite?.join(' · ')}</p>
                            </div>
                        </div>
                    ))}</div>
                </Card>
            )}

            {view === 'research' && (
                <div className="space-y-4">
                    <Card title="SERP & AI reality check (live Google)" icon={Search}>
                        <div className="overflow-x-auto"><table className="w-full text-sm">
                            <thead style={{ background: 'var(--surface-muted)' }}><tr><Th>Query</Th><Th>AI Overview</Th><Th>Cited in AI Overview</Th><Th>Top 5</Th><Th>Format · gap</Th></tr></thead>
                            <tbody>{(d.serp_findings || []).map(s => (
                                <tr key={s.query} className="border-t border-[var(--border)]">
                                    <Td className="font-semibold" style={strong}>{s.query}</Td>
                                    <Td>{s.ai_overview ? <span className="text-emerald-600 font-semibold">Yes</span> : <span style={muted}>No</span>}</Td>
                                    <Td className="text-xs" style={sec}>{s.aio_cited?.join(', ') || '—'}</Td>
                                    <Td className="text-xs" style={muted}>{(s.top5 || []).map((h, i) => `${h} (${s.top5_types?.[i]})`).join(', ')}</Td>
                                    <Td className="text-xs" style={sec}>{s.format}{s.gap ? ` – ${s.gap}` : ''}</Td>
                                </tr>))}</tbody>
                        </table></div>
                    </Card>
                    <div className="grid xl:grid-cols-2 gap-4">
                        <Card title="Buying journey">
                            <div className="p-4 space-y-2">{(d.buying_journey || []).map((b, i) => (
                                <div key={i} className="text-sm"><b style={strong}>{b.stage}:</b> <span style={sec}>searches “{b.search}” · needs {b.need} · objection: {b.objection}</span></div>))}</div>
                        </Card>
                        <Card title="Pain language (customer → industry)">
                            <div className="p-4 space-y-1">{(d.pain_language || []).map((x, i) => (
                                <p key={i} className="text-sm" style={sec}>“{x.customer}” → <span style={muted}>{x.industry}</span></p>))}</div>
                        </Card>
                        <Card title="Competitor gap">
                            <div className="p-4 space-y-2">{(d.competitor_gap || []).map((x, i) => (
                                <div key={i} className="text-sm"><b style={strong}>{x.competitor}</b><p style={sec}>Owns: {x.owns} · Thin: {x.thin} · Missing: {x.missing}</p><p className="text-emerald-700">Opportunity: {x.opportunity}</p></div>))}</div>
                        </Card>
                        <Card title={`Entity map – ${d.entity_map?.central || ''}`}>
                            <div className="p-4 flex flex-wrap gap-1.5">{(d.entity_map?.connected || []).map((e, i) => (
                                <Chip key={i} cls={e.covered === 'yes' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : e.covered === 'partly' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-rose-50 text-rose-700 border-rose-200'}>{e.entity}</Chip>))}</div>
                            <p className="px-4 pb-3 text-xs" style={muted}>Green = covered on the client’s site · amber = partly · red = missing</p>
                        </Card>
                        <Card title={`People Also Ask (${d.paa?.length || 0})`}>
                            <ul className="p-4 list-disc pl-8 text-sm space-y-0.5 max-h-72 overflow-y-auto" style={sec}>{(d.paa || []).map((q, i) => <li key={i}>{q}</li>)}</ul>
                        </Card>
                        <Card title={`Reddit / Quora threads (${d.forum_threads?.length || 0})`}>
                            <ul className="p-4 list-disc pl-8 text-sm space-y-0.5 max-h-72 overflow-y-auto" style={sec}>{(d.forum_threads || []).map((f, i) => <li key={i}><span style={muted}>[{f.site}]</span> {f.title}</li>)}</ul>
                        </Card>
                    </div>
                    <Card title={`Query landscape (${d.query_landscape?.length || 0})`}>
                        <div className="overflow-x-auto max-h-[420px]"><table className="w-full text-sm">
                            <thead className="sticky top-0" style={{ background: 'var(--surface-muted)' }}><tr><Th>Theme</Th><Th>Question / query</Th><Th>Source</Th><Th>Funnel</Th><Th>Awareness</Th></tr></thead>
                            <tbody>{(d.query_landscape || []).map((q, i) => (
                                <tr key={i} className="border-t border-[var(--border)]"><Td style={muted}>{q.theme}</Td><Td style={strong}>{q.query}</Td><Td className="text-xs" style={muted}>{q.source}</Td><Td><Chip cls={FUNNEL_CLS[q.funnel]}>{q.funnel}</Chip></Td><Td className="text-xs" style={muted}>{q.awareness}</Td></tr>))}</tbody>
                        </table></div>
                    </Card>
                </div>
            )}

            {view === 'magnets' && (
                <div className="space-y-4">
                    {c.lead_magnets?.primary && (
                        <Card title="Primary BOFU lead magnet" icon={Magnet}>
                            <div className="p-4 text-sm space-y-1.5" style={sec}>
                                <p className="text-lg font-bold" style={strong}>{c.lead_magnets.primary.title}</p>
                                <p><b style={strong}>Type:</b> {c.lead_magnets.primary.type} · <b style={strong}>Stage:</b> {c.lead_magnets.primary.stage}</p>
                                <p><b style={strong}>Placement:</b> {c.lead_magnets.primary.placement}</p>
                                <ul className="list-disc pl-5">{c.lead_magnets.primary.contents.map((x, i) => <li key={i}>{x}</li>)}</ul>
                                <p><b style={strong}>Why:</b> {c.lead_magnets.primary.why}</p>
                                <p><b style={strong}>AI citability:</b> {c.lead_magnets.primary.ai_citability}</p>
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

            {view === 'method' && (
                <div className="grid xl:grid-cols-2 gap-4">
                    {[['Data sources used', c.methodology?.data_sources], ['Verified', c.methodology?.verified], ['Assumed', c.methodology?.assumed], ['Measurement plan', c.methodology?.measurement], ['Review triggers', c.methodology?.review_triggers], ['Limitations', c.methodology?.limitations]].map(([title, list]) => (
                        <Card key={title} title={title} icon={BookOpen}>
                            <ul className="p-4 pl-8 list-disc text-sm space-y-1" style={sec}>{(list || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                        </Card>
                    ))}
                    <Card title="How priority was decided" icon={BookOpen}><p className="p-4 text-sm" style={sec}>{c.methodology?.priority_logic}</p></Card>
                </div>
            )}
        </div>
    );
}

export default ContentStrategyV2;
