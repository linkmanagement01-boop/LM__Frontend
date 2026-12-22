import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Package, Search, RefreshCw, X, Loader2, Upload, Send, Save, XCircle, ExternalLink, ChevronLeft, ChevronRight, Pencil, CheckCircle2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { packageOrdersAPI } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useLocation } from 'react-router-dom';
import { notifyLinkBrainWaitingChanged } from './LinkBrainWaiting';

/**
 * Package Orders (admin + manager) – PBN / Press Release packages clients bought on the marketplace.
 * Open an order → In progress → upload the report (Excel / CSV like our samples) or paste the links → Deliver.
 * Cancel = full refund to the client's wallet. Admin also edits the packages (price, text) in the "Packages" tab.
 */
const STATUSES = [
    ['placed', 'New', 'bg-amber-50 text-amber-700 border-amber-200'],
    ['in_progress', 'In progress', 'bg-blue-50 text-blue-700 border-blue-200'],
    ['delivered', 'Delivered', 'bg-emerald-50 text-emerald-700 border-emerald-200'],
    ['cancelled', 'Cancelled', 'bg-slate-100 text-slate-600 border-slate-200']
];
const ST = Object.fromEntries(STATUSES.map(([k, l, c]) => [k, { label: l, cls: c }]));
const Pill = ({ s }) => <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${ST[s]?.cls || ''}`}>{ST[s]?.label || s}</span>;
const ReadyPill = () => <span className="rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap bg-emerald-50 text-emerald-700 border-emerald-200">Ready to review</span>;
const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
const muted = { color: 'var(--text-muted)' };
const strong = { color: 'var(--text-primary)' };
const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;
const isUrl = (v) => /^https?:\/\/\S+/i.test(String(v || '').trim());

const cyan = { color: 'var(--primary-cyan)' };
const UrlLink = ({ url }) => url ? <a href={url} target="_blank" rel="noopener noreferrer" className="break-all font-medium hover:underline" style={cyan}>{url}</a> : <span style={muted}>Not provided</span>;
const D = ({ label, children, wide }) => (
    <div className={wide ? 'sm:col-span-2' : ''}>
        <p className="text-xs uppercase tracking-wider font-semibold" style={muted}>{label}</p>
        <div className="mt-0.5 break-words" style={strong}>{children}</div>
    </div>
);
const Section = ({ title, children }) => (
    <div className="rounded-xl border border-[var(--border)] p-4">
        <p className="font-bold text-sm mb-3" style={strong}>{title}</p>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">{children}</div>
    </div>
);

/**
 * Rows of cells (from Excel / CSV / pasted text) → report.
 * PBN: columns Website · Anchor Text · Keywords · Link URL (header row optional).  PR: a title + every URL found.
 */
export const parseReport = (cells, kind) => {
    const rows = cells.map(r => (r || []).map(c => String(c ?? '').trim())).filter(r => r.some(Boolean));
    if (kind === 'pr') {
        const urls = [];
        let title = '';
        for (const r of rows) for (const c of r) {
            if (isUrl(c)) urls.push({ url: c.split(/\s+/)[0] });
            else if (!title && c.length > 15 && !/^(report|pr published pages|#|\d+)$/i.test(c)) title = c;
        }
        return { kind, title, rows: urls };
    }
    const hi = rows.findIndex(r => r.some(c => /link\s*url|^url$/i.test(c)));
    let col = { website: 0, anchor: 1, keyword: 2, url: 3 };
    if (hi >= 0) {
        const h = rows[hi];
        const find = (re, fb) => { const i = h.findIndex(c => re.test(c)); return i >= 0 ? i : fb; };
        col = { website: find(/website|report|site|domain/i, 0), anchor: find(/anchor/i, 1), keyword: find(/keyword/i, 2), url: find(/link\s*url|^url$|link/i, 3) };
    }
    const out = [];
    for (const r of rows.slice(hi + 1)) {
        let url = r[col.url];
        if (!isUrl(url)) url = [...r].reverse().find(isUrl); // no header / different order: the last URL in the row is the link
        if (!isUrl(url)) continue;
        out.push({ website: r[col.website] || '', anchor: r[col.anchor] || '', keyword: r[col.keyword] || '', url });
    }
    return { kind, title: '', rows: out };
};

function OrderPanel({ role, order, onClose, onChanged }) {
    const { showSuccess, showError } = useToast();
    const kind = order.category === 'press_release' ? 'pr' : 'pbn';
    const [report, setReport] = useState(order.report || { kind, title: '', rows: [] });
    const [note, setNote] = useState(order.report_note || '');
    const [docLink, setDocLink] = useState(order.partner_doc_url || '');
    const [paste, setPaste] = useState('');
    const [busy, setBusy] = useState('');
    const [cancel, setCancel] = useState(null);
    const fileRef = useRef(null);
    const closed = ['delivered', 'cancelled'].includes(order.status);

    const act = async (k, fn, close) => {
        try { setBusy(k); const d = await fn(); showSuccess(d.message); await onChanged(); if (close) onClose(); }
        catch (e) { showError(errMsg(e, 'Something went wrong')); } finally { setBusy(''); }
    };
    const readFile = async (file) => {
        if (!file) return;
        try {
            const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
            const cells = wb.SheetNames.flatMap(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }));
            const r = parseReport(cells, kind);
            if (!r.rows.length) return showError('No links found in that file');
            setReport(r);
            showSuccess(`${r.rows.length} link${r.rows.length > 1 ? 's' : ''} read from ${file.name}`);
        } catch (e) { showError('Could not read that file – use .xlsx or .csv'); }
    };
    const readPaste = () => {
        const cells = paste.split(/\r?\n/).map(l => (l.includes('\t') ? l.split('\t') : l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.replace(/^"|"$/g, ''))));
        const r = parseReport(cells, kind);
        if (!r.rows.length) return showError('No links found – each line needs a URL starting with http');
        setReport(r); setPaste('');
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end" onMouseDown={onClose}>
            <div onMouseDown={e => e.stopPropagation()} className="h-full w-full max-w-3xl flex flex-col shadow-2xl" style={{ background: 'var(--card-background)' }}>
                <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--border)]">
                    <div className="min-w-0">
                        <h3 className="text-lg font-bold flex items-center gap-2" style={strong}><Package size={18} style={{ color: 'var(--primary-cyan)' }} />{order.order_number}</h3>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-sm" style={muted}><Pill s={order.status} />{order.ready_for_review && <ReadyPill />}<span>{order.quantity > 1 ? `${order.quantity} × ` : ''}{order.package_name} · {money(order.total_price)}</span></div>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]"><X size={20} /></button>
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                    <Section title="Order">
                        <D label="Client"><span className="font-semibold">{order.client_name || '—'}</span><p className="text-xs" style={muted}>{order.client_email}</p></D>
                        <D label="Ordered">{fmt(order.created_at)}</D>
                        <D label="Package">{order.package_name} · {order.category_name}</D>
                        <D label={order.category === 'pbn' ? 'Number of links' : 'Quantity'}>{order.quantity}</D>
                        <D label="Price" wide>{money(order.unit_price)} × {order.quantity} = {money(Number(order.unit_price) * order.quantity)}{order.writing_fee ? <> + {money(order.writing_fee)} content writing = <b>{money(order.total_price)}</b></> : null}</D>
                        <D label={order.category === 'press_release' ? 'Website / page the release is about' : 'Target page'} wide><UrlLink url={order.target_url} /></D>
                        <D label={order.category === 'press_release' ? 'Brand name / anchor' : 'Anchor texts'} wide>{order.anchors || <span style={muted}>Not provided – we choose</span>}</D>
                        {order.keywords && <D label="Keywords" wide>{order.keywords}</D>}
                    </Section>
                    {order.content_by && (
                        <Section title="Content">
                            <D label="Who writes it">{order.content_by === 'us' ? <b style={{ color: '#b45309' }}>WE WRITE IT (client paid +{money(order.writing_fee)})</b> : 'Client provided it'}</D>
                            {order.content_by === 'us' ? <>
                                <D label="Language">English</D>
                                <D label="Category">{order.content_category || '—'}</D>
                                <D label="Target audience (country)">{order.target_country || '—'}</D>
                                <D label="Title suggestion" wide>{order.title_suggestion || <span style={muted}>Not provided</span>}</D>
                            </> : <D label="Client's press release" wide>{order.doc_url ? <a href={order.doc_url} target="_blank" rel="noopener noreferrer" className="break-all font-medium hover:underline" style={cyan}>{order.doc_name || order.doc_url}</a> : '—'}</D>}
                            <D label="Reference link" wide><UrlLink url={order.reference_url} /></D>
                        </Section>
                    )}
                    {order.company_name && (
                        <Section title="Company details">
                            <D label="Company name">{order.company_name}</D>
                            <D label="Contact person">{order.contact_person}</D>
                            <D label="Email"><a href={`mailto:${order.contact_email}`} className="hover:underline" style={cyan}>{order.contact_email}</a></D>
                            <D label="Phone">{order.company_phone}</D>
                            <D label="Website"><UrlLink url={order.company_website} /></D>
                            <D label="Country">{order.company_country}</D>
                            <D label="Address" wide>{order.company_address}</D>
                        </Section>
                    )}
                    {order.content_by && (
                        <Section title="Media">
                            <D label="Image (public link)" wide>
                                <UrlLink url={order.image_url} />
                                {order.image_url && <img src={order.image_url} alt="" className="mt-2 h-28 w-auto max-w-full rounded-lg border border-[var(--border)] object-cover" onError={e => { e.currentTarget.style.display = 'none'; }} />}
                            </D>
                            <D label="Video link" wide><UrlLink url={order.video_url} /></D>
                            <D label="Map link" wide><UrlLink url={order.map_url} /></D>
                        </Section>
                    )}
                    <div className="rounded-xl border border-[var(--border)] p-4 text-sm">
                        <p className="font-bold mb-1" style={strong}>Client notes</p>
                        <p className="whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>{order.notes || <span style={muted}>No notes</span>}</p>
                    </div>
                    {order.status === 'cancelled' && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">Cancelled and refunded. Reason: {order.cancelled_reason}</div>}

                    <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <p className="font-bold text-sm" style={strong}>Report – {report.rows.length} link{report.rows.length === 1 ? '' : 's'}</p>
                            {!closed && (
                                <div className="flex gap-2">
                                    <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
                                    <button onClick={() => fileRef.current?.click()} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm inline-flex items-center gap-1.5"><Upload size={14} />Upload Excel / CSV</button>
                                    {report.rows.length > 0 && <button onClick={() => setReport({ kind, title: '', rows: [] })} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm">Clear</button>}
                                </div>
                            )}
                        </div>
                        <p className="text-xs mb-2" style={muted}>{kind === 'pr' ? 'PR: the release title + every published URL (like the PR sample sheet).' : 'PBN: columns Website · Anchor Text · Keywords · Link URL (like the PBN sample sheet).'}</p>
                        {kind === 'pr' && !closed && <input className="premium-input w-full text-sm mb-2" value={report.title || ''} onChange={e => setReport(r => ({ ...r, title: e.target.value }))} placeholder="Press release title" />}
                        {kind === 'pr' && !closed && (
                            <div className="rounded-xl border border-[var(--border)] p-3 mb-3">
                                <input className="premium-input w-full text-sm mb-2" value={docLink} onChange={e => setDocLink(e.target.value)} placeholder="Doc link (https://docs.google.com/…)" />
                                <div className="flex flex-wrap items-center gap-3">
                                    <button disabled={!!busy || !String(report.title || '').trim() || !isUrl(docLink)}
                                        onClick={() => window.confirm(`Email the release "${report.title}" and the order details to ${order.partner_name || 'Rajbir'}?`) && act('partner', () => packageOrdersAPI.sendPartner(role, order.id, { title: report.title, doc_url: docLink.trim() }))}
                                        className="premium-btn px-3 py-2 text-sm text-white inline-flex items-center gap-1.5 disabled:opacity-50" style={{ background: 'var(--primary-cyan)' }}>
                                        {busy === 'partner' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}{order.partner_sent_at ? `Send to ${order.partner_name || 'Rajbir'} again` : `Send to ${order.partner_name || 'Rajbir'}`}
                                    </button>
                                    <span className="text-xs" style={muted}>{order.partner_sent_at ? `✓ Sent to ${order.partner_name || 'Rajbir'} on ${fmt(order.partner_sent_at)}` : 'Fill the title and the doc link, then send.'}</span>
                                </div>
                                {order.partner_sheet_url && (
                                    <div className="mt-3 pt-3 border-t border-[var(--border)] text-sm space-y-2">
                                        <p className="flex flex-wrap items-center gap-1.5"><span className="font-semibold" style={strong}>Report sheet:</span><UrlLink url={order.partner_sheet_url} /></p>
                                        {order.partner_done_at
                                            ? <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-800 inline-flex items-center gap-1.5"><CheckCircle2 size={15} />{order.partner_name || 'Rajbir'} marked it done on {fmt(order.partner_done_at)} – the links are in the report below. Review them and deliver.</p>
                                            : <p className="text-xs" style={muted}>Waiting for {order.partner_name || 'Rajbir'} to add the links and click Done in the email.</p>}
                                        <button disabled={!!busy} onClick={() => act('import', async () => { const d = await packageOrdersAPI.importSheet(role, order.id); if (d.order?.report) setReport(d.order.report); return d; })}
                                            className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm inline-flex items-center gap-1.5 disabled:opacity-50">
                                            {busy === 'import' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}Read links from the sheet now
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                        {kind === 'pr' && closed && order.partner_sheet_url && <p className="text-sm mb-2 flex flex-wrap items-center gap-1.5"><span className="font-semibold" style={strong}>Report sheet:</span><UrlLink url={order.partner_sheet_url} /></p>}
                        {kind === 'pr' && closed && report.title && <p className="text-sm font-semibold mb-2" style={strong}>{report.title}</p>}
                        {report.rows.length > 0 ? (
                            <div className="rounded-xl border border-[var(--border)] overflow-auto max-h-[320px]"><table className="w-full text-xs">
                                <thead className="sticky top-0" style={{ background: 'var(--surface-muted)' }}><tr className="text-left uppercase" style={muted}>
                                    {kind === 'pr' ? <><th className="px-3 py-2">#</th><th className="px-3 py-2">Published URL</th></> : <><th className="px-3 py-2">Website</th><th className="px-3 py-2">Anchor</th><th className="px-3 py-2">Keyword</th><th className="px-3 py-2">Link URL</th></>}
                                </tr></thead>
                                <tbody>{report.rows.map((x, i) => (
                                    <tr key={i} className="border-t border-[var(--border)]">
                                        {kind === 'pr' ? <><td className="px-3 py-1.5" style={muted}>{i + 1}</td><td className="px-3 py-1.5 break-all"><a href={x.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-cyan)' }}>{x.url}</a></td></>
                                            : <><td className="px-3 py-1.5" style={strong}>{x.website}</td><td className="px-3 py-1.5" style={strong}>{x.anchor}</td><td className="px-3 py-1.5" style={muted}>{x.keyword}</td><td className="px-3 py-1.5 break-all"><a href={x.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-cyan)' }}>{x.url}</a></td></>}
                                    </tr>))}</tbody>
                            </table></div>
                        ) : !closed && (
                            <div className="space-y-2">
                                <textarea className="premium-input w-full min-h-[110px] text-xs font-mono" value={paste} onChange={e => setPaste(e.target.value)}
                                    placeholder={kind === 'pr' ? 'Or paste the published URLs, one per line' : 'Or paste rows: website, anchor, keyword, link URL (one per line – copy straight from Excel works too)'} />
                                <button onClick={readPaste} disabled={!paste.trim()} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm disabled:opacity-50">Read pasted links</button>
                            </div>
                        )}
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={muted}>Note to the client (optional)</label>
                        <textarea disabled={closed} className="premium-input w-full min-h-[60px] text-sm" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Links are indexed within 2–3 weeks." />
                    </div>
                    {cancel !== null && (
                        <div className="rounded-xl border border-rose-200 p-4 space-y-2">
                            <label className="block text-xs font-semibold uppercase tracking-wider" style={muted}>Why is it cancelled? (the client sees this – {money(order.total_price)} goes back to their wallet)</label>
                            <textarea className="premium-input w-full min-h-[60px] text-sm" autoFocus value={cancel} onChange={e => setCancel(e.target.value)} />
                            <div className="flex justify-end gap-2">
                                <button onClick={() => setCancel(null)} className="premium-btn px-3 py-1.5 border border-[var(--border)] text-sm">Back</button>
                                <button disabled={!cancel.trim() || !!busy} onClick={() => act('cancel', () => packageOrdersAPI.cancel(role, order.id, cancel), true)} className="premium-btn px-3 py-1.5 text-sm text-white bg-rose-500 hover:bg-rose-600 disabled:opacity-60">Cancel & refund</button>
                            </div>
                        </div>
                    )}
                </div>
                {!closed && (
                    <div className="px-6 py-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                        <button onClick={() => setCancel('')} disabled={!!busy || cancel !== null} className="premium-btn px-3 py-2 border border-rose-200 text-rose-600 inline-flex items-center gap-1.5 text-sm"><XCircle size={16} />Cancel order</button>
                        <div className="flex flex-wrap gap-2">
                            {order.status === 'placed' && <button onClick={() => act('progress', () => packageOrdersAPI.update(role, order.id, { status: 'in_progress' }))} disabled={!!busy} className="premium-btn px-3 py-2 border border-[var(--border)] text-sm">Mark in progress</button>}
                            <button onClick={() => act('save', () => packageOrdersAPI.update(role, order.id, { report, report_note: note }))} disabled={!!busy} className="premium-btn px-3 py-2 border border-[var(--border)] inline-flex items-center gap-1.5 text-sm">{busy === 'save' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}Save</button>
                            <button onClick={() => window.confirm(`Deliver ${order.order_number} with ${report.rows.length} links? The client is emailed and sees the report.`) && act('deliver', () => packageOrdersAPI.update(role, order.id, { report, report_note: note, deliver: true }), true)}
                                disabled={!!busy || !report.rows.length} className="premium-btn premium-btn-primary px-4 py-2 inline-flex items-center gap-1.5 text-sm disabled:opacity-60">
                                {busy === 'deliver' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}Deliver to client
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

/** Admin: edit package prices / names / bullet points / on-off */
function PackagesEditor({ role }) {
    const { showSuccess, showError } = useToast();
    const [list, setList] = useState(null);
    const [edit, setEdit] = useState(null);
    const load = useCallback(() => packageOrdersAPI.packages(role).then(d => setList(d.packages)).catch(e => showError(errMsg(e, 'Failed to load packages'))), [role]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { load(); }, [load]);
    const save = async () => {
        try { const d = await packageOrdersAPI.savePackage(edit.code, { ...edit, features: edit.featuresText.split('\n') }); showSuccess(d.message); setEdit(null); load(); }
        catch (e) { showError(errMsg(e, 'Could not save')); }
    };
    if (!list) return <div className="premium-card p-10 text-center" style={muted}>Loading…</div>;
    return (
        <div className="premium-card overflow-hidden">
            <div className="overflow-x-auto"><table className="w-full text-sm">
                <thead style={{ background: 'var(--surface-muted)' }}><tr className="text-left text-xs font-semibold uppercase tracking-wider" style={muted}>
                    <th className="px-4 py-3">Category</th><th className="px-4 py-3">Package</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Links</th><th className="px-4 py-3">Delivery</th><th className="px-4 py-3">On marketplace</th><th className="px-4 py-3" />
                </tr></thead>
                <tbody>{list.map(p => (
                    <tr key={p.code} className="border-t border-[var(--border)]">
                        <td className="px-4 py-3" style={muted}>{p.category_name}</td>
                        <td className="px-4 py-3"><p className="font-semibold" style={strong}>{p.name}</p><p className="text-xs" style={muted}>{p.tier}</p></td>
                        <td className="px-4 py-3 font-semibold" style={strong}>{money(p.price)}</td>
                        <td className="px-4 py-3" style={muted}>{p.links}</td><td className="px-4 py-3" style={muted}>{p.delivery_days} days</td>
                        <td className="px-4 py-3">{p.active ? <span className="text-emerald-600 font-semibold text-xs">Shown</span> : <span className="text-xs" style={muted}>Hidden</span>}</td>
                        <td className="px-4 py-3 text-right">{role === 'admin' && <button onClick={() => setEdit({ ...p, featuresText: p.features.join('\n') })} className="inline-flex items-center gap-1 text-sm font-semibold" style={{ color: 'var(--primary-cyan)' }}><Pencil size={14} />Edit</button>}</td>
                    </tr>))}</tbody>
            </table></div>
            {edit && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onMouseDown={() => setEdit(null)}>
                    <div onMouseDown={e => e.stopPropagation()} className="w-full max-w-lg rounded-2xl shadow-2xl" style={{ background: 'var(--card-background)' }}>
                        <div className="px-6 py-4 border-b border-[var(--border)] flex justify-between"><p className="font-bold" style={strong}>Edit package</p><button onClick={() => setEdit(null)}><X size={18} /></button></div>
                        <div className="px-6 py-5 space-y-3">
                            <div><label className="premium-label">Name</label><input className="premium-input w-full" value={edit.name} onChange={e => setEdit(x => ({ ...x, name: e.target.value }))} /></div>
                            <div className="grid grid-cols-3 gap-3">
                                <div><label className="premium-label">Price ($)</label><input type="number" min="0.01" step="0.01" className="premium-input w-full" value={edit.price} onChange={e => setEdit(x => ({ ...x, price: e.target.value }))} /></div>
                                <div><label className="premium-label">Links</label><input type="number" min="1" className="premium-input w-full" value={edit.links} onChange={e => setEdit(x => ({ ...x, links: e.target.value }))} /></div>
                                <div><label className="premium-label">Delivery (days)</label><input type="number" min="1" className="premium-input w-full" value={edit.delivery_days} onChange={e => setEdit(x => ({ ...x, delivery_days: e.target.value }))} /></div>
                            </div>
                            <div><label className="premium-label">What's included (one per line)</label><textarea className="premium-input w-full min-h-[120px] text-sm" value={edit.featuresText} onChange={e => setEdit(x => ({ ...x, featuresText: e.target.value }))} /></div>
                            <label className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}><input type="checkbox" checked={edit.active} onChange={e => setEdit(x => ({ ...x, active: e.target.checked }))} />Show on the marketplace</label>
                        </div>
                        <div className="px-6 py-4 border-t border-[var(--border)] flex justify-end gap-2">
                            <button onClick={() => setEdit(null)} className="premium-btn px-4 py-2 border border-[var(--border)] text-sm">Cancel</button>
                            <button onClick={save} className="premium-btn premium-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5"><CheckCircle2 size={14} />Save</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export function PackageOrdersView({ role = 'admin' }) {
    const { showError } = useToast();
    const [tab, setTab] = useState('orders');
    // the menu opens ?status=needs_action when new orders / finished press releases are waiting
    const { search: urlSearch } = useLocation();
    const [status, setStatus] = useState(() => new URLSearchParams(urlSearch).get('status') || '');
    useEffect(() => { const s = new URLSearchParams(urlSearch).get('status'); if (s !== null) { setStatus(s); setPage(1); } }, [urlSearch]);
    const [search, setSearch] = useState('');
    const [q, setQ] = useState('');
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [open, setOpen] = useState(null);
    useEffect(() => { const t = setTimeout(() => { setQ(search.trim()); setPage(1); }, 400); return () => clearTimeout(t); }, [search]);
    const load = useCallback(async () => {
        try { setLoading(true); const d = await packageOrdersAPI.list(role, { status: status || undefined, search: q || undefined, page }); setData(d); notifyLinkBrainWaitingChanged(); return d; }
        catch (e) { showError(errMsg(e, 'Failed to load package orders')); } finally { setLoading(false); }
    }, [role, status, q, page]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { load(); }, [load]);
    const counts = data?.counts || {};
    const extra = data?.extra_counts || {};
    const pg = data?.pagination;

    return (
        <div className="space-y-6">
            <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-2" style={strong}><Package className="h-6 w-6" style={{ color: 'var(--primary-cyan)' }} />Package Orders</h2>
                    <p className="text-sm mt-1" style={muted}>PBN and press release packages bought on the marketplace. Upload the report and deliver – or cancel with a full refund.</p>
                </div>
                <button onClick={load} className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)]"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} style={muted} /></button>
            </div>
            <div className="flex gap-1 border-b border-[var(--border)]">
                {[['orders', 'Orders'], ['packages', 'Packages & prices']].map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)} className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px ${tab === k ? 'border-[var(--primary-cyan)] text-[var(--primary-cyan)]' : 'border-transparent text-[var(--text-muted)]'}`}>{l}</button>
                ))}
            </div>
            {tab === 'packages' ? <PackagesEditor role={role} /> : (<>
                <div className="flex flex-wrap gap-2">
                    {[['', 'All', Object.values(counts).reduce((a, b) => a + b, 0)], ['needs_action', 'Needs action', extra.needs_action || 0], ['ready', 'Ready to review', extra.ready || 0], ...STATUSES.map(([k, l]) => [k, l, counts[k] || 0])].map(([k, l, n]) => (
                        <button key={k || 'all'} onClick={() => { setStatus(k); setPage(1); }}
                            className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold border ${status === k ? 'bg-[var(--primary-cyan)] text-white border-transparent' : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]'}`}>{l} <span className="opacity-70">({n})</span></button>
                    ))}
                </div>
                <div className="premium-card overflow-hidden">
                    <div className="p-4 border-b border-[var(--border)]"><div className="relative max-w-sm">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={muted} />
                        <input className="premium-input w-full pl-9 py-2 text-sm" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search order, client, package or URL…" />
                    </div></div>
                    <div className="overflow-x-auto"><table className="w-full text-sm">
                        <thead><tr className="text-left text-xs font-semibold uppercase tracking-wider" style={{ ...muted, background: 'var(--surface-muted)' }}>
                            <th className="px-4 py-3">Order</th><th className="px-4 py-3">Package</th><th className="px-4 py-3">Client</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" />
                        </tr></thead>
                        <tbody>{!data && loading ? <tr><td colSpan={7} className="px-4 py-10 text-center" style={muted}>Loading…</td></tr>
                            : !data?.orders?.length ? <tr><td colSpan={7} className="px-4 py-10 text-center" style={muted}>{q || status ? 'No orders match' : 'No package orders yet'}</td></tr>
                                : data.orders.map(o => (
                                    <tr key={o.id} className="border-t border-[var(--border)] align-top">
                                        <td className="px-4 py-3 font-semibold" style={strong}>{o.order_number}<p className="text-xs font-normal" style={muted}>{fmt(o.created_at)}</p></td>
                                        <td className="px-4 py-3" style={strong}>{o.quantity > 1 ? `${o.quantity} × ` : ''}{o.package_name}<p className="text-xs" style={muted}>{o.category_name}</p></td>
                                        <td className="px-4 py-3"><p style={strong}>{o.client_name || '—'}</p><p className="text-xs" style={muted}>{o.client_email}</p></td>
                                        <td className="px-4 py-3 max-w-[220px]"><a href={o.target_url} target="_blank" rel="noopener noreferrer" className="text-xs break-all inline-flex items-center gap-1 hover:underline" style={{ color: 'var(--primary-cyan)' }}>{o.target_url}<ExternalLink size={10} /></a></td>
                                        <td className="px-4 py-3 font-semibold" style={{ color: 'var(--success)' }}>{money(o.total_price)}</td>
                                        <td className="px-4 py-3"><div className="flex flex-col items-start gap-1"><Pill s={o.status} />{o.ready_for_review && <ReadyPill />}</div></td>
                                        <td className="px-4 py-3 text-right"><button onClick={() => setOpen(o)} className={`text-sm font-semibold ${['placed', 'in_progress'].includes(o.status) ? 'premium-btn premium-btn-primary px-3 py-1.5' : ''}`} style={['placed', 'in_progress'].includes(o.status) ? undefined : { color: 'var(--primary-cyan)' }}>{['placed', 'in_progress'].includes(o.status) ? 'Deliver' : 'View'}</button></td>
                                    </tr>))}</tbody>
                    </table></div>
                    {pg?.totalPages > 1 && (
                        <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border)] text-sm" style={muted}>
                            <span>{pg.total} orders · page {pg.page} of {pg.totalPages}</span>
                            <div className="flex gap-2">
                                <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="p-1.5 rounded-lg border border-[var(--border)] disabled:opacity-40"><ChevronLeft size={16} /></button>
                                <button disabled={page >= pg.totalPages} onClick={() => setPage(p => p + 1)} className="p-1.5 rounded-lg border border-[var(--border)] disabled:opacity-40"><ChevronRight size={16} /></button>
                            </div>
                        </div>
                    )}
                </div>
            </>)}
            {open && <OrderPanel key={open.id} role={role} order={open} onClose={() => setOpen(null)} onChanged={async () => { const d = await load(); const fresh = d?.orders?.find(x => x.id === open.id); if (fresh) setOpen(fresh); }} />}
        </div>
    );
}

export default PackageOrdersView;
