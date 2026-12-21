import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import JobSheetSidebar from "./JobSheetSidebar";

const API = import.meta.env.VITE_API_URL;
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN") : "—");
const fmtDT = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const errMsg = (e) => e?.response?.data?.message || e?.message || "Something went wrong";
const daysSince = (d) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / 86400000) : 0);
// expected date (YYYY-MM-DD) innaiku-ku munnaadi irundha evlo naal overdue
const overdueDays = (d) => {
    if (!d) return 0;
    const today = new Date().toLocaleDateString("en-CA");
    return Math.round((new Date(today) - new Date(String(d).slice(0, 10))) / 86400000);
};

const btn = (bg, color = "#fff") => ({
    background: bg, color, border: "none", borderRadius: 8, padding: "7px 14px",
    fontWeight: 700, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap",
});
const pill = (bg, color) => ({
    display: "inline-block", background: bg, color, padding: "3px 10px", borderRadius: 999,
    fontSize: 12, fontWeight: 700, marginRight: 6, marginBottom: 3,
});

const TelecallerLeads = () => {
    const navigate = useNavigate();
    const role = JSON.parse(sessionStorage.getItem("user") || "{}").role;
    const [mode, setMode] = useState("courier");
    const [items, setItems] = useState([]);
    const [counts, setCounts] = useState({ courier: 0, walkin: 0 });
    const [summary, setSummary] = useState({ courierTransit: 0, courierReady: 0, walkinReady: 0, pending: 0 });
    const [loading, setLoading] = useState(false);
    const [busyId, setBusyId] = useState("");
    const [msg, setMsg] = useState(null);
    const [q, setQ] = useState("");
    const [qApplied, setQApplied] = useState("");

    // type panni 0.4s nikkum bodhu search pannu
    useEffect(() => {
        const t = setTimeout(() => setQApplied(q.trim()), 400);
        return () => clearTimeout(t);
    }, [q]);

    const flash = (type, text) => {
        setMsg({ type, text });
        setTimeout(() => setMsg(null), 4000);
    };

    const load = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        try {
            const res = await axios.get(`${API}/api/telecaller/queue`, { params: { mode, q: qApplied } });
            setItems(res.data.items || []);
           setCounts(res.data.counts || { courier: 0, walkin: 0 });
            // inga match illa, aana vera tab-la irundhaa adhukku maathidu
            const c = res.data.counts || { courier: 0, walkin: 0 };
            if (qApplied && (res.data.items || []).length === 0) {
                const other = mode === "courier" ? "walkin" : "courier";
                if (c[other] > 0) setMode(other);
            }
            setSummary(res.data.summary || { courierTransit: 0, courierReady: 0, walkinReady: 0, pending: 0 });
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [mode, qApplied]);

    useEffect(() => {
        load();
        const t = setInterval(() => load(true), 30000);   // auto refresh
        return () => clearInterval(t);
    }, [load]);

    const markReceived = async (e) => {
        try {
            setBusyId(e._id);
            await axios.put(`${API}/api/telecaller/${e._id}/received`);
            flash("ok", `#${e.serialNo} marked as received`);
            load(true);
        } catch (err) {
            flash("error", errMsg(err));
            load(true);
        } finally {
            setBusyId("");
        }
    };

    const take = async (e) => {
        try {
            setBusyId(e._id);
            await axios.put(`${API}/api/telecaller/${e._id}/take`);
            navigate(`/jobsheet/new?entry=${e._id}`);
        } catch (err) {
            flash("error", errMsg(err));
            load(true);
        } finally {
            setBusyId("");
        }
    };

    const release = async (e) => {
        if (!window.confirm(`Release lead #${e.serialNo} (${e.customer?.name}) back to the list?`)) return;
        try {
            setBusyId(e._id);
            await axios.put(`${API}/api/telecaller/${e._id}/release`);
            flash("ok", "Lead released");
            load(true);
        } catch (err) {
            flash("error", errMsg(err));
        } finally {
            setBusyId("");
        }
    };

    const th = { padding: "10px 12px", fontWeight: 700, color: "#475569", whiteSpace: "nowrap", textAlign: "left" };
    const td = { padding: "10px 12px", verticalAlign: "top" };

    return (
        <div style={{ display: "flex", minHeight: "100vh", background: "#f1f5f9" }}>
            <JobSheetSidebar />
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ background: "#0f172a", color: "#fff", padding: "12px 24px", display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontWeight: 800, letterSpacing: 1 }}>RADNUS</span>
                    <span style={{ fontSize: 13, color: "#94a3b8" }}>/ Telecaller Leads</span>
                    <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Search name / contact / device..."
                        style={{ marginLeft: "auto", width: 280, padding: "7px 12px", borderRadius: 8, border: "1px solid #334155", background: "#1e293b", color: "#fff", fontSize: 13.5, outline: "none" }}
                    />
                    {q && <button style={btn("rgba(255,255,255,.15)")} onClick={() => setQ("")}>✕</button>}
                    <button style={btn("rgba(255,255,255,.15)")} onClick={() => load()}>↻ Refresh</button>
                </div>

                <div style={{ padding: "20px 24px", maxWidth: 1250 }}>
                    {msg && (
                        <div style={{
                            padding: "10px 14px", borderRadius: 8, marginBottom: 14, fontWeight: 600, fontSize: 13.5,
                            background: msg.type === "ok" ? "#dcfce7" : "#fee2e2", color: msg.type === "ok" ? "#166534" : "#991b1b",
                        }}>{msg.text}</div>
                    )}

                    {summary.pending > 0 && (
                        <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", color: "#9a3412", padding: "8px 14px", borderRadius: 10, marginBottom: 12, fontSize: 13.5 }}>
                            📋 <b>{summary.pending}</b> pending: <b>{summary.courierReady + summary.walkinReady}</b> ready to take · <b>{summary.courierTransit}</b> courier in transit
                        </div>
                    )}


                    <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
                        {[["courier", "Courier"], ["walkin", "Walk-in"]].map(([k, l]) => (
                            <button
                                key={k}
                                onClick={() => setMode(k)}
                                style={{
                                    ...btn(mode === k ? "#dc2626" : "#fff", mode === k ? "#fff" : "#334155"),
                                    border: "1px solid #cbd5e1",
                                }}
                            >
                                {l} ({counts[k] ?? 0})
                                {(() => {
                                    const parts = k === "courier"
                                        ? [summary.courierReady > 0 && `${summary.courierReady} ready`, summary.courierTransit > 0 && `${summary.courierTransit} in transit`]
                                        : [summary.walkinReady > 0 && `${summary.walkinReady} ready`];
                                    const note = parts.filter(Boolean).join(", ");
                                    return note ? <span style={{ fontSize: 11.5, fontWeight: 600, marginLeft: 6, opacity: 0.85 }}>· {note}</span> : null;
                                })()}
                            </button>
                        ))}
                    </div>

                    <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
                            <thead>
                                <tr style={{ background: "#f8fafc" }}>
                                    <th style={th}>Telecaller</th>
                                    <th style={th}>Customer</th>
                                    <th style={th}>Device</th>
                                    <th style={th}>Issues</th>
                                    <th style={th}>Approx ₹</th>
                                    <th style={th}>{mode === "courier" ? "Courier / POD" : "Expected Visit"}</th>
                                    <th style={th}>Status</th>
                                    <th style={th}>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading && <tr><td colSpan={8} style={{ ...td, textAlign: "center", color: "#64748b" }}>Loading…</td></tr>}
                                {!loading && items.length === 0 && (
                                    <tr><td colSpan={8} style={{ ...td, textAlign: "center", color: "#94a3b8", padding: 24 }}>No leads</td></tr>
                                )}
                                {!loading && items.map((e) => {
                                    const taken = e.status === "taken";
                                    const mine = taken && e.isMine;
                                    const otherTaken = taken && !e.isMine;
                                    const ready = e.deliveryMode === "walkin" || !!e.receivedAt;
                                    const busy = busyId === e._id;

                                    // ---- badges (billing side-la maraiyaadhu, badge mattum) ----
                                    const overdue = e.deliveryMode === "walkin" && !taken ? overdueDays(e.expectedDate) : 0;
                                    const delayed = e.deliveryMode === "courier" && !e.receivedAt && e.podAt ? daysSince(e.podAt) : 0;
                                    const waiting = e.deliveryMode === "courier" && e.receivedAt && !taken ? daysSince(e.receivedAt) : 0;
                                    const stuck = otherTaken ? daysSince(e.takenAt) : 0;

                                    return (
                                        <tr key={e._id} style={{ borderTop: "1px solid #f1f5f9", background: mine ? "#faf5ff" : overdue > 0 ? "#fffafa" : undefined }}>
                                            <td style={td}>
                                                <div style={{ fontWeight: 600 }}>{e.telecallerName || "—"}</div>
                                                <div style={{ fontSize: 12, color: "#64748b" }}>#{e.serialNo}</div>
                                                {e.fromStoreId?.name && <span style={pill("#e0f2fe", "#0369a1")}>from {e.fromStoreId.name}</span>}
                                            </td>
                                            <td style={td}>
                                                <div style={{ fontWeight: 600 }}>{e.customer?.name}</div>
                                                <div style={{ fontSize: 12, color: "#64748b" }}>{e.customer?.contact} · {e.customer?.taluk}, {e.customer?.district}</div>
                                            </td>
                                            <td style={td}>{[e.device?.make, e.device?.model].filter(Boolean).join(" ") || "—"}</td>
                                            <td style={{ ...td, maxWidth: 220 }}>{(e.visualIssues || []).join(", ") || "—"}</td>
                                            <td style={td}>{e.approxAmount ? `₹${e.approxAmount}` : "—"}</td>
                                            <td style={td}>
                                                {e.deliveryMode === "courier" ? (
                                                    <>
                                                        <div>{e.courierName}{e.awb ? ` · ${e.awb}` : ""}</div>
                                                        <div style={{ fontSize: 12, color: "#64748b" }}>POD: {fmtDT(e.podAt)}</div>
                                                        {e.pod?.url && <a href={e.pod.url} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>View POD</a>}
                                                    </>
                                                ) : (
                                                    <div style={{ fontWeight: 600 }}>{fmtDate(e.expectedDate)}</div>
                                                )}
                                            </td>
                                            <td style={td}>
                                                {mine ? (
                                                    <span style={pill("#ede9fe", "#6d28d9")}>Taken by you</span>
                                                ) : otherTaken ? (
                                                    <span style={pill("#ede9fe", "#6d28d9")}>Taken by {e.takenByName || "someone"}</span>
                                                ) : e.deliveryMode === "courier" && !e.receivedAt ? (
                                                    <span style={pill("#fef3c7", "#b45309")}>In transit</span>
                                                ) : (
                                                    <span style={pill("#dcfce7", "#166534")}>{e.deliveryMode === "courier" ? "Received" : "Ready"}</span>
                                                )}
                                                {e.receivedAt && !taken && (
                                                    <div style={{ fontSize: 12, color: "#64748b" }}>
                                                        Received by <b>{e.receivedByName || "—"}</b>
                                                        <div>{fmtDT(e.receivedAt)}</div>
                                                    </div>
                                                )}

                                                {overdue > 0 && <div><span style={pill("#fee2e2", "#b91c1c")}>⚠ Overdue {overdue}d</span></div>}
                                                {delayed >= 5 && <div><span style={pill("#fee2e2", "#b91c1c")}>⚠ Courier delayed {delayed}d</span></div>}
                                                {waiting >= 1 && <div><span style={pill("#fef3c7", "#b45309")}>Waiting {waiting}d to take</span></div>}
                                                {stuck >= 1 && <div><span style={pill("#fee2e2", "#b91c1c")}>Taken {stuck}d ago, not saved</span></div>}
                                            </td>
                                            <td style={{ ...td, whiteSpace: "nowrap" }}>
                                                {mine ? (
                                                    <>
                                                        <button style={{ ...btn("#4f46e5"), marginRight: 6 }} onClick={() => navigate(`/jobsheet/new?entry=${e._id}`)}>Continue</button>
                                                        <button style={btn("#e2e8f0", "#0f172a")} disabled={busy} onClick={() => release(e)}>Release</button>
                                                    </>
                                                ) : otherTaken ? (
                                                    role !== "user"
                                                        ? <button style={btn("#fee2e2", "#b91c1c")} disabled={busy} onClick={() => release(e)}>Release</button>
                                                        : <span style={{ color: "#94a3b8" }}>—</span>
                                                ) : e.deliveryMode === "courier" && !e.receivedAt ? (
                                                    <button style={btn("#f59e0b")} disabled={busy} onClick={() => markReceived(e)}>Received</button>
                                                ) : (
                                                    <button style={btn("#16a34a")} disabled={busy || !ready} onClick={() => take(e)}>
                                                        {busy ? "…" : "Take this Lead"}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TelecallerLeads;