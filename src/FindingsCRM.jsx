import { useState, useEffect, useMemo, useRef } from "react";
import {
  Plus, Search, X, Pencil, Trash2, Copy, Check, Download, Upload,
  ExternalLink, ShieldAlert, AlertCircle,
} from "lucide-react";

/* ── design tokens ───────────────────────────────────────────────
   Severity is the chromatic language of this domain, so it drives the
   palette. Emerald is reserved for money / validated. Indigo is the only
   interactive accent. Everything else stays quiet ink + slate. */
const C = {
  ink: "#0E1216", panel: "#151B21", panel2: "#1B232B", raise: "#212B34",
  border: "#28323C", hi: "#E6EDF3", mid: "#9AA7B4", lo: "#6B7785",
  indigo: "#7C8CFF", emerald: "#3DDC97",
};
const SEV = {
  Critical: "#FF4D5E", High: "#FF8A3D", Medium: "#FFC94D",
  Low: "#4DA3FF", Info: "#8A97A6", "N/A": "#5A6573",
};
const SEV_ORDER = ["Critical", "High", "Medium", "Low", "Info", "N/A"];
const STATUS_GROUPS = {
  Open: ["New", "In Review", "Need More Info", "Triaged", "Paid"],
  Closed: ["Resolved", "Duplicate", "Informative", "Out of scope",
    "Not Applicable", "Spam", "Disclosed"],
};
const STATUS = {
  New: "#7C8CFF", "In Review": "#FFC94D", "Need More Info": "#FF8A3D",
  Triaged: "#3DDC97", Paid: "#2BBA82",
  Resolved: "#2BBA82", Duplicate: "#9AA7B4", Informative: "#4DA3FF",
  "Out of scope": "#6B7785", "Not Applicable": "#FF4D5E",
  Spam: "#FF4D5E", Disclosed: "#8B7CFF",
};
const PLATFORMS = ["HackenProof", "Immunefi", "Code4rena", "Sherlock",
  "CodeHawks", "Cantina", "Cyfrin", "Other"];
const VALIDATED = ["Triaged", "Paid", "Resolved"];
const STORAGE_KEY = "findings:v1";

const SEED = [];

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const money = (n) => "$" + Number(n || 0).toLocaleString("en-US");

const emptyDraft = () => ({
  id: "", date: "", platform: "Immunefi", project: "", title: "",
  severity: "Medium", status: "New", payout: "", url: "", tags: "", notes: "",
});

export default function FindingsCRM() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [storageOk, setStorageOk] = useState(true);
  const [q, setQ] = useState("");
  const [fPlatform, setFPlatform] = useState("All");
  const [fSeverity, setFSeverity] = useState("All");
  const [fStatus, setFStatus] = useState("All");
  const [modal, setModal] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);
  const [copied, setCopied] = useState(false);
  const [imp, setImp] = useState(null);

  /* ── load + persist ── */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      setEntries(raw ? JSON.parse(raw) : SEED);
      if (!raw) localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED));
    } catch {
      setEntries(SEED);
      setStorageOk(false);
    }
    setLoading(false);
  }, []);

  const commit = (next) => {
    setEntries(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
    catch { setStorageOk(false); }
  };

  /* ── derived metrics ── */
  const m = useMemo(() => {
    const pending = ["New", "In Review", "Need More Info"];
    const considered = entries.filter((e) => !pending.includes(e.status));
    const validated = entries.filter((e) => VALIDATED.includes(e.status));
    const sevCount = (s) => validated.filter((e) => e.severity === s).length;
    const earnings = entries.reduce((a, e) => a + (Number(e.payout) || 0), 0);
    const platforms = new Set(entries.map((e) => e.platform)).size;
    const rate = considered.length
      ? Math.round((validated.length / considered.length) * 100) : 0;
    const dist = SEV_ORDER.map((s) => ({ s, n: entries.filter((e) => e.severity === s).length }))
      .filter((d) => d.n > 0);
    const maxDist = Math.max(1, ...dist.map((d) => d.n));
    return {
      total: entries.length, validated: validated.length,
      crit: sevCount("Critical"), high: sevCount("High"), med: sevCount("Medium"),
      earnings, platforms, rate, dist, maxDist,
    };
  }, [entries]);

  const cvLine = useMemo(() => {
    if (!entries.length) return "Log findings to generate your CV line.";
    const sev = [];
    if (m.crit) sev.push(`${m.crit} critical`);
    if (m.high) sev.push(`${m.high} high`);
    if (m.med) sev.push(`${m.med} medium`);
    let s = `${m.validated} validated finding${m.validated === 1 ? "" : "s"} across ${m.platforms} platform${m.platforms === 1 ? "" : "s"}`;
    if (sev.length) s += ` (${sev.join(", ")})`;
    if (m.earnings > 0) s += `, ${money(m.earnings)} in bounties`;
    return s + ".";
  }, [entries, m]);

  /* ── filtering + sort ── */
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return entries
      .filter((e) =>
        (fPlatform === "All" || e.platform === fPlatform) &&
        (fSeverity === "All" || e.severity === fSeverity) &&
        (fStatus === "All" || e.status === fStatus) &&
        (!needle ||
          [e.title, e.project, e.tags, e.notes].join(" ").toLowerCase().includes(needle)))
      .sort((a, b) => {
        if (a.date !== b.date) return (b.date || "").localeCompare(a.date || "");
        return SEV_ORDER.indexOf(a.severity) - SEV_ORDER.indexOf(b.severity);
      });
  }, [entries, q, fPlatform, fSeverity, fStatus]);

  /* ── actions ── */
  const save = () => {
    const d = modal;
    if (!d.title.trim()) return;
    const clean = { ...d, payout: d.payout === "" ? null : Number(d.payout) };
    if (d.id) commit(entries.map((e) => (e.id === d.id ? clean : e)));
    else commit([{ ...clean, id: uid() }, ...entries]);
    setModal(null);
  };
  const remove = (id) => { commit(entries.filter((e) => e.id !== id)); setConfirmDel(null); };

  const sig = (e) => `${e.platform}|${e.project}|${e.title}`.toLowerCase().trim();
  const normalize = (raw) => ({
    id: raw.id || uid(),
    date: raw.date || "",
    platform: PLATFORMS.includes(raw.platform) ? raw.platform : "Other",
    project: String(raw.project || ""),
    title: String(raw.title || "Untitled finding"),
    severity: SEV_ORDER.includes(raw.severity) ? raw.severity : "N/A",
    status: STATUS[raw.status] ? raw.status : "New",
    payout: raw.payout === "" || raw.payout == null ? null : Number(raw.payout),
    url: String(raw.url || ""),
    tags: String(raw.tags || ""),
    notes: String(raw.notes || ""),
  });
  const doImport = () => {
    let parsed;
    try { parsed = JSON.parse(imp.text); }
    catch { setImp({ ...imp, msg: "That isn't valid JSON. Paste an array of findings." }); return; }
    if (!Array.isArray(parsed)) {
      setImp({ ...imp, msg: "Expected a JSON array, e.g. [ { \"title\": … }, … ]." }); return;
    }
    const seen = new Set(entries.map(sig));
    const fresh = [];
    let dupes = 0;
    for (const raw of parsed) {
      const e = normalize(raw);
      if (seen.has(sig(e))) { dupes++; continue; }
      seen.add(sig(e)); fresh.push(e);
    }
    if (fresh.length) commit([...fresh, ...entries]);
    setImp({ text: "", msg: `Imported ${fresh.length} new · skipped ${dupes} duplicate${dupes === 1 ? "" : "s"}.` });
  };
  const onImportFile = (file) => {
    const r = new FileReader();
    r.onload = () => setImp({ text: String(r.result || ""), msg: "" });
    r.readAsText(file);
  };

  const copyCV = async () => {
    try { await navigator.clipboard.writeText(cvLine); } catch {}
    setCopied(true); setTimeout(() => setCopied(false), 1400);
  };
  const download = (name, text, type) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
  };
  const exportJSON = () => download("findings.json", JSON.stringify(entries, null, 2), "application/json");
  const exportCSV = () => {
    const cols = ["date", "platform", "project", "title", "severity", "status", "payout", "url", "tags", "notes"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [cols.join(","), ...entries.map((e) => cols.map((c) => esc(e[c])).join(","))];
    download("findings.csv", rows.join("\n"), "text/csv");
  };

  const F = { fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" };
  const MONO = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" };

  if (loading)
    return <div style={{ ...F, background: C.ink, color: C.mid }}
      className="min-h-screen flex items-center justify-center text-sm">Loading findings…</div>;

  return (
    <div style={{ ...F, background: C.ink, color: C.hi }} className="min-h-screen w-full">
      <style>{`
        .fc *::placeholder{color:${C.lo}}
        .fc input,.fc select,.fc textarea{color:${C.hi};background:${C.ink};border:1px solid ${C.border};border-radius:8px}
        .fc input:focus-visible,.fc select:focus-visible,.fc textarea:focus-visible,
        .fc button:focus-visible{outline:2px solid ${C.indigo};outline-offset:2px}
        .fc select option{background:${C.panel}}
        .fc ::-webkit-scrollbar{width:10px;height:10px}
        .fc ::-webkit-scrollbar-thumb{background:${C.border};border-radius:10px}
        @media (prefers-reduced-motion:reduce){.fc *{transition:none!important}}
        .fc-row:hover{background:${C.panel2}}
      `}</style>

      <div className="fc max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-9">

        {/* header */}
        <header className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <div className="flex items-center gap-2" style={{ color: C.indigo }}>
              <ShieldAlert size={18} />
              <span style={MONO} className="text-xs tracking-widest uppercase">security · ledger</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold mt-1 tracking-tight">Findings</h1>
            <p style={{ color: C.mid }} className="text-sm mt-1">
              Every submission, severity, and payout in one place.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setImp({ text: "", msg: "" })} style={{ background: C.panel, border: `1px solid ${C.border}` }}
              className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg hover:brightness-125">
              <Upload size={14} /> Import
            </button>
            <button onClick={exportCSV} style={{ background: C.panel, border: `1px solid ${C.border}` }}
              className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg hover:brightness-125">
              <Download size={14} /> CSV
            </button>
            <button onClick={exportJSON} style={{ background: C.panel, border: `1px solid ${C.border}` }}
              className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg hover:brightness-125">
              <Download size={14} /> JSON
            </button>
            <button onClick={() => setModal(emptyDraft())}
              style={{ background: C.indigo, color: "#0B0E14" }}
              className="flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-lg hover:brightness-110">
              <Plus size={16} /> Add finding
            </button>
          </div>
        </header>

        {!storageOk && (
          <div style={{ background: "#2a1f12", border: "1px solid #5a3d16", color: "#FFC94D" }}
            className="flex items-start gap-2 text-xs px-3 py-2.5 rounded-lg mb-5">
            <AlertCircle size={15} className="mt-px shrink-0" />
            <span>localStorage unavailable (private/incognito mode?). Changes won't persist — use Export to save your data.</span>
          </div>
        )}

        {/* signature: the CV credential line */}
        <section style={{ background: C.panel, border: `1px solid ${C.border}` }}
          className="rounded-2xl p-5 sm:p-6 mb-5">
          <div className="flex items-center justify-between mb-3">
            <span style={{ color: C.lo }} className="text-[11px] tracking-widest uppercase">CV credential</span>
            <button onClick={copyCV} style={{ color: copied ? C.emerald : C.mid }}
              className="flex items-center gap-1.5 text-xs hover:brightness-125">
              {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy line"}
            </button>
          </div>
          <p className="text-lg sm:text-xl leading-snug font-medium" style={{ color: C.hi }}>{cvLine}</p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5">
            <Stat label="Validated" value={m.validated} />
            <Stat label="Critical" value={m.crit} color={SEV.Critical} />
            <Stat label="High" value={m.high} color={SEV.High} />
            <Stat label="Bounties" value={money(m.earnings)} color={C.emerald} mono />
            <Stat label="Platforms" value={m.platforms} />
            <Stat label="Validation rate" value={m.rate + "%"} />
          </div>

          {m.dist.length > 0 && (
            <div className="mt-5 pt-5" style={{ borderTop: `1px solid ${C.border}` }}>
              <span style={{ color: C.lo }} className="text-[11px] tracking-widest uppercase">By severity</span>
              <div className="mt-3 space-y-2">
                {m.dist.map((d) => (
                  <div key={d.s} className="flex items-center gap-3">
                    <span style={{ color: SEV[d.s], ...MONO }} className="text-xs w-16 shrink-0">{d.s}</span>
                    <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: C.panel2 }}>
                      <div className="h-full rounded-full" style={{ width: `${(d.n / m.maxDist) * 100}%`, background: SEV[d.s] }} />
                    </div>
                    <span style={{ color: C.mid, ...MONO }} className="text-xs w-6 text-right">{d.n}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* filters */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={15} style={{ color: C.lo }} className="absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, project, tags…"
              className="w-full text-sm pl-9 pr-3 py-2" />
          </div>
          <Select value={fPlatform} onChange={setFPlatform} options={["All", ...PLATFORMS]} />
          <Select value={fSeverity} onChange={setFSeverity} options={["All", ...SEV_ORDER]} />
          <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="text-sm px-3 py-2">
            <option value="All">All status</option>
            {Object.entries(STATUS_GROUPS).map(([g, arr]) => (
              <optgroup key={g} label={g}>
                {arr.map((s) => <option key={s} value={s}>{s}</option>)}
              </optgroup>
            ))}
          </select>
        </div>

        {/* list */}
        <div style={{ background: C.panel, border: `1px solid ${C.border}` }} className="rounded-2xl overflow-hidden">
          {shown.length === 0 ? (
            <div className="text-center py-16 px-6">
              <p className="text-sm" style={{ color: C.mid }}>
                {entries.length === 0 ? "No findings yet." : "Nothing matches these filters."}
              </p>
              {entries.length === 0 && (
                <button onClick={() => setModal(emptyDraft())} style={{ color: C.indigo }}
                  className="text-sm mt-2 hover:underline">Add your first finding →</button>
              )}
            </div>
          ) : shown.map((e) => (
            <div key={e.id} className="fc-row flex items-stretch transition-colors"
              style={{ borderBottom: `1px solid ${C.border}` }}>
              <div style={{ background: SEV[e.severity], width: 4 }} className="shrink-0" />
              <div className="flex-1 min-w-0 px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge text={e.severity} color={SEV[e.severity]} />
                      <span className="font-medium truncate" style={{ color: C.hi }}>{e.title}</span>
                      {e.url && <a href={e.url} target="_blank" rel="noreferrer"
                        style={{ color: C.lo }} className="hover:brightness-150"><ExternalLink size={13} /></a>}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap text-xs" style={{ color: C.mid }}>
                      <span style={MONO}>{e.platform}</span>
                      {e.project && <><span style={{ color: C.lo }}>·</span><span>{e.project}</span></>}
                      {e.date && <><span style={{ color: C.lo }}>·</span><span style={MONO}>{e.date}</span></>}
                      {e.tags && e.tags.split(",").filter(Boolean).map((t, i) => (
                        <span key={i} style={{ background: C.panel2, color: C.lo }} className="px-1.5 py-0.5 rounded">{t.trim()}</span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {e.payout != null && <span style={{ color: C.emerald, ...MONO }} className="text-sm">{money(e.payout)}</span>}
                    <Badge text={e.status} color={STATUS[e.status]} soft />
                    <div className="flex items-center gap-1">
                      <button onClick={() => setModal({ ...e, payout: e.payout ?? "" })}
                        style={{ color: C.lo }} className="p-1.5 rounded hover:brightness-150" aria-label="Edit">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => setConfirmDel(e.id)}
                        style={{ color: C.lo }} className="p-1.5 rounded hover:brightness-150" aria-label="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
                {confirmDel === e.id && (
                  <div className="flex items-center gap-2 mt-2.5 text-xs">
                    <span style={{ color: SEV.Critical }}>Delete this finding?</span>
                    <button onClick={() => remove(e.id)} style={{ color: SEV.Critical }} className="font-semibold hover:underline">Yes, delete</button>
                    <button onClick={() => setConfirmDel(null)} style={{ color: C.mid }} className="hover:underline">Cancel</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs mt-4" style={{ color: C.lo }}>
          {shown.length} of {entries.length} shown{storageOk ? " · saved to localStorage" : ""}
        </p>
      </div>

      {/* modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ background: "rgba(0,0,0,.6)" }} onClick={() => setModal(null)}>
          <div className="fc w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto"
            style={{ background: C.panel, border: `1px solid ${C.border}` }} onClick={(ev) => ev.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 sticky top-0"
              style={{ background: C.panel, borderBottom: `1px solid ${C.border}` }}>
              <h2 className="font-semibold">{modal.id ? "Edit finding" : "Add finding"}</h2>
              <button onClick={() => setModal(null)} style={{ color: C.mid }}><X size={18} /></button>
            </div>
            <div className="p-5 space-y-4">
              <Field label="Title">
                <input value={modal.title} onChange={(e) => setModal({ ...modal, title: e.target.value })}
                  placeholder="e.g. Reentrancy in withdraw()" className="w-full text-sm px-3 py-2" autoFocus />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Platform">
                  <select value={modal.platform} onChange={(e) => setModal({ ...modal, platform: e.target.value })}
                    className="w-full text-sm px-3 py-2">{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select>
                </Field>
                <Field label="Project / protocol">
                  <input value={modal.project} onChange={(e) => setModal({ ...modal, project: e.target.value })}
                    placeholder="optional" className="w-full text-sm px-3 py-2" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Severity">
                  <select value={modal.severity} onChange={(e) => setModal({ ...modal, severity: e.target.value })}
                    className="w-full text-sm px-3 py-2">{SEV_ORDER.map((s) => <option key={s}>{s}</option>)}</select>
                </Field>
                <Field label="Status">
                  <select value={modal.status} onChange={(e) => setModal({ ...modal, status: e.target.value })}
                    className="w-full text-sm px-3 py-2">
                    {Object.entries(STATUS_GROUPS).map(([g, arr]) => (
                      <optgroup key={g} label={`${g} report`}>
                        {arr.map((s) => <option key={s}>{s}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Payout (USD)">
                  <input type="number" value={modal.payout} onChange={(e) => setModal({ ...modal, payout: e.target.value })}
                    placeholder="leave blank if none" className="w-full text-sm px-3 py-2" />
                </Field>
                <Field label="Date">
                  <input type="date" value={modal.date} onChange={(e) => setModal({ ...modal, date: e.target.value })}
                    className="w-full text-sm px-3 py-2" />
                </Field>
              </div>
              <Field label="Report URL">
                <input value={modal.url} onChange={(e) => setModal({ ...modal, url: e.target.value })}
                  placeholder="https://…" className="w-full text-sm px-3 py-2" />
              </Field>
              <Field label="Tags (comma-separated)">
                <input value={modal.tags} onChange={(e) => setModal({ ...modal, tags: e.target.value })}
                  placeholder="reentrancy, oracle, access-control" className="w-full text-sm px-3 py-2" />
              </Field>
              <Field label="Notes">
                <textarea value={modal.notes} onChange={(e) => setModal({ ...modal, notes: e.target.value })}
                  rows={3} className="w-full text-sm px-3 py-2 resize-none" />
              </Field>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-4 sticky bottom-0"
              style={{ background: C.panel, borderTop: `1px solid ${C.border}` }}>
              <button onClick={() => setModal(null)} style={{ color: C.mid }} className="text-sm px-4 py-2">Cancel</button>
              <button onClick={save} disabled={!modal.title.trim()}
                style={{ background: modal.title.trim() ? C.indigo : C.border, color: modal.title.trim() ? "#0B0E14" : C.lo }}
                className="text-sm font-semibold px-4 py-2 rounded-lg">
                {modal.id ? "Save changes" : "Add finding"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* import modal */}
      {imp && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ background: "rgba(0,0,0,.6)" }} onClick={() => setImp(null)}>
          <div className="fc w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl"
            style={{ background: C.panel, border: `1px solid ${C.border}` }} onClick={(ev) => ev.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${C.border}` }}>
              <h2 className="font-semibold">Import findings</h2>
              <button onClick={() => setImp(null)} style={{ color: C.mid }}><X size={18} /></button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs" style={{ color: C.mid }}>
                Paste a JSON array, or load a <code style={MONO}>.json</code> file. New entries merge in;
                duplicates (same platform + project + title) are skipped, so re-importing is safe.
              </p>
              <label style={{ background: C.ink, border: `1px solid ${C.border}`, color: C.mid }}
                className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg cursor-pointer hover:brightness-125 w-fit">
                <Upload size={14} /> Load .json file
                <input type="file" accept=".json,application/json" className="hidden"
                  onChange={(e) => e.target.files[0] && onImportFile(e.target.files[0])} />
              </label>
              <textarea value={imp.text} onChange={(e) => setImp({ ...imp, text: e.target.value, msg: "" })}
                rows={8} placeholder='[ { "platform": "Immunefi", "title": "…", "severity": "High", "status": "Triaged" } ]'
                className="w-full text-xs px-3 py-2 resize-none" style={MONO} />
              {imp.msg && (
                <p className="text-xs" style={{ color: imp.msg.startsWith("Imported") ? C.emerald : SEV.Critical }}>{imp.msg}</p>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-4" style={{ borderTop: `1px solid ${C.border}` }}>
              <button onClick={() => setImp(null)} style={{ color: C.mid }} className="text-sm px-4 py-2">Done</button>
              <button onClick={doImport} disabled={!imp.text.trim()}
                style={{ background: imp.text.trim() ? C.indigo : C.border, color: imp.text.trim() ? "#0B0E14" : C.lo }}
                className="text-sm font-semibold px-4 py-2 rounded-lg">Import</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, color, mono }) {
  return (
    <div style={{ background: C.ink, border: `1px solid ${C.border}` }} className="rounded-xl px-3 py-2.5">
      <div className="text-xl font-bold leading-none"
        style={{ color: color || C.hi, fontFamily: mono ? "ui-monospace, monospace" : undefined }}>{value}</div>
      <div className="text-[11px] mt-1.5" style={{ color: C.lo }}>{label}</div>
    </div>
  );
}

function Badge({ text, color, soft }) {
  return (
    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap"
      style={soft
        ? { color, border: `1px solid ${color}55`, background: `${color}14` }
        : { color: "#0B0E14", background: color }}>
      {text}
    </span>
  );
}

function Select({ value, onChange, options }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="text-sm px-3 py-2">
      {options.map((o) => <option key={o} value={o}>{o === "All" ? "All" : o}</option>)}
    </select>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs block mb-1.5" style={{ color: C.mid }}>{label}</span>
      {children}
    </label>
  );
}
