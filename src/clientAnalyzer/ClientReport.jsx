import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { clientAnalyzerAPI } from '../lib/api';

/**
 * Client-facing report for a Client Analyzer project – opened by admin / manager in a new tab, then "Download PDF"
 * (the browser's print → Save as PDF). Shows the client's position, competitors, link gap, content strategy (TOFU / MOFU / BOFU),
 * the recommended link plan and a "Book a call" ending that opens the LinkBrain support chat.
 * Our sites' names and blogger prices are never shown here (only their metrics), unless the team ticks "Show site names".
 */
const n0 = (v) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 }));
const usd = (v) => (v === null || v === undefined ? '—' : `$${Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 })}`);
const short = (url) => { try { const u = new URL(url); return u.pathname === '/' ? u.hostname.replace(/^www\./, '') : u.pathname; } catch { return url || ''; } };
const today = () => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

const STAGES = [
    ['tofu', 'Top of funnel (TOFU)', 'Attract people who are learning about the problem', '#0284c7', '#f0f9ff'],
    ['mofu', 'Middle of funnel (MOFU)', 'Help people compare options – and choose you', '#7c3aed', '#f5f3ff'],
    ['bofu', 'Bottom of funnel (BOFU)', 'Turn ready-to-buy visitors into customers', '#059669', '#ecfdf5']
];

const css = `
.rp { --ink:#0f172a; --muted:#64748b; --line:#e2e8f0; --brand:#6d28d9; font-family: 'Inter', system-ui, -apple-system, Segoe UI, sans-serif; color: var(--ink); background:#f1f5f9; min-height:100vh; }
.rp-bar { position: sticky; top:0; z-index:5; background:#0f172a; color:#fff; padding:10px 20px; display:flex; gap:16px; align-items:center; justify-content:space-between; flex-wrap:wrap; font-size:14px; }
.rp-bar button { background:#7c3aed; color:#fff; border:0; border-radius:8px; padding:8px 16px; font-weight:600; cursor:pointer; }
.rp-bar label { display:flex; gap:6px; align-items:center; cursor:pointer; }
.rp-doc { max-width: 920px; margin: 24px auto; background:#fff; box-shadow: 0 4px 24px rgba(15,23,42,.08); border-radius: 12px; overflow:hidden; }
.rp-cover { background: linear-gradient(135deg,#4c1d95,#6d28d9 55%,#8b5cf6); color:#fff; padding: 48px 48px 40px; }
.rp-cover .brand { font-weight:800; letter-spacing:.02em; opacity:.9; }
.rp-cover h1 { font-size: 34px; line-height:1.15; margin: 28px 0 8px; font-weight:800; }
.rp-cover p { opacity:.85; margin:0; }
.rp-sec { padding: 32px 48px; border-top: 1px solid var(--line); break-inside: avoid-page; }
.rp-sec h2 { font-size: 21px; margin: 0 0 4px; font-weight: 800; }
.rp-sec .lead { color: var(--muted); margin: 0 0 18px; font-size: 14px; }
.rp-grid { display:grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.rp-stat { border:1px solid var(--line); border-radius:10px; padding:14px; }
.rp-stat b { display:block; font-size: 24px; }
.rp-stat span { font-size: 11px; text-transform: uppercase; letter-spacing:.06em; color: var(--muted); font-weight:700; }
.rp table { width:100%; border-collapse: collapse; font-size: 13px; }
.rp th { text-align:left; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); padding: 8px 10px; background:#f8fafc; border-bottom:1px solid var(--line); }
.rp td { padding: 9px 10px; border-bottom: 1px solid var(--line); vertical-align: top; }
.rp tr.me td { background:#f5f3ff; font-weight:700; }
.rp-callout { border-radius:10px; padding:14px 16px; background:#f8fafc; border:1px solid var(--line); font-size:14px; line-height:1.55; }
.rp-stage { border-radius: 12px; padding: 16px 18px; margin-bottom: 14px; break-inside: avoid; }
.rp-stage h3 { margin: 0; font-size: 16px; }
.rp-stage ol { margin: 10px 0 0; padding-left: 20px; }
.rp-stage li { margin-bottom: 8px; font-size: 13.5px; }
.rp-stage li small { display:block; color: var(--muted); }
.pill { display:inline-block; border-radius:99px; padding:2px 9px; font-size:11px; font-weight:700; text-transform:capitalize; }
.pill.high { background:#fff1f2; color:#be123c; } .pill.medium { background:#fffbeb; color:#b45309; } .pill.low { background:#f1f5f9; color:#475569; }
.rp-pkg { border:1px solid var(--line); border-radius:10px; padding:14px; break-inside: avoid; }
.rp-explore { margin-top: 18px; display:flex; gap:16px; align-items:center; justify-content:space-between; flex-wrap:wrap; border:1px dashed #c4b5fd; background:#faf5ff; border-radius:12px; padding:16px 18px; break-inside: avoid; }
.rp-explore p { margin: 2px 0 0; font-size: 13px; color: var(--muted); }
.rp-explore a { background: var(--brand); color:#fff !important; font-weight:700; padding:10px 18px; border-radius:10px; text-decoration:none; white-space:nowrap; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.rp-cta { background: linear-gradient(135deg,#4c1d95,#7c3aed); color:#fff; text-align:center; padding: 40px 48px; }
.rp-cta h2 { font-size: 26px; margin: 0 0 8px; }
.rp-cta p { max-width: 620px; margin: 0 auto 20px; opacity:.9; line-height: 1.6; }
.rp-cta a { display:inline-block; background:#fff; color:#4c1d95; font-weight:800; padding: 14px 28px; border-radius: 10px; text-decoration:none; font-size: 16px; }
.rp-cta small { display:block; margin-top: 12px; opacity: .75; }
/* the dashboard theme colours headings / text – keep the report's own colours */
.rp-bar, .rp-bar * { color:#fff !important; }
.rp-cover *, .rp-cta h2, .rp-cta p, .rp-cta small { color:#fff !important; }
.rp-cta a { color:#4c1d95 !important; }
.rp-sec h2, .rp-sec h3, .rp-sec b, .rp-stat b, .rp td { color: var(--ink); }
@media (max-width: 700px) { .rp-sec, .rp-cover, .rp-cta { padding-left: 20px; padding-right: 20px; } .rp-grid { grid-template-columns: repeat(2, 1fr); } }
@media print {
  @page { margin: 12mm; }
  .rp { background:#fff; } .rp-bar { display:none; } .rp-doc { box-shadow:none; margin:0; max-width:none; border-radius:0; }
  .rp-cover, .rp-cta, .rp-stage, .rp tr.me td { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

export function ClientReport({ role = 'admin' }) {
    const { id } = useParams();
    const [d, setD] = useState(null);
    const [cfg, setCfg] = useState(null);
    const [err, setErr] = useState('');
    const [names, setNames] = useState(false);

    useEffect(() => {
        Promise.all([clientAnalyzerAPI.get(role, id), clientAnalyzerAPI.config(role)])
            .then(([x, c]) => { setD(x); setCfg(c); document.title = `SEO Growth Report – ${x.project.client_domain}`; })
            .catch(e => setErr(e.response?.data?.message || e.message || 'Could not load the report'));
    }, [role, id]);

    if (err) return <div style={{ padding: 40, fontFamily: 'system-ui' }}>{err}</div>;
    if (!d) return <div style={{ padding: 40, fontFamily: 'system-ui', color: '#64748b' }}>Loading report…</div>;

    const { project: p, data, items = [] } = d;
    const brand = cfg?.brand || { name: 'LinkBrain', support_url: '#' };
    const c = data.client || {};
    const comps = data.competitors || [];
    const content = data.content;
    const avgRd = comps.length ? comps.reduce((a, x) => a + (x.referring_domains || 0), 0) / comps.length : null;
    const name = p.client_name || data.ai?.brand || p.client_domain;
    const bookUrl = `${brand.support_url}?message=${encodeURIComponent(`Hi! I'd like to book a call about the SEO growth plan for ${p.client_domain}.`)}`;

    // Link plan: the team's plan if there is one, else the suggested plan
    const planItems = items.length ? items : [];
    const sug = data.plan_suggestion;
    const gp = planItems.length ? planItems.filter(i => i.kind !== 'package' && i.link_type === 'GP') : (sug?.gp || []).map(g => ({ ...g, topic: g.title }));
    const ne = planItems.length ? planItems.filter(i => i.kind !== 'package' && i.link_type === 'NE') : (sug?.ne || []);
    const pkgs = planItems.length ? planItems.filter(i => i.kind === 'package').map(i => ({ name: i.details?.name, category: i.details?.category, price: i.price, topics: i.details?.topics || [], headline: i.details?.headline, angle: i.details?.angle, anchors: i.details?.anchors || [], links: i.details?.links })) : (sug?.packages || []);
    const siteLabel = (x) => (names ? x.domain : `${x.dr ? `DR ${x.dr}` : 'Authority'} ${x.category || data.ai?.category || ''} site`.trim());

    return (
        <div className="rp">
            <style>{css}</style>
            <div className="rp-bar">
                <span><b>Client report</b> – {p.client_domain} · only you see this bar</span>
                <span style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                    <label><input type="checkbox" checked={names} onChange={e => setNames(e.target.checked)} />Show our site names</label>
                    <button onClick={() => window.print()}>Download PDF</button>
                </span>
            </div>

            <div className="rp-doc">
                <div className="rp-cover">
                    <div className="brand">{brand.name}</div>
                    <h1>SEO Growth Report<br />{name}</h1>
                    <p>{p.client_domain} · Google {cfg?.countries?.find(x => x.code === p.country)?.name || ''} · {today()}</p>
                </div>

                {/* 1. Where you stand */}
                <section className="rp-sec">
                    <h2>Where you stand today</h2>
                    <p className="lead">{data.ai?.summary || 'A snapshot of your website’s search strength.'}</p>
                    <div className="rp-grid">
                        <div className="rp-stat"><span>Authority</span><b>{n0(c.authority)}</b></div>
                        <div className="rp-stat"><span>Referring domains</span><b>{n0(c.referring_domains)}</b></div>
                        <div className="rp-stat"><span>Organic traffic / mo</span><b>{n0(c.etv)}</b></div>
                        <div className="rp-stat"><span>Keywords ranking</span><b>{n0(c.keywords)}</b></div>
                    </div>
                    {avgRd !== null && c.referring_domains !== null && c.referring_domains < avgRd && (
                        <p className="rp-callout" style={{ marginTop: 16 }}>Your competitors have on average <b>{n0(avgRd)}</b> websites linking to them – you have <b>{n0(c.referring_domains)}</b>. Closing this gap is one of the strongest ways to move up in Google.</p>
                    )}
                </section>

                {/* 2. Competitors */}
                {comps.length > 0 && (
                    <section className="rp-sec">
                        <h2>You vs your competitors</h2>
                        <p className="lead">The sites Google ranks for the same searches as you.</p>
                        <table><thead><tr><th>Website</th><th>Authority</th><th>Referring domains</th><th>Traffic / mo</th><th>Keywords</th></tr></thead>
                            <tbody>
                                <tr className="me"><td>{p.client_domain} (you)</td><td>{n0(c.authority)}</td><td>{n0(c.referring_domains)}</td><td>{n0(c.etv)}</td><td>{n0(c.keywords)}</td></tr>
                                {comps.map(x => <tr key={x.domain}><td>{x.domain}</td><td>{n0(x.authority)}</td><td>{n0(x.referring_domains)}</td><td>{n0(x.etv)}</td><td>{n0(x.keywords_total)}</td></tr>)}
                            </tbody></table>
                    </section>
                )}

                {/* 3. Link gap */}
                {(data.gap || []).length > 0 && (
                    <section className="rp-sec">
                        <h2>Websites that link to competitors – but not to you</h2>
                        <p className="lead">We found <b>{n0(data.gap.length)}</b> websites that already link to your competitors. They’re the easiest places to earn links for you too. Some of the strongest:</p>
                        <table><thead><tr><th>Website</th><th>Authority</th><th>Links to</th></tr></thead>
                            <tbody>{data.gap.slice(0, 12).map(g => <tr key={g.domain}><td>{g.domain}</td><td>{n0(g.authority)}</td><td>{g.linked_to.length} competitor{g.linked_to.length > 1 ? 's' : ''}</td></tr>)}</tbody></table>
                    </section>
                )}

                {/* 4. Content strategy */}
                {content && (
                    <>
                        <section className="rp-sec">
                            <h2>Your content strategy</h2>
                            <p className="lead">{content.summary}</p>
                            {content.positioning && <p className="rp-callout"><b>How to win:</b> {content.positioning}</p>}
                            {content.version >= 2 ? (
                                <div style={{ marginTop: 18 }}>
                                    <p style={{ fontSize: 13, color: '#475569', margin: '0 0 12px' }}>
                                        {content.version === 3
                                            ? <>{content.stats?.scheduled} new posts over {content.stats?.months?.length} months ({content.settings?.range}) in {content.stats?.pillars} topic pillars{content.stats?.refreshes ? <>, plus {content.stats.refreshes} of your existing posts refreshed</> : null} – </>
                                            : <>{content.stats?.pages} pages in {content.stats?.clusters} topic clusters – </>}
                                        {content.stats?.funnel?.TOFU} to attract new visitors (TOFU),
                                        {' '}{content.stats?.funnel?.MOFU} to help them compare (MOFU) and {content.stats?.funnel?.BOFU} to turn them into customers (BOFU).
                                        Every page is planned to rank on Google <b>and</b> to be quoted by AI assistants like ChatGPT and Google’s AI Overviews.
                                    </p>
                                    {(content.clusters || [...(content.pillars || []), ...((content.pages || []).some(x => x.pillar === 'Unique Keyword Topics' && x.status === 'Planned') ? [{ name: 'Unique Keyword Topics', label: 'More topics with low competition' }] : [])]).map(cl => {
                                        const stepN = (s) => (/^local/i.test(s || '') ? 50 : parseInt(s) || 99);
                                        const list = (content.pages || []).filter(x => (x.cluster || x.pillar) === cl.name && (content.version !== 3 || x.status === 'Planned'))
                                            .sort((a, b) => content.version === 3 ? ((a.publish_date || '').localeCompare(b.publish_date || '') || stepN(a.step) - stepN(b.step)) : (a.role === 'Pillar' ? -1 : 1) - (b.role === 'Pillar' ? -1 : 1));
                                        if (!list.length) return null;
                                        return (
                                            <div key={cl.name} className="rp-stage" style={{ background: '#f8fafc', borderLeft: '5px solid #7c3aed' }}>
                                                <h3 style={{ color: '#6d28d9' }}>{cl.label || cl.name}</h3>
                                                <ol>{list.map(x => {
                                                    const stage = STAGES.find(s => s[0] === x.funnel.toLowerCase());
                                                    return (
                                                        <li key={x.n}><b>{x.h1 || x.title}</b>{x.role === 'Pillar' ? <span style={{ color: '#6d28d9', fontWeight: 700 }}> · main guide</span> : null}{x.month && x.month !== 'Reserve' && content.version === 3 ? <span style={{ color: '#64748b' }}> · {x.month}</span> : null}
                                                            <small>{stage ? stage[1].replace(/ \(.*\)/, '') : x.funnel} · {x.volume ? `${n0(x.volume)} searches/mo` : 'emerging search'} {(() => { const a = x.ai?.answer_target || (x.sub_intents || []).find(q => String(q).trim().endsWith('?')); return a ? <> · answers: {a}</> : null; })()}</small></li>
                                                    );
                                                })}</ol>
                                            </div>
                                        );
                                    })}
                                    {content.lead_magnets?.primary && (
                                        <p className="rp-callout" style={{ marginTop: 6 }}><b>Lead magnet:</b> {String(content.lead_magnets.primary.title || '').startsWith('/') ? content.lead_magnets.primary.title.split('/').filter(Boolean).pop().replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()) : content.lead_magnets.primary.title} ({content.lead_magnets.primary.type}) – {content.lead_magnets.primary.why}</p>
                                    )}
                                </div>
                            ) : (
                            <div style={{ marginTop: 18 }}>
                                {STAGES.map(([k, title, sub, color, bg]) => {
                                    const s = content.funnel?.[k];
                                    if (!s?.ideas?.length) return null;
                                    return (
                                        <div key={k} className="rp-stage" style={{ background: bg, borderLeft: `5px solid ${color}` }}>
                                            <h3 style={{ color }}>{title}</h3>
                                            <p style={{ margin: '2px 0 0', fontSize: 13, color: '#475569' }}>{sub}{s.goal ? ` – ${s.goal}` : ''}</p>
                                            <ol>{s.ideas.map((i, n) => (
                                                <li key={n}><b>{i.title}</b><small>{i.keyword ? `Keyword: ${i.keyword}${i.volume ? ` (${n0(i.volume)} searches/mo)` : ''} · ` : ''}{i.format}{i.note ? ` – ${i.note}` : ''}</small></li>
                                            ))}</ol>
                                        </div>
                                    );
                                })}
                            </div>
                            )}
                        </section>
                        {content.site_changes?.length > 0 && (
                            <section className="rp-sec">
                                <h2>Changes we recommend on your website</h2>
                                <p className="lead">What’s holding your pages back, and what to change.</p>
                                <table><thead><tr><th>Priority</th><th>Area</th><th>What we found</th><th>What to change</th></tr></thead>
                                    <tbody>{content.site_changes.map((s, i) => <tr key={i}><td><span className={`pill ${s.priority}`}>{s.priority}</span></td><td><b>{s.area}</b></td><td>{s.issue}</td><td>{s.fix}</td></tr>)}</tbody></table>
                            </section>
                        )}
                        {content.roadmap?.length > 0 && (
                            <section className="rp-sec">
                                <h2>Your {content.roadmap.length}-month roadmap</h2>
                                {content.roadmap.map((r, i) => (
                                    <div key={i} style={{ marginBottom: 12 }}>
                                        <b>{r.period} – {r.focus}</b>
                                        <ul style={{ margin: '4px 0 0', paddingLeft: 20, fontSize: 13.5 }}>{r.tasks.map((t, j) => <li key={j}>{t}</li>)}</ul>
                                    </div>
                                ))}
                            </section>
                        )}
                    </>
                )}

                {/* 5. Link plan */}
                {(gp.length > 0 || ne.length > 0 || pkgs.length > 0) && (
                    <section className="rp-sec">
                        <h2>Recommended link plan</h2>
                        <p className="lead">{gp.length} guest post{gp.length === 1 ? '' : 's'} · {ne.length} niche edit{ne.length === 1 ? '' : 's'}{pkgs.length ? ` · ${pkgs.map(k => k.name).join(' · ')}` : ''}{sug?.why && !items.length ? ` – ${sug.why}` : ''}</p>
                        {gp.length > 0 && (<>
                            <h3 style={{ fontSize: 15, margin: '16px 0 8px' }}>Guest posts – new articles on relevant websites</h3>
                            <table><thead><tr><th>Website</th><th>Article topic</th><th>Links to</th><th>Anchor text</th></tr></thead>
                                <tbody>{gp.map((g, i) => <tr key={i}><td>{siteLabel(g)}</td><td>{g.topic || g.title || <span style={{ color: '#64748b' }}>Topic agreed with you before writing</span>}</td><td>{short(g.target_url)}</td><td>“{g.anchor}”</td></tr>)}</tbody></table>
                        </>)}
                        {ne.length > 0 && (<>
                            <h3 style={{ fontSize: 15, margin: '20px 0 8px' }}>Niche edits – links added into existing, already-ranking articles</h3>
                            <table><thead><tr><th>Website</th><th>Links to</th><th>Anchor text</th></tr></thead>
                                <tbody>{ne.map((g, i) => <tr key={i}><td>{siteLabel(g)}</td><td>{short(g.target_url)}</td><td>“{g.anchor}”</td></tr>)}</tbody></table>
                        </>)}
                        {pkgs.length > 0 && (<>
                            <h3 style={{ fontSize: 15, margin: '20px 0 8px' }}>Authority packages</h3>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                                {pkgs.map((k, i) => (
                                    <div key={i} className="rp-pkg">
                                        <b>{k.name}</b> <span style={{ color: '#64748b', fontSize: 12 }}>· {k.category} · {usd(k.price)}</span>
                                        {k.headline && <p style={{ margin: '8px 0 0', fontSize: 13 }}>Press release: <b>“{k.headline}”</b></p>}
                                        {k.angle && <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#475569' }}>{k.angle}</p>}
                                        {k.topics?.length > 0 && <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5 }}>{k.topics.slice(0, 10).map((t, j) => <li key={j}>{t}</li>)}</ul>}
                                    </div>
                                ))}
                            </div>
                            <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 10 }}>This is the package we recommend for you – you can go with it, or pick another one that suits your budget.</p>
                        </>)}
                        <div className="rp-explore">
                            <div>
                                <b>Explore all PBN & Press Release packages</b>
                                <p>Compare every package and order the one you want directly on {brand.name}.</p>
                            </div>
                            <a href={`${brand.url}/packages`} target="_blank" rel="noopener noreferrer">Explore packages →</a>
                        </div>
                    </section>
                )}

                {/* 6. Call to action */}
                <div className="rp-cta">
                    <h2>{content?.cta?.headline || 'Want to know why this strategy works?'}</h2>
                    <p>{content?.cta?.text || 'Book a call with our team – we’ll walk you through the plan, why each step matters, and which changes to make first.'}</p>
                    <a href={bookUrl} target="_blank" rel="noopener noreferrer">Book a call →</a>
                    <small>Opens a chat with the {brand.name} team</small>
                </div>
            </div>
        </div>
    );
}

export default ClientReport;
