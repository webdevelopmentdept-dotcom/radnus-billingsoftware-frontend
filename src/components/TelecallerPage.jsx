import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const API = import.meta.env.VITE_API_URL;
const COURIERS = ["DTDC", "Delhivery", "India Post", "Professional", "Blue Dart", "Other"];
const TABS = [
  { key: "draft", label: "Draft" },
  { key: "awaiting", label: "Awaiting" },
  { key: "completed", label: "Completed" },
];

const emptyForm = {
  name: "", contact: "", email: "", district: "", taluk: "",
  make: "", model: "", visualIssues: [], approxAmount: "",
  deliveryMode: "courier", expectedDate: "", transferStoreId: "",
};

const input = {
  width: "100%", height: 38, padding: "0 10px", border: "1px solid #d9dee7",
  borderRadius: 8, fontSize: 14, boxSizing: "border-box", background: "#fff",
};
const label = { display: "block", fontSize: 12.5, fontWeight: 600, color: "#374151", marginBottom: 4 };
const btn = (bg, color = "#fff") => ({
  background: bg, color, border: "none", borderRadius: 8, padding: "8px 14px",
  fontWeight: 600, fontSize: 13, cursor: "pointer",
});
const todayStr = () => new Date().toLocaleDateString("en-CA");
const daysOld = (d) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN") : "—");
// expected date innaiku-ku munnaadi irundha evlo naal overdue
const overdueDays = (d) => {
  if (!d) return 0;
  return Math.round((new Date(todayStr()) - new Date(String(d).slice(0, 10))) / 86400000);
};
const STATUS_STYLE = {
  draft: { bg: "#fef3c7", fg: "#b45309", text: "Draft" },
  awaiting: { bg: "#dbeafe", fg: "#1d4ed8", text: "Awaiting" },
  taken: { bg: "#ede9fe", fg: "#6d28d9", text: "With Billing" },
  completed: { bg: "#dcfce7", fg: "#15803d", text: "Completed" },
};

/* ======================= MOBILE-ONLY RESPONSIVE CSS =======================
   Desktop-la ethuvum maaradhu. Ellam @media (max-width: 768px) kulla mattum.
   Table row-kal mobile-la card-a maarum (data-label use panni). */
const MOBILE_CSS = `
@media (max-width: 768px) {
  /* top bar */
  .tc-topbar { padding: 10px 12px !important; gap: 8px !important; flex-wrap: wrap !important; }
  .tc-topbar .tc-title { font-size: 16px !important; }
  .tc-topbar .tc-user { font-size: 12px !important; }

  /* page padding */
  .tc-wrap { padding: 12px !important; }

  /* stat cards — 2 per row */
  .tc-stats { gap: 8px !important; }
  .tc-stats > div { flex: 1 1 calc(50% - 4px) !important; min-width: 0 !important; padding: 8px 12px !important; }
  .tc-stats > div > div:first-child { font-size: 11px !important; }
  .tc-stats > div > div:last-child { font-size: 22px !important; }

  /* reminders */
  .tc-note { font-size: 12.5px !important; padding: 8px 10px !important; }

  /* tabs + actions */
  .tc-actions { gap: 8px !important; }
  .tc-tabs { display: flex; gap: 8px; width: 100%; overflow-x: auto; padding-bottom: 2px; -webkit-overflow-scrolling: touch; }
  .tc-tabs button { flex: 1 0 auto; white-space: nowrap; }
  .tc-search { width: 100% !important; margin-left: 0 !important; flex: 1 1 100% !important; }
  .tc-date { flex: 1 1 calc(50% - 4px) !important; width: auto !important; min-width: 0 !important; }
  .tc-newbtn { flex: 1 1 100% !important; padding: 10px 14px !important; }

  /* table -> cards */
  .tc-tablewrap { background: transparent !important; border: none !important; overflow: visible !important; }
  .tc-table, .tc-table tbody, .tc-table tr, .tc-table td { display: block; width: 100%; box-sizing: border-box; }
  .tc-table thead { display: none; }
  .tc-table tr {
    background: #fff; border: 1px solid #e2e8f0 !important; border-radius: 12px;
    margin-bottom: 12px; padding: 6px 0; overflow: hidden;
  }
  .tc-table td {
    display: flex !important; justify-content: space-between; align-items: flex-start; gap: 14px;
    padding: 7px 14px !important; text-align: right; max-width: none !important;
    white-space: normal !important; word-break: break-word;
  }
  .tc-table td::before {
    content: attr(data-label); flex-shrink: 0; font-weight: 700; color: #64748b;
    font-size: 12px; text-align: left; min-width: 64px; padding-top: 1px;
  }
  .tc-table td > * { text-align: right; }
  .tc-table td.tc-actioncell {
    flex-wrap: wrap; justify-content: flex-start; text-align: left; border-top: 1px dashed #e2e8f0;
    margin-top: 4px; padding-top: 10px !important;
  }
  .tc-table td.tc-actioncell::before { flex-basis: 100%; }
  .tc-table td.tc-actioncell > * { text-align: left; }
  .tc-table td.tc-actioncell button { margin-bottom: 4px; }
  .tc-table td.tc-empty { display: block !important; text-align: center; }
  .tc-table td.tc-empty::before { content: none; }
  .tc-table tr.tc-emptyrow { padding: 4px 0; }

  /* modals */
  .tc-modal-overlay { padding: 8px !important; }
  .tc-modal-head { padding: 12px 14px !important; }
  .tc-modal-body { padding: 14px !important; }
  .tc-modal-btns { flex-wrap: wrap; }
  .tc-modal-btns button { flex: 1 1 auto; }
}
`;

/* ======================= MAIN PAGE ======================= */
const TelecallerPage = () => {
  const navigate = useNavigate();
  const user = JSON.parse(sessionStorage.getItem("user") || "{}");

  const [tab, setTab] = useState("draft");
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ draft: 0, awaiting: 0, completed: 0 });
  const [loading, setLoading] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [stats, setStats] = useState({ today: 0, month: 0, returnedMonth: 0 });
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [resched, setResched] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);     // entry being edited
  const [podFor, setPodFor] = useState(null);       // entry for POD modal

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/api/telecaller/mine`, { params: { tab, q, from, to } });
      setItems(res.data.items || []);
      setCounts(res.data.counts || { draft: 0, awaiting: 0, completed: 0 });
      setStats(res.data.stats || { today: 0, month: 0, returnedMonth: 0 });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [tab, q, from, to]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  useEffect(() => {
    axios.get(`${API}/api/stores/mine`)
      .then((r) => setStoreName(r.data?.store?.name || ""))
      .catch(() => { });
  }, []);

  const logout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    navigate("/");
  };

  const markReceived = async (e) => {
    if (!window.confirm(`Mark #${e.serialNo} (${e.customer?.name}) as received?`)) return;
    try {
      await axios.put(`${API}/api/telecaller/${e._id}/received`);
      load();
    } catch (err) {
      alert(err.response?.data?.message || "Could not mark as received");
      load();
    }
  };

  const cancelEntry = async (e) => {
    if (!window.confirm(`Cancel entry #${e.serialNo} (${e.customer?.name})?`)) return;
    try {
      await axios.put(`${API}/api/telecaller/${e._id}/cancel`);
      load();
    } catch (err) {
      alert(err.response?.data?.message || "Cancel failed");
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f1f5f9" }}>
      <style>{MOBILE_CSS}</style>

      {/* top bar */}
      <div className="tc-topbar" style={{ background: "#0f172a", color: "#fff", padding: "12px 24px", display: "flex", alignItems: "center", gap: 14 }}>
        <div className="tc-title" style={{ fontWeight: 800, fontSize: 18 }}>📞 Telecaller</div>
        {storeName && (
          <span style={{ background: "rgba(255,255,255,.12)", padding: "3px 10px", borderRadius: 999, fontSize: 12 }}>
            {storeName}
          </span>
        )}
        <div className="tc-user" style={{ marginLeft: "auto", fontSize: 13, opacity: 0.85 }}>{user.name || user.username}</div>
        <button style={btn("#dc2626")} onClick={logout}>Logout</button>
      </div>

      <div className="tc-wrap" style={{ maxWidth: 1200, margin: "0 auto", padding: 20 }}>

        {/* quick stats */}
        <div className="tc-stats" style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
          {[["Completed today", stats.today, "#15803d"], ["Completed this month", stats.month, "#4f46e5"], ["Returned this month", stats.returnedMonth || 0, "#dc2626"]].map(([l, v, c]) => (
            <div key={l} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: "10px 18px", minWidth: 170 }}>
              <div style={{ fontSize: 12, color: "#64748b", fontWeight: 700 }}>{l}</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: c }}>{v}</div>
            </div>
          ))}
        </div>

        {/* reminders */}
        {counts.draft > 0 && (() => {
          const old = tab === "draft" ? items.filter((x) => daysOld(x.createdAt) >= 3).length : 0;
          return (
            <div className="tc-note" style={{ background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", padding: "8px 14px", borderRadius: 10, marginBottom: 12, fontSize: 13.5 }}>
              ⏳ <b>{counts.draft}</b> draft{counts.draft > 1 ? "s" : ""} waiting for POD
              {old > 0 && <> ({old} over 3 days)</>}. Drafts older than 15 days are cancelled automatically.
            </div>
          );
        })()}
        {tab !== "awaiting" && counts.awaiting > 0 && (
          <div className="tc-note" style={{ background: "#eff6ff", border: "1px solid #bfdbfe", color: "#1e40af", padding: "8px 14px", borderRadius: 10, marginBottom: 12, fontSize: 13.5, cursor: "pointer" }}
            onClick={() => setTab("awaiting")}>
            📋 {counts.awaiting} in Awaiting. Check walk-in dates and courier status.
          </div>
        )}

        {/* tabs + actions */}
        <div className="tc-actions" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 14 }}>
          <div className="tc-tabs" style={{ display: "contents" }}>
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                style={{
                  ...btn(tab === t.key ? "#4f46e5" : "#fff", tab === t.key ? "#fff" : "#334155"),
                  border: "1px solid #cbd5e1",
                }}
              >
                {t.label} <b>({counts[t.key] ?? 0})</b>
              </button>
            ))}
          </div>
          <input
            className="tc-search"
            style={{ ...input, width: 240, marginLeft: "auto" }}
            placeholder="Search name / contact"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {tab === "completed" && (
            <>
              <input className="tc-date" type="date" style={{ ...input, width: 150 }} value={from} max={to || todayStr()} onChange={(e) => setFrom(e.target.value)} title="From (completed date)" />
              <input className="tc-date" type="date" style={{ ...input, width: 150 }} value={to} min={from} max={todayStr()} onChange={(e) => setTo(e.target.value)} title="To (completed date)" />
              {(from || to) && <button style={btn("#e2e8f0", "#0f172a")} onClick={() => { setFrom(""); setTo(""); }}>Clear</button>}
            </>
          )}
          <button className="tc-newbtn" style={btn("#16a34a")} onClick={() => { setEditing(null); setFormOpen(true); }}>
            + New Entry
          </button>
        </div>

        {/* table */}
        <div className="tc-tablewrap" style={{ background: "#fff", borderRadius: 12, overflowX: "auto", border: "1px solid #e2e8f0" }}>
          <table className="tc-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
            <thead>
              <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                {["S.No", "Customer", "Device", "Issues", "Approx ₹", "Mode", "Status", "Action"].map((h) => (
                  <th key={h} style={{ padding: "10px 12px", fontWeight: 700, color: "#475569", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr className="tc-emptyrow"><td className="tc-empty" colSpan={8} style={{ padding: 20, textAlign: "center", color: "#64748b" }}>Loading…</td></tr>
              )}
              {!loading && items.length === 0 && (
                <tr className="tc-emptyrow"><td className="tc-empty" colSpan={8} style={{ padding: 24, textAlign: "center", color: "#94a3b8" }}>No entries</td></tr>
              )}
              {!loading && items.map((e) => {
                const st = STATUS_STYLE[e.status] || STATUS_STYLE.draft;
                const stale = e.status === "draft" && daysOld(e.createdAt) >= 3;
                const editable = (e.status === "draft" || e.status === "awaiting") && !e.receivedAt;
                const canEditReceived = e.status === "awaiting" && e.deliveryMode === "courier" && !!e.receivedAt;
                return (
                  <tr key={e._id} style={{ borderTop: "1px solid #f1f5f9", background: (stale || e.returned) ? "#fff7f7" : undefined }}>
                    <td data-label="S.No" style={{ padding: "10px 12px", fontWeight: 700 }}>{e.serialNo}</td>
                    <td data-label="Customer" style={{ padding: "10px 12px" }}>
                      <div style={{ fontWeight: 600 }}>{e.customer?.name}</div>
                      {e.fromStoreId && (
                        <span style={{ background: "#e0f2fe", color: "#0369a1", padding: "1px 8px", borderRadius: 999, fontSize: 11.5, fontWeight: 700 }}>
                          → {e.storeId?.name || "Other store"}
                        </span>
                      )}
                      <div style={{ color: "#64748b", fontSize: 12 }}>
                        {e.customer?.contact} · {e.customer?.taluk}, {e.customer?.district}
                      </div>
                    </td>
                    <td data-label="Device" style={{ padding: "10px 12px" }}>{[e.device?.make, e.device?.model].filter(Boolean).join(" ") || "—"}</td>
                    <td data-label="Issues" style={{ padding: "10px 12px", maxWidth: 220 }}>{(e.visualIssues || []).join(", ") || "—"}</td>
                    <td data-label="Approx ₹" style={{ padding: "10px 12px" }}>{e.approxAmount ? `₹${e.approxAmount}` : "—"}</td>
                    <td data-label="Mode" style={{ padding: "10px 12px" }}>
                      {e.deliveryMode === "walkin" ? (
                        <>Walk-in<div style={{ fontSize: 12, color: "#64748b" }}>{fmtDate(e.expectedDate)}</div></>
                      ) : (
                        <>Courier{e.courierName && <div style={{ fontSize: 12, color: "#64748b" }}>{e.courierName}{e.awb ? ` · ${e.awb}` : ""}</div>}</>
                      )}
                    </td>
                    <td data-label="Status" style={{ padding: "10px 12px" }}>
                      <div>
                        <span style={{ background: st.bg, color: st.fg, padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
                          {st.text}
                        </span>
                        {stale && <div style={{ color: "#dc2626", fontSize: 12, marginTop: 3 }}>⚠ {daysOld(e.createdAt)} days, POD pending</div>}
                        {e.status === "awaiting" && e.deliveryMode === "walkin" && overdueDays(e.expectedDate) > 0 && (
                          <div style={{ color: "#dc2626", fontSize: 12, marginTop: 3, fontWeight: 600 }}>
                            ⚠ Visit date passed ({overdueDays(e.expectedDate)}d ago). Contact the customer again.
                          </div>
                        )}
                        {e.status === "awaiting" && e.deliveryMode === "courier" && !e.receivedAt && e.podAt && daysOld(e.podAt) >= 5 && (
                          <div style={{ color: "#dc2626", fontSize: 12, marginTop: 3 }}>⚠ Courier not received in {daysOld(e.podAt)} days</div>
                        )}
                        {e.status === "completed" && e.jobSheetNo && <div style={{ fontSize: 12, color: "#15803d" }}>{e.jobSheetNo}</div>}
                        {e.status === "completed" && e.jobStatus && (() => {
                          const c = ({
                            Received: ["#e0f2fe", "#0369a1"],
                            Pending: ["#fef3c7", "#b45309"],
                            Repaired: ["#dcfce7", "#15803d"],
                            Delivered: ["#d1fae5", "#047857"],
                            "Delivered NR/NA": ["#fee2e2", "#b91c1c"],
                            Cancelled: ["#f1f5f9", "#475569"],
                          })[e.jobStatus] || ["#f1f5f9", "#475569"];
                          return (
                            <div style={{ marginTop: 4 }}>
                              <span style={{ background: c[0], color: c[1], padding: "2px 9px", borderRadius: 999, fontSize: 11.5, fontWeight: 700 }}>
                                🛠 {e.jobStatus}
                              </span>
                            </div>
                          );
                        })()}
                        {e.returned && (
                          <div style={{ marginTop: 4 }}>
                            <span style={{ background: "#fee2e2", color: "#b91c1c", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
                              ↩ Returned
                            </span>
                          </div>
                        )}
                        {e.deliveryMode === "courier" && e.receivedAt && e.status !== "completed" && (
                          <div style={{ fontSize: 12, color: "#166534", marginTop: 3 }}>
                            ✓ Received by <b>{e.receivedByName || "—"}</b>
                            <div style={{ color: "#64748b" }}>
                              {new Date(e.receivedAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td data-label="Action" className="tc-actioncell" style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                      {e.deliveryMode === "walkin" && e.status === "awaiting" && (
                        <button
                          style={{ ...btn(overdueDays(e.expectedDate) > 0 ? "#dc2626" : "#4f46e5"), marginRight: 6 }}
                          onClick={() => setResched(e)}
                        >
                          Re-schedule
                        </button>
                      )}
                      {canEditReceived && (
                        <button style={{ ...btn("#e2e8f0", "#0f172a"), marginRight: 6 }} onClick={() => { setEditing(e); setFormOpen(true); }}>Edit</button>
                      )}
                      {e.deliveryMode === "courier" && e.status === "awaiting" && !e.receivedAt && (
                        <button style={{ ...btn("#f59e0b"), marginRight: 6 }} onClick={() => markReceived(e)}>Received</button>
                      )}
                      {e.deliveryMode === "courier" && editable && (
                        <button style={{ ...btn("#4f46e5"), marginRight: 6 }} onClick={() => setPodFor(e)}>
                          {e.pod?.url ? "Edit POD" : "Upload POD"}
                        </button>
                      )}
                      {editable && (
                        <>
                          <button style={{ ...btn("#e2e8f0", "#0f172a"), marginRight: 6 }} onClick={() => { setEditing(e); setFormOpen(true); }}>Edit</button>
                          <button style={btn("#fee2e2", "#b91c1c")} onClick={() => cancelEntry(e)}>Cancel</button>
                        </>
                      )}
                      {!editable && !(e.deliveryMode === "walkin" && e.status === "awaiting") && !(e.deliveryMode === "courier" && e.status === "awaiting" && !e.receivedAt) && (
                        <span style={{ fontSize: 12.5, color: "#64748b" }}>
                          {e.status === "completed" && !e.returned && `✅ Job sheet created${e.jobSheetNo ? ` (${e.jobSheetNo})` : ""}`}
                          {e.status === "completed" && e.returned && (
                            <span style={{ color: "#b91c1c" }}>
                              ↩ Returned{e.returnReason ? ` – ${e.returnReason}` : ""}
                              {e.returnNote && <div style={{ fontSize: 11.5, color: "#64748b", whiteSpace: "normal" }}>{e.returnNote}</div>}
                            </span>
                          )}
                          {e.status === "taken" && "🔒 Taken by billing"}
                          {e.status === "cancelled" && "✖ Cancelled"}
                          {e.status === "expired" && "⌛ Expired"}
                          {e.status === "awaiting" && e.receivedAt && "📦 Received, with billing"}
                        </span>
                      )}
                      {e.pod?.url && (
                        <a href={e.pod.url} target="_blank" rel="noreferrer" style={{ marginLeft: 8, fontSize: 12 }}>View POD</a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {formOpen && (
        <EntryForm
          entry={editing}
          onClose={() => setFormOpen(false)}
          onSaved={() => { setFormOpen(false); load(); }}
        />
      )}
      {resched && (
        <RescheduleModal
          entry={resched}
          onClose={() => setResched(null)}
          onSaved={() => { setResched(null); load(); }}
        />
      )}
      {podFor && (
        <PodModal
          entry={podFor}
          onClose={() => setPodFor(null)}
          onSaved={() => { setPodFor(null); load(); }}
        />
      )}
    </div>
  );
};

/* ======================= RE-SCHEDULE MODAL ======================= */
const RescheduleModal = ({ entry, onClose, onSaved }) => {
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!date) return alert("Select the new visit date");
    if (date < todayStr()) return alert("Date cannot be in the past");
    try {
      setSaving(true);
      await axios.put(`${API}/api/telecaller/${entry._id}/reschedule`, { expectedDate: date });
      onSaved();
    } catch (err) {
      alert(err.response?.data?.message || "Re-schedule failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Re-schedule – #${entry.serialNo} ${entry.customer?.name}`} onClose={onClose} width={420}>
      <div style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}>
        Previous date: <b>{fmtDate(entry.expectedDate)}</b>. After speaking with the customer, select the new visit date.
      </div>
      <label style={label}>New Visit Date *</label>
      <input style={input} type="date" min={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} />
      <div className="tc-modal-btns" style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        <button style={btn("#e2e8f0", "#0f172a")} onClick={onClose}>Close</button>
        <button style={btn("#4f46e5")} disabled={saving} onClick={submit}>{saving ? "Saving…" : "Save Date"}</button>
      </div>
    </Modal>
  );
};

/* ======================= MODAL SHELL ======================= */
const Modal = ({ title, onClose, children, width = 720 }) => (
  <div className="tc-modal-overlay" style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.6)", zIndex: 1050, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
    <div style={{ background: "#fff", borderRadius: 14, width: "100%", maxWidth: width, maxHeight: "92vh", overflowY: "auto" }}>
      <div className="tc-modal-head" style={{ padding: "14px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center" }}>
        <div style={{ fontWeight: 800, fontSize: 16 }}>{title}</div>
        <button onClick={onClose} style={{ marginLeft: "auto", border: "none", background: "none", fontSize: 22, cursor: "pointer" }}>×</button>
      </div>
      <div className="tc-modal-body" style={{ padding: 20 }}>{children}</div>
    </div>
  </div>
);

/* ======================= SEARCHABLE MULTI SELECT ======================= */
const SearchMultiSelect = ({ options, value, onChange, placeholder, hasError, onAdd }) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const boxRef = useRef(null);

  useEffect(() => {
    const h = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const filtered = options.filter((o) => o.toLowerCase().includes(text.trim().toLowerCase()));
  const toggle = (o) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  const addNew = async () => {
    const n = text.trim();
    if (!n || !onAdd) return;
    const saved = await onAdd(n);
    if (saved) { if (!value.includes(saved)) onChange([...value, saved]); setText(""); }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (filtered.length) { toggle(filtered[0]); setText(""); } else if (onAdd) { addNew(); }
    } else if (e.key === "Backspace" && !text && value.length) {
      onChange(value.slice(0, -1));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <div
        onClick={() => setOpen(true)}
        style={{
          ...input, height: "auto", minHeight: 38, display: "flex", flexWrap: "wrap", gap: 6,
          padding: "5px 8px", alignItems: "center", cursor: "text",
          borderColor: hasError ? "#dc2626" : "#d9dee7",
        }}
      >
        {value.map((v) => (
          <span key={v} style={{ background: "#eef2ff", color: "#4338ca", borderRadius: 999, padding: "2px 10px", fontSize: 12.5, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6 }}>
            {v}
            <span
              style={{ cursor: "pointer", fontWeight: 800 }}
              onClick={(e) => { e.stopPropagation(); toggle(v); }}
            >×</span>
          </span>
        ))}
        <input
          value={text}
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={value.length ? "Search more…" : placeholder}
          style={{ border: "none", outline: "none", flex: 1, minWidth: 130, fontSize: 14, background: "transparent" }}
        />
      </div>
      {open && (
        <div style={{
          position: "absolute", zIndex: 10, left: 0, right: 0, top: "100%", marginTop: 4,
          background: "#fff", border: "1px solid #d9dee7", borderRadius: 8, maxHeight: 220,
          overflowY: "auto", boxShadow: "0 8px 24px rgba(15,23,42,.15)",
        }}>
          {filtered.length === 0 && !onAdd && <div style={{ padding: 10, color: "#94a3b8", fontSize: 13 }}>No match</div>}
          {onAdd && text.trim() && !options.some((o) => o.toLowerCase() === text.trim().toLowerCase()) && (
            <div
              onMouseDown={(e) => e.preventDefault()}
              onClick={addNew}
              style={{ padding: "8px 12px", fontSize: 13.5, cursor: "pointer", color: "#16a34a", fontWeight: 700, borderBottom: "1px solid #f1f5f9" }}
            >
              ➕ Add "{text.trim()}" as new issue
            </div>
          )}
          {filtered.map((o) => {
            const on = value.includes(o);
            return (
              <div
                key={o}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle(o)}
                style={{
                  padding: "8px 12px", fontSize: 13.5, cursor: "pointer",
                  background: on ? "#eef2ff" : "#fff", color: on ? "#4338ca" : "#0f172a", fontWeight: on ? 700 : 500,
                }}
              >
                {on ? "✓ " : ""}{o}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ======================= SEARCHABLE SINGLE SELECT ======================= */
const SearchSelect = ({ options, value, onChange, placeholder, disabled, hasError, onAdd }) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const boxRef = useRef(null);

  useEffect(() => {
    const h = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) { setOpen(false); setText(""); }
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const q = text.trim().toLowerCase();
  const filtered = options.filter((o) => o.toLowerCase().includes(q));
  const exact = options.some((o) => o.toLowerCase() === q);

  const pick = (o) => { onChange(o); setText(""); setOpen(false); };
  const addNew = async () => {
    const n = text.trim();
    if (!n || !onAdd) return;
    const saved = await onAdd(n);
    if (saved) pick(saved);
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (filtered.length) pick(filtered[0]);
      else if (onAdd && q) addNew();
    } else if (e.key === "Escape") {
      setOpen(false); setText("");
    }
  };

  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <input
        style={{ ...input, borderColor: hasError ? "#dc2626" : "#d9dee7", paddingRight: 30, cursor: disabled ? "not-allowed" : "text" }}
        disabled={disabled}
        value={open ? text : value || ""}
        placeholder={open && value ? value : placeholder}
        onFocus={() => { setOpen(true); setText(""); }}
        onChange={(e) => { setText(e.target.value); setOpen(true); }}
        onKeyDown={onKeyDown}
      />
      <span style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#64748b", fontSize: 12 }}>▾</span>
      {open && !disabled && (
        <div style={{
          position: "absolute", zIndex: 20, left: 0, right: 0, top: "100%", marginTop: 4,
          background: "#fff", border: "1px solid #d9dee7", borderRadius: 8, maxHeight: 220,
          overflowY: "auto", boxShadow: "0 8px 24px rgba(15,23,42,.15)",
        }}>
          {onAdd && q && !exact && (
            <div
              onMouseDown={(e) => e.preventDefault()}
              onClick={addNew}
              style={{ padding: "8px 12px", fontSize: 13.5, cursor: "pointer", color: "#16a34a", fontWeight: 700, borderBottom: "1px solid #f1f5f9" }}
            >
              ➕ Add "{text.trim()}" as new
            </div>
          )}
          {filtered.length === 0 && !(onAdd && q) && <div style={{ padding: 10, color: "#94a3b8", fontSize: 13 }}>No match</div>}
          {filtered.map((o) => (
            <div
              key={o}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              style={{
                padding: "8px 12px", fontSize: 13.5, cursor: "pointer",
                background: o === value ? "#eef2ff" : "#fff", color: o === value ? "#4338ca" : "#0f172a", fontWeight: o === value ? 700 : 500,
              }}
            >
              {o}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ======================= ENTRY FORM ======================= */
const NAME_RE = /^[\p{L}\p{M} .'-]+$/u;
const MOBILE_RE = /^[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const errText = { color: "#dc2626", fontSize: 12, marginTop: 3 };

const EntryForm = ({ entry, onClose, onSaved }) => {
  const [form, setForm] = useState(() =>
    entry
      ? {
        name: entry.customer?.name || "",
        contact: entry.customer?.contact || "",
        email: entry.customer?.email || "",
        district: entry.customer?.district || "",
        taluk: entry.customer?.taluk || "",
        make: entry.device?.make || "",
        model: entry.device?.model || "",
        visualIssues: entry.visualIssues || [],
        approxAmount: entry.approxAmount || "",
        deliveryMode: entry.deliveryMode || "courier",
        expectedDate: entry.expectedDate ? String(entry.expectedDate).slice(0, 10) : "",
        transferStoreId: entry.fromStoreId ? String(entry.storeId?._id || "") : "",
      }
      : emptyForm
  );
  const [errors, setErrors] = useState({});
  const [districts, setDistricts] = useState([]);
  const [taluks, setTaluks] = useState([]);
  const [makes, setMakes] = useState([]);
  const [models, setModels] = useState([]);
  const [faults, setFaults] = useState([]);
  const [stores, setStores] = useState([]);
  const [myStoreId, setMyStoreId] = useState("");
  const [dup, setDup] = useState(null);
  const [saving, setSaving] = useState(false);

  // value maatha udane andha field-oda error clear aagum
  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  };
  const inp = (k) => ({ ...input, borderColor: errors[k] ? "#dc2626" : "#d9dee7" });
  const err = (k) => errors[k] && <div style={errText}>{errors[k]}</div>;

  /* ---- add new make / model / issue (saves to the shared master lists) ---- */
  const addMake = async () => {
    const val = (window.prompt("New make name:") || "").trim();
    if (!val) return;
    try {
      const r = await axios.post(`${API}/api/makes`, { name: val });
      const saved = r.data?.data;
      if (!saved) return;
      setMakes((m) => (m.some((x) => x.name === saved.name) ? m : [...m, saved].sort((a, b) => a.name.localeCompare(b.name))));
      setForm((f) => ({ ...f, make: saved.name, model: "" }));
      setErrors((x) => ({ ...x, make: undefined }));
    } catch (e) { alert(e.response?.data?.message || "Could not add make"); }
  };

  const addModel = async () => {
    if (!form.make) return;
    const val = (window.prompt(`New model name for ${form.make}:`) || "").trim();
    if (!val) return;
    try {
      const r = await axios.post(`${API}/api/models`, { name: val, make: form.make });
      const saved = r.data?.data;
      if (!saved) return;
      setModels((m) => (m.some((x) => x.name === saved.name) ? m : [...m, saved]));
      set("model", saved.name);
    } catch (e) { alert(e.response?.data?.message || "Could not add model"); }
  };

  const addMakeByName = async (val) => {
    try {
      const r = await axios.post(`${API}/api/makes`, { name: val });
      const saved = r.data?.data;
      if (!saved) return null;
      setMakes((m) => (m.some((x) => x.name === saved.name) ? m : [...m, saved].sort((a, b) => a.name.localeCompare(b.name))));
      return saved.name;
    } catch (e) { alert(e.response?.data?.message || "Could not add make"); return null; }
  };

  const addModelByName = async (val) => {
    if (!form.make) return null;
    try {
      const r = await axios.post(`${API}/api/models`, { name: val, make: form.make });
      const saved = r.data?.data;
      if (!saved) return null;
      setModels((m) => (m.some((x) => x.name === saved.name) ? m : [...m, saved]));
      return saved.name;
    } catch (e) { alert(e.response?.data?.message || "Could not add model"); return null; }
  };

  const addIssue = async (name) => {
    try {
      const r = await axios.post(`${API}/api/faults`, { name });
      const saved = r.data;
      if (!saved?.name) return null;
      setFaults((f) => (f.some((x) => x.name === saved.name) ? f : [...f, saved]));
      return saved.name;
    } catch (e) { alert(e.response?.data?.message || "Could not add issue"); return null; }
  };

  useEffect(() => {
    axios.get(`${API}/api/districts`).then((r) => setDistricts(r.data || [])).catch(() => { });
    axios.get(`${API}/api/makes`).then((r) => setMakes(r.data || [])).catch(() => { });
    axios.get(`${API}/api/faults`).then((r) => setFaults(r.data || [])).catch(() => { });
    axios.get(`${API}/api/telecaller/stores`)
      .then((r) => { setStores(r.data?.stores || []); setMyStoreId(r.data?.myStoreId || ""); })
      .catch(() => { });
  }, []);

  useEffect(() => {
    if (!form.district) return setTaluks([]);
    axios.get(`${API}/api/taluks/${encodeURIComponent(form.district)}`)
      .then((r) => setTaluks(r.data || [])).catch(() => setTaluks([]));
  }, [form.district]);

  useEffect(() => {
    if (!form.make) return setModels([]);
    axios.get(`${API}/api/models/${encodeURIComponent(form.make)}`)
      .then((r) => setModels(r.data || [])).catch(() => setModels([]));
  }, [form.make]);

  const full = form.deliveryMode === "courier";   // walk-in: only name + phone mandatory

  const validate = () => {
    const e = {};
    const name = form.name.trim();
    if (!name) e.name = "Customer name is required";
    else if (name.length < 2) e.name = "Name must be at least 2 characters";
    else if (!NAME_RE.test(name)) e.name = "Name can have letters only";

    const contact = form.contact.trim();
    if (!contact) e.contact = "Contact number is required";
    else if (!MOBILE_RE.test(contact)) e.contact = "Enter a valid 10-digit mobile number (starts with 6-9)";

    if (full && !form.district) e.district = "Select district";
    if (full && !form.taluk) e.taluk = "Select taluk";

    const email = form.email.trim();
    if (!email) { /* optional */ }
    else if (!EMAIL_RE.test(email)) e.email = "Enter a valid email ID";

    if (full && !form.make) e.make = "Select make";
    if (full && !form.model) e.model = "Select model";
    if (full && form.visualIssues.length === 0) e.visualIssues = "Select at least one issue";

    const amt = Number(form.approxAmount);
    if (String(form.approxAmount).trim() === "") { if (full) e.approxAmount = "Approx amount is required"; }
    else if (isNaN(amt) || amt <= 0) e.approxAmount = "Amount must be greater than 0";
    else if (amt > 1000000) e.approxAmount = "Amount looks too high";

    if (form.deliveryMode === "walkin") {
      if (!form.expectedDate) { /* optional, defaults to today */ }
      else if (form.expectedDate < todayStr()) e.expectedDate = "Date cannot be in the past";
    }
    return e;
  };

  const submit = async (force = false) => {
    setDup(null);
    if (!force) {
      const e = validate();
      setErrors(e);
      if (Object.keys(e).length) return;
    }

    try {
      setSaving(true);
      const payload = { ...form, force };
      if (entry) await axios.put(`${API}/api/telecaller/${entry._id}`, payload);
      else await axios.post(`${API}/api/telecaller`, payload);
      onSaved();
    } catch (error) {
      if (error.response?.status === 409 && error.response?.data?.duplicate) {
        setDup(error.response.data);
      } else {
        alert(error.response?.data?.message || "Save failed");
      }
    } finally {
      setSaving(false);
    }
  };

  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 };
  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <Modal title={entry ? `Edit Entry #${entry.serialNo}` : "New Entry"} onClose={onClose}>
      {dup && (
        <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 10, padding: "10px 14px", marginBottom: 14 }}>
          <div style={{ color: "#92400e", fontWeight: 700, fontSize: 13.5 }}>⚠ {dup.message}</div>
          {dup.storeName && (
            <div style={{ marginTop: 6, fontSize: 13 }}>
              Store:{" "}
              <span style={{ background: "#e0f2fe", color: "#0369a1", padding: "2px 10px", borderRadius: 999, fontWeight: 700, fontSize: 12 }}>
                🏬 {dup.storeName}
              </span>
            </div>
          )}
          <div className="tc-modal-btns" style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button type="button" style={btn("#f59e0b")} onClick={() => submit(true)}>Create anyway</button>
            <button type="button" style={btn("#e2e8f0", "#0f172a")} onClick={() => setDup(null)}>Dismiss</button>
          </div>
        </div>
      )}
      {hasErrors && (
        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "8px 12px", borderRadius: 8, fontSize: 13, marginBottom: 14 }}>
          Please fix the highlighted fields.
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
        {[["walkin", "🚶 Walk-in"], ["courier", "📦 Courier"]].map(([v, l]) => (
          <button
            key={v}
            type="button"
            onClick={() => set("deliveryMode", v)}
            style={{
              flex: 1, padding: "10px 14px", borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: "pointer",
              border: form.deliveryMode === v ? "2px solid #4f46e5" : "1px solid #d9dee7",
              background: form.deliveryMode === v ? "#eef2ff" : "#fff",
              color: form.deliveryMode === v ? "#4338ca" : "#0f172a",
            }}
          >
            {l}
          </button>
        ))}
      </div>
      {!full && (
        <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 12 }}>
          Walk-in: only Name and Contact No are required. Other details can be filled when the customer arrives.
        </div>
      )}

      <div style={grid}>
        <div>
          <label style={label}>Customer Name *</label>
          <input style={inp("name")} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Name" />
          {err("name")}
        </div>
        <div>
          <label style={label}>Contact No *</label>
          <input style={inp("contact")} value={form.contact} maxLength={10} inputMode="numeric"
            onChange={(e) => set("contact", e.target.value.replace(/\D/g, ""))} placeholder="10-digit number" />
          {err("contact")}
        </div>
        <div>
          <label style={label}>District{full ? " *" : ""}</label>
          <SearchSelect
            options={districts.map((d) => d.name)}
            value={form.district}
            placeholder="Select district"
            hasError={!!errors.district}
            onChange={(v) => { setForm((f) => ({ ...f, district: v, taluk: "" })); setErrors((x) => ({ ...x, district: undefined })); }}
          />
          {err("district")}
        </div>
        <div>
          <label style={label}>Taluk{full ? " *" : ""}</label>
          <select style={inp("taluk")} value={form.taluk} disabled={!form.district} onChange={(e) => set("taluk", e.target.value)}>
            <option value="">{form.district ? "Select taluk" : "Select district first"}</option>
            {taluks.map((t) => <option key={t._id || t.name} value={t.name}>{t.name}</option>)}
          </select>
          {err("taluk")}
        </div>
        <div>
          <label style={label}>Email ID (optional)</label>
          <input style={inp("email")} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="name@example.com" />
          {err("email")}
        </div>
        <div>
          <label style={label}>Make{full ? " *" : ""}</label>
          <SearchSelect
            options={makes.map((m) => m.name)}
            value={form.make}
            placeholder="Select make"
            hasError={!!errors.make}
            onAdd={addMakeByName}
            onChange={(v) => {
              if (v === form.make) return;
              setForm((f) => ({ ...f, make: v, model: "" }));
              setErrors((x) => ({ ...x, make: undefined }));
            }}
          />
          {err("make")}
        </div>
        <div>
          <label style={label}>Model{full ? " *" : ""}</label>
          <SearchSelect
            options={models.map((m) => m.name)}
            value={form.model}
            disabled={!form.make}
            placeholder={form.make ? "Select model" : "Select make first"}
            hasError={!!errors.model}
            onAdd={addModelByName}
            onChange={(v) => set("model", v)}
          />
          {err("model")}
        </div>
        <div>
          <label style={label}>Approx Amount (told to customer) ₹{full ? " *" : ""}</label>
          <input style={inp("approxAmount")} type="number" min="1" value={form.approxAmount}
            onChange={(e) => set("approxAmount", e.target.value)} placeholder="Amount" />
          {err("approxAmount")}
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <label style={label}>Issues{full ? " *" : ""} <span style={{ fontWeight: 400, color: "#94a3b8" }}>(type to search, select one or more)</span></label>
        <SearchMultiSelect
          options={faults.map((f) => f.name)}
          value={form.visualIssues}
          onChange={(v) => set("visualIssues", v)}
          placeholder="Search issue…"
          onAdd={addIssue}
          hasError={!!errors.visualIssues}
        />
        {err("visualIssues")}
      </div>

      <div style={{ marginTop: 16, ...grid }}>
        {/* <div>
          <label style={label}>Delivery Mode *</label>
          <select style={input} value={form.deliveryMode} onChange={(e) => set("deliveryMode", e.target.value)}>
            <option value="courier">Courier (POD later)</option>
            <option value="walkin">Walk-in (customer will come)</option>
          </select>
        </div> */}
        <div>
          <label style={label}>Transfer to Store <span style={{ fontWeight: 400, color: "#94a3b8" }}>(optional)</span></label>
          <select style={input} value={form.transferStoreId} onChange={(e) => set("transferStoreId", e.target.value)}>
            <option value="">My store (no transfer)</option>
            {stores.filter((st) => String(st._id) !== String(myStoreId)).map((st) => (
              <option key={st._id} value={st._id}>{st.name}</option>
            ))}
          </select>
        </div>

        {form.deliveryMode === "walkin" && (
          <div>
            <label style={label}>Expected Visit Date <span style={{ fontWeight: 400, color: "#94a3b8" }}>(optional)</span></label>
            <input style={inp("expectedDate")} type="date" min={todayStr()} value={form.expectedDate} onChange={(e) => set("expectedDate", e.target.value)} />
            {err("expectedDate")}
          </div>
        )}
      </div>

      <div style={{ marginTop: 14, fontSize: 12.5, color: "#64748b" }}>
        {form.deliveryMode === "courier"
          ? "Courier: saved as Draft. Once the customer ships the device, upload the POD to move it to Awaiting."
          : "Walk-in: saved with the expected date, it goes directly to Awaiting."}
      </div>

      <div className="tc-modal-btns" style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        <button style={btn("#e2e8f0", "#0f172a")} onClick={onClose}>Close</button>
        <button style={btn("#16a34a")} disabled={saving} onClick={() => submit(false)}>
          {saving ? "Saving…" : entry ? "Update" : "Save Entry"}
        </button>
      </div>
    </Modal>
  );
};

/* ======================= POD MODAL ======================= */
const PodModal = ({ entry, onClose, onSaved }) => {
  const known = COURIERS.includes(entry.courierName);
  const [courier, setCourier] = useState(entry.courierName ? (known ? entry.courierName : "Other") : "");
  const [otherName, setOtherName] = useState(entry.courierName && !known ? entry.courierName : "");
  const [awb, setAwb] = useState(entry.awb || "");
  const [file, setFile] = useState(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  const [saving, setSaving] = useState(false);

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return setFile(null);
    if (!/^image\/(jpe?g|png)$/.test(f.type)) { alert("Only JPG / PNG allowed"); e.target.value = ""; return; }
    if (f.size > 2 * 1024 * 1024) { alert("Image must be under 2MB"); e.target.value = ""; return; }
    setFile(f);
  };

  const submit = async () => {
    const courierName = courier === "Other" ? otherName.trim() : courier;
    if (!courierName) return alert("Select courier");
    if (awb.trim() && !/^[A-Za-z0-9-]{6,30}$/.test(awb.trim())) return alert("AWB must be 6-30 letters / numbers");
    if (!file && !entry.pod?.url) return alert("Upload POD image");

    const fd = new FormData();
    fd.append("courierName", courierName);
    fd.append("awb", awb.trim());
    if (file) fd.append("pod", file);

    try {
      setSaving(true);
      await axios.put(`${API}/api/telecaller/${entry._id}/pod`, fd);
      onSaved();
    } catch (err) {
      alert(err.response?.data?.message || "Upload failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`POD – #${entry.serialNo} ${entry.customer?.name}`} onClose={onClose} width={460}>
      <div style={{ display: "grid", gap: 14 }}>
        <div>
          <label style={label}>Courier *</label>
          <select style={input} value={courier} onChange={(e) => setCourier(e.target.value)}>
            <option value="">Select courier</option>
            {COURIERS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {courier === "Other" && (
          <div>
            <label style={label}>Courier name *</label>
            <input style={input} value={otherName} onChange={(e) => setOtherName(e.target.value)} />
          </div>
        )}
        <div>
          <label style={label}>AWB / Tracking No <span style={{ fontWeight: 400, color: "#94a3b8" }}>(optional)</span></label>
          <input style={input} value={awb} onChange={(e) => setAwb(e.target.value)} />
        </div>
        <div>
          <label style={label}>POD Image * (JPG / PNG, max 2MB)</label>
          <label
            htmlFor="pod-file"
            style={{
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              gap: 6, border: "2px dashed #a5b4fc", background: "#eef2ff", borderRadius: 10,
              padding: "18px 12px", cursor: "pointer", textAlign: "center",
            }}
          >
            {preview || entry.pod?.url ? (
              <img src={preview || entry.pod.url} alt="POD preview" style={{ maxHeight: 160, maxWidth: "100%", borderRadius: 8 }} />
            ) : (
              <span style={{ fontSize: 30 }}>📤</span>
            )}
            <span style={{ fontWeight: 700, color: "#4338ca", fontSize: 14 }}>
              {file ? file.name : entry.pod?.url ? "Click to replace POD image" : "Click to choose POD image"}
            </span>
            <span style={{ fontSize: 12, color: "#64748b" }}>JPG / PNG, max 2MB</span>
          </label>
          <input id="pod-file" type="file" accept="image/png,image/jpeg" onChange={pickFile} style={{ display: "none" }} />
        </div>
      </div>
      <div className="tc-modal-btns" style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        <button style={btn("#e2e8f0", "#0f172a")} onClick={onClose}>Close</button>
        <button style={btn("#4f46e5")} disabled={saving} onClick={submit}>{saving ? "Uploading…" : "Submit POD"}</button>
      </div>
    </Modal>
  );
};

export default TelecallerPage;