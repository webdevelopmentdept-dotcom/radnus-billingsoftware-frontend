// src/components/reports/TelecallerDetailReport.jsx
// Telecaller-wise detail report (Service Rep Report maadhiri):
// ovvoru telecaller-ku avanga lead-oda job sheet rows + subtotal, telecaller filter, date filter, Excel.
import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import axios from "axios";
import * as XLSX from "xlsx";
import {
    FaPhoneAlt, FaTable, FaRupeeSign, FaWrench, FaCogs, FaBoxOpen, FaBoxes,
    FaHandHoldingUsd, FaBalanceScale, FaSearch, FaTimes, FaFileExcel,
    FaArrowLeft, FaTruck, FaUndo, FaClipboardList, FaCheckCircle, FaUsers,
} from "react-icons/fa";

const API = import.meta.env.VITE_API_URL;

const fmt = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const fmtD = (d) => (d ? new Date(d).toLocaleDateString("en-GB") : "—");
const errMsg = (e) => e?.response?.data?.message || e?.message || "Something went wrong";

const LEAD_STATUS = {
    draft: ["#fef3c7", "#b45309", "Draft"],
    awaiting: ["#dbeafe", "#1d4ed8", "Awaiting"],
    taken: ["#ede9fe", "#6d28d9", "With Billing"],
    completed: ["#dcfce7", "#15803d", "Completed"],
    cancelled: ["#e2e8f0", "#475569", "Cancelled"],
    expired: ["#e2e8f0", "#475569", "Expired"],
};

const AVATAR_COLORS = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6", "#ec4899"];
const colorOf = (i) => AVATAR_COLORS[i % AVATAR_COLORS.length];

const th = {
    padding: "9px 10px", textAlign: "left", fontSize: 11.5, fontWeight: 700, color: "#6c757d",
    textTransform: "uppercase", letterSpacing: 0.3, whiteSpace: "nowrap", background: "#fafbfc",
    borderBottom: "1px solid #e9ecef",
};
const td = { padding: "9px 10px", borderBottom: "1px solid #f1f3f5", verticalAlign: "middle" };

const SummaryCard = ({ label, value, icon, accent = "#1e293b" }) => (
    <div style={{ background: "#fff", border: "1px solid #e9ecef", borderRadius: 10, padding: "12px 14px", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
        <div style={{ fontSize: 12, color: "#6c757d", display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>{icon} {label}</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: accent }}>{value}</div>
    </div>
);

const TableHead = ({ status, options, onStatus }) => (
    <thead>
        <tr>
            {["#", "Lead", "Job Sheet", "Customer", "Device", "Status", "Lead Date", "Received", "Delivered",
                "Service ₹", "Spare ₹", "Raw Spare ₹", "Balance ₹", "Others ₹", "Advance ₹", "Income ₹"].map((h) => (
                    <th key={h} style={th}>
                        {h === "Status" ? (
                            <select value={status} onChange={(e) => onStatus(e.target.value)} className="form-select form-select-sm"
                                style={{ minWidth: 140, fontSize: 12, fontWeight: 700 }}>
                                <option value="">Status: All</option>
                                {options.map((o) => <option key={o} value={o}>{o}</option>)}
                                {status && !options.includes(status) && <option value={status}>{status}</option>}
                            </select>
                        ) : h}
                    </th>
                ))}
        </tr>
    </thead>
);

const statusStyle = (s) => {
    if (s === "Delivered") return { background: "#dcfce7", color: "#166534" };
    if (s === "Delivered NR/NA") return { background: "#fee2e2", color: "#991b1b" };
    if (!s) return { background: "#f1f5f9", color: "#64748b" };
    return { background: "#fef3c7", color: "#92400e" };
};

const TelecallerDetailReport = () => {
    const navigate = useNavigate();
    const role = JSON.parse(sessionStorage.getItem("user") || "{}").role;

    const [dateType, setDateType] = useState("lead");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [search, setSearch] = useState("");
    const [telecallerId, setTelecallerId] = useState("");

    const [rawGroups, setGroups] = useState([]);
    const [rawTotals, setTotals] = useState(null);
    const [jobStatus, setJobStatus] = useState("");
    const [telecallers, setTelecallers] = useState([]);
    const [applied, setApplied] = useState({ dateType: "lead", from: "", to: "", q: "", telecallerId: "" });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const fetchData = useCallback(async (p) => {
        setLoading(true);
        setError("");
        try {
            const res = await axios.get(`${API}/api/telecaller/report/detail`, {
                params: {
                    dateType: p.dateType,
                    from: p.from || undefined,
                    to: p.to || undefined,
                    q: p.q || undefined,
                    telecallerId: p.telecallerId || undefined,
                },
            });
            setGroups(res.data.groups || []);
            setTotals(res.data.totals || null);
            setTelecallers(res.data.telecallers || []);
        } catch (e) {
            setError(errMsg(e));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(applied); }, [applied, fetchData]);

    const handleSearch = () =>
        setApplied({ dateType, from: fromDate, to: toDate, q: search.trim(), telecallerId });

    const handleClear = () => {
        setJobStatus(""); setDateType("lead"); setFromDate(""); setToDate(""); setSearch(""); setTelecallerId("");
        setApplied({ dateType: "lead", from: "", to: "", q: "", telecallerId: "" });
    };

    const dateTypeLabel = { lead: "Lead Created Date", job: "Job Received Date", delivery: "Delivery Date" }[applied.dateType];

    // Completed leads mattum + Status filter
    const statusOf = (r) => r.status || "No Job Sheet";
    const completedRows = (g) => g.rows.filter((r) => r.entryStatus === "completed");
    const statusOptions = [...new Set(rawGroups.flatMap(completedRows).map(statusOf))].sort();

    // screen-la theriyura rows vachu totals (leads count appadiye irukkum)
    const sumRows = (rows, base) => {
        const jobs = rows.filter((r) => r.jobId);
        const delivered = jobs.filter((r) => r.status === "Delivered").length;
        const nrna = jobs.filter((r) => r.status === "Delivered NR/NA").length;
        const out = { ...base, completed: rows.length, jobs: jobs.length, delivered, nrna, notDelivered: jobs.length - delivered - nrna };
        ["service", "income", "spare", "rawSpare", "balance", "others", "advance"].forEach((f) => {
            out[f] = jobs.reduce((sum, r) => sum + Number(r[f] || 0), 0);
        });
        return out;
    };

    const groups = rawGroups
        .map((g) => {
            const rows = completedRows(g).filter((r) => !jobStatus || statusOf(r) === jobStatus);
            return { ...g, rows, totals: sumRows(rows, g.totals) };
        })
        .filter((g) => g.rows.length > 0);
    const totals = rawTotals && sumRows(groups.flatMap((g) => g.rows), rawTotals);

    const handleExcel = () => {
        const detail = [];
        groups.forEach((g) => {
            g.rows.forEach((r, i) => {
                detail.push({
                    Telecaller: g.telecaller,
                    "S.No": i + 1,
                    "Lead #": r.serialNo,
                    "Lead Status": (LEAD_STATUS[r.entryStatus] || [])[2] || r.entryStatus,
                    "Job Sheet": r.jobSheetNo,
                    Customer: r.customer,
                    Contact: r.contact,
                    Device: r.device,
                    "Job Status": r.status,
                    "Lead Date": fmtD(r.leadCreatedAt),
                    Received: fmtD(r.receivedAt),
                    Delivered: fmtD(r.deliveryDate),
                    Service: r.service,
                    Spare: r.spare,
                    "Raw Spare": r.rawSpare,
                    Balance: r.balance,
                    Others: r.others,
                    Advance: r.advance,
                    Income: r.income,
                });
            });
        });

        const summary = groups.map((g) => ({
            Telecaller: g.telecaller,
            Leads: g.totals.leads,
            Completed: g.totals.completed,
            Awaiting: g.totals.awaiting,
            Cancelled: g.totals.cancelled,
            "Job Sheets": g.totals.jobs,
            Delivered: g.totals.delivered,
            "Delivered NR/NA": g.totals.nrna,
            "Not Delivered": g.totals.notDelivered,
            Service: g.totals.service,
            Spare: g.totals.spare,
            "Raw Spare": g.totals.rawSpare,
            Balance: g.totals.balance,
            Others: g.totals.others,
            Advance: g.totals.advance,
            Income: g.totals.income,
        }));
        if (totals) {
            summary.push({
                Telecaller: "TOTAL", Leads: totals.leads, Completed: totals.completed, Awaiting: totals.awaiting,
                Cancelled: totals.cancelled, "Job Sheets": totals.jobs, Delivered: totals.delivered,
                "Delivered NR/NA": totals.nrna, "Not Delivered": totals.notDelivered, Service: totals.service,
                Spare: totals.spare, "Raw Spare": totals.rawSpare, Balance: totals.balance, Others: totals.others,
                Advance: totals.advance, Income: totals.income,
            });
        }

        const wb = XLSX.utils.book_new();
        const ws1 = XLSX.utils.json_to_sheet(summary);
        ws1["!cols"] = Array(16).fill({ wch: 14 }).map((c, i) => (i === 0 ? { wch: 22 } : c));
        XLSX.utils.book_append_sheet(wb, ws1, "Summary");
        const ws2 = XLSX.utils.json_to_sheet(detail);
        ws2["!cols"] = Array(19).fill({ wch: 14 }).map((c, i) => (i === 0 ? { wch: 22 } : i === 5 ? { wch: 24 } : c));
        XLSX.utils.book_append_sheet(wb, ws2, "Detail");
        const who = telecallerId ? (telecallers.find((t) => t.id === telecallerId)?.name || "telecaller") : "all";
        XLSX.writeFile(wb, `TelecallerReport_${who}_${applied.from || "start"}_to_${applied.to || "latest"}.xlsx`);
    };

    if (role !== "admin" && role !== "storeManager" && role !== "user") return <Navigate to="/jobsheet/new" replace />;

    const t = totals || {};

    return (
        <div style={{ padding: "20px 24px", maxWidth: 1900, margin: "0 auto", background: "#fff", minHeight: "100vh" }}>
            <style>{`.tdr-scroll{scrollbar-width:thin;scrollbar-color:#2563eb #e2e8f0}`}</style>

            <button className="btn btn-outline-secondary btn-sm mb-3" onClick={() => navigate("/report")}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <FaArrowLeft size={11} /> Back to Reports
            </button>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
                <h4 style={{ fontWeight: 700, margin: 0, fontSize: 20, display: "flex", alignItems: "center", gap: 8 }}>
                    <FaPhoneAlt /> Telecaller Report
                </h4>
                <button className="btn btn-outline-primary btn-sm" onClick={() => navigate("/telecaller-report")}>
                    Lead summary view →
                </button>
            </div>

            {/* SUMMARY CARDS */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 10, marginBottom: 20 }}>
                <SummaryCard label="Telecallers" value={groups.length} icon={<FaUsers size={11} color="#6c757d" />} />
                <SummaryCard label="Leads" value={t.leads || 0} icon={<FaClipboardList size={11} color="#6c757d" />} />
                <SummaryCard label="Completed" value={t.completed || 0} accent="#15803d" icon={<FaCheckCircle size={11} color="#15803d" />} />
                <SummaryCard label="Job Sheets" value={t.jobs || 0} icon={<FaTable size={11} color="#6c757d" />} />
                <SummaryCard label="Delivered" value={t.delivered || 0} accent="#15803d" icon={<FaTruck size={11} color="#15803d" />} />
                <SummaryCard label="Delivered NR/NA" value={t.nrna || 0} accent="#dc2626" icon={<FaUndo size={11} color="#dc2626" />} />
                <SummaryCard label="Not Delivered" value={t.notDelivered || 0} accent="#b45309" icon={<FaTable size={11} color="#b45309" />} />
                <SummaryCard label="Advance" value={fmt(t.advance)} accent="#0d6efd" icon={<FaHandHoldingUsd size={11} color="#0d6efd" />} />
                <SummaryCard label="Balance" value={fmt(t.balance)} accent="#dc2626" icon={<FaBalanceScale size={11} color="#dc2626" />} />
                <SummaryCard label="Raw Spare" value={fmt(t.rawSpare)} accent="#b45309" icon={<FaBoxes size={11} color="#b45309" />} />
                <SummaryCard label="Spare Used" value={fmt(t.spare)} accent="#db2777" icon={<FaCogs size={11} color="#db2777" />} />
                <SummaryCard label="Others" value={fmt(t.others)} accent="#c2410c" icon={<FaBoxOpen size={11} color="#c2410c" />} />
                <SummaryCard label="Total (Income)" value={fmt(t.income)} accent="#0e7490" icon={<FaRupeeSign size={11} color="#0e7490" />} />
                <SummaryCard label="Margin (Service Charge)" value={fmt(t.service)} accent="#7c3aed" icon={<FaWrench size={11} color="#7c3aed" />} />
            </div>

            {/* FILTERS */}
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
                <label style={{ fontSize: 11, color: "#6c757d", fontWeight: 600 }}>DATE TYPE</label>
                <select value={dateType} onChange={(e) => setDateType(e.target.value)} className="form-select"
                    style={{ maxWidth: 230, fontSize: 13, fontWeight: 600, color: "#1e293b" }}>
                    <option value="lead">Lead Created Date</option>
                    <option value="job">Job Received Date</option>
                    <option value="delivery">Delivery Date</option>
                </select>

                <label style={{ fontSize: 11, color: "#6c757d", fontWeight: 600, marginLeft: 10 }}>SEARCH</label>
                <div style={{ position: "relative", width: 240 }}>
                    <input type="text" className="form-control" placeholder="Job No / Name / Phone" value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                        style={{ fontSize: 13, paddingRight: search ? 28 : 12 }} />
                    {search && (
                        <button type="button" onClick={() => setSearch("")} title="Clear search"
                            style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", border: "none", background: "transparent", color: "#94a3b8", cursor: "pointer", display: "flex", padding: 2 }}>
                            <FaTimes size={12} />
                        </button>
                    )}
                </div>

                <span style={{ fontSize: 12, color: "#94a3b8" }}>
                    Filtered by <b style={{ color: "#334155" }}>{dateTypeLabel}</b>:{" "}
                    {applied.from || applied.to ? `${applied.from || "All"} → ${applied.to || "All"}` : "All Dates"}
                    {applied.q && <> · matching "<b style={{ color: "#334155" }}>{applied.q}</b>"</>}
                </span>
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap", alignItems: "flex-end" }}>
                <select className="form-select" style={{ maxWidth: 240 }} value={telecallerId}
                    onChange={(e) => {
                        setTelecallerId(e.target.value);
                        setApplied({ dateType, from: fromDate, to: toDate, q: search.trim(), telecallerId: e.target.value });
                    }}>
                    <option value="">All Telecallers</option>
                    {telecallers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <div>
                    <div style={{ fontSize: 11, color: "#6c757d" }}>From</div>
                    <input type="date" className="form-control" style={{ maxWidth: 160 }} value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} />
                </div>
                <div>
                    <div style={{ fontSize: 11, color: "#6c757d" }}>To</div>
                    <input type="date" className="form-control" style={{ maxWidth: 160 }} value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} />
                </div>
                <button className="btn btn-primary d-flex align-items-center gap-1" onClick={handleSearch}><FaSearch size={12} /> Search</button>
                <button className="btn btn-outline-secondary d-flex align-items-center gap-1" onClick={handleClear}><FaTimes size={12} /> Clear</button>
                <button className="btn btn-success ms-auto d-flex align-items-center gap-1" onClick={handleExcel} disabled={groups.length === 0}>
                    <FaFileExcel size={13} /> Excel
                </button>
            </div>

            {error && <div className="alert alert-danger py-2">{error}</div>}
            {loading && <div className="text-center py-4 text-muted">Loading...</div>}
            {!loading && !error && groups.length === 0 && (
                <div className="text-center text-muted py-4">
                    No data found
                    {jobStatus && <div><button className="btn btn-link btn-sm" onClick={() => setJobStatus("")}>Clear status filter</button></div>}
                </div>
            )}

            {/* TELECALLER GROUPS */}
            {!loading && groups.map((g, idx) => {
                const s = g.totals;
                return (
                    <div key={g.telecallerId} style={{ border: "1px solid #e9ecef", borderRadius: 10, overflow: "hidden", marginBottom: 28, boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, padding: "10px 16px", background: "#f8f9fa", borderBottom: "1px solid #e9ecef" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <div style={{ width: 34, height: 34, borderRadius: "50%", background: colorOf(idx), color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>
                                    {(g.telecaller || "?").trim()[0]?.toUpperCase()}
                                </div>
                                <div>
                                    <span style={{ fontWeight: 700, fontSize: 15, display: "inline-flex", alignItems: "center", gap: 6 }}><FaPhoneAlt size={12} /> {g.telecaller}</span>
                                    <span style={{ fontSize: 12, color: "#6c757d", marginLeft: 8 }}>{s.leads} leads · {s.jobs} jobs</span>
                                </div>
                            </div>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                {[
                                    { label: "Completed", val: s.completed, color: "#15803d" },
                                    { label: "Delivered", val: s.delivered, color: "#15803d" },
                                    { label: "NR/NA", val: s.nrna, color: "#dc2626" },
                                    { label: "Not delivered", val: s.notDelivered, color: "#b45309" },
                                    { label: "Advance", val: fmt(s.advance), color: "#0d6efd" },
                                    { label: "Balance", val: fmt(s.balance), color: "#dc2626" },
                                    { label: "Raw Spare", val: fmt(s.rawSpare), color: "#b45309" },
                                    { label: "Spare", val: fmt(s.spare), color: "#db2777" },
                                    { label: "Others", val: fmt(s.others), color: "#c2410c" },
                                    { label: "Income", val: fmt(s.income), color: "#0e7490" },
                                    { label: "Service", val: fmt(s.service), color: "#7c3aed" },
                                ].map((p) => (
                                    <div key={p.label} style={{ background: "#fff", border: "1px solid #e9ecef", borderRadius: 20, padding: "3px 12px", fontSize: 12 }}>
                                        <span style={{ color: "#6c757d" }}>{p.label}: </span>
                                        <span style={{ fontWeight: 600, color: p.color }}>{p.val}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="tdr-scroll" style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <TableHead status={jobStatus} options={statusOptions} onStatus={setJobStatus} />
                                <tbody>
                                    {g.rows.map((r, i) => {
                                        const [bg, fg, txt] = LEAD_STATUS[r.entryStatus] || LEAD_STATUS.draft;
                                        return (
                                            <tr key={r.entryId} style={{ background: i % 2 ? "#fcfcfd" : "#fff" }}>
                                                <td style={{ ...td, color: "#94a3b8" }}>{i + 1}</td>
                                                <td style={td}>
                                                    #{r.serialNo}
                                                    <div><span style={{ background: bg, color: fg, padding: "1px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{txt}</span></div>
                                                </td>
                                                <td style={td}>
                                                    {r.jobId ? (
                                                        <a href={`/jobsheet/${r.jobId}`} onClick={(e) => { e.preventDefault(); navigate(`/jobsheet/${r.jobId}`); }}
                                                            style={{ fontWeight: 700, color: "#2563eb", textDecoration: "none" }}>{r.jobSheetNo}</a>
                                                    ) : <span style={{ color: "#cbd5e1" }}>—</span>}
                                                </td>
                                                <td style={td}>{r.customer || "—"}<div style={{ fontSize: 12, color: "#64748b" }}>{r.contact}</div></td>
                                                <td style={td}>{r.device || "—"}</td>
                                                <td style={td}>
                                                    {r.status
                                                        ? <span style={{ ...statusStyle(r.status), padding: "2px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{r.status}</span>
                                                        : <span style={{ color: "#cbd5e1" }}>—</span>}
                                                </td>
                                                <td style={td}>{fmtD(r.leadCreatedAt)}</td>
                                                <td style={td}>{fmtD(r.receivedAt)}</td>
                                                <td style={td}>{fmtD(r.deliveryDate)}</td>
                                                <td style={{ ...td, color: "#7c3aed", fontWeight: 600 }}>{r.jobId ? fmt(r.service) : "—"}</td>
                                                <td style={{ ...td, color: "#db2777" }}>{r.jobId ? fmt(r.spare) : "—"}</td>
                                                <td style={{ ...td, color: "#b45309" }}>{r.jobId ? fmt(r.rawSpare) : "—"}</td>
                                                <td style={{ ...td, color: "#dc2626" }}>{r.jobId ? fmt(r.balance) : "—"}</td>
                                                <td style={{ ...td, color: "#c2410c" }}>{r.jobId ? fmt(r.others) : "—"}</td>
                                                <td style={{ ...td, color: "#0d6efd" }}>{r.jobId ? fmt(r.advance) : "—"}</td>
                                                <td style={{ ...td, color: "#0e7490", fontWeight: 700 }}>{r.jobId ? fmt(r.income) : "—"}</td>
                                            </tr>
                                        );
                                    })}
                                    <tr style={{ background: "#f0fdf4", borderTop: "2px solid #bbf7d0" }}>
                                        <td colSpan={9} style={{ padding: "8px 10px", fontWeight: 700, color: "#166534" }}>Subtotal — {g.telecaller}</td>
                                        <td style={{ padding: "8px 10px", fontWeight: 700, color: "#7c3aed" }}>{fmt(s.service)}</td>
                                        <td style={{ padding: "8px 10px", fontWeight: 700, color: "#db2777" }}>{fmt(s.spare)}</td>
                                        <td style={{ padding: "8px 10px", fontWeight: 700, color: "#b45309" }}>{fmt(s.rawSpare)}</td>
                                        <td style={{ padding: "8px 10px", fontWeight: 700, color: "#dc2626" }}>{fmt(s.balance)}</td>
                                        <td style={{ padding: "8px 10px", fontWeight: 700, color: "#c2410c" }}>{fmt(s.others)}</td>
                                        <td style={{ padding: "8px 10px", fontWeight: 700, color: "#0d6efd" }}>{fmt(s.advance)}</td>
                                        <td style={{ padding: "8px 10px", fontWeight: 700, color: "#0e7490" }}>{fmt(s.income)}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                );
            })}

            {!loading && groups.length > 0 && (
                <div style={{ fontSize: 12, color: "#64748b", marginTop: -10, marginBottom: 20 }}>
                    Only completed leads are shown. Income / Service = current job sheet amount + all rebill cycles.
                    Delivered = job status "Delivered"; NR/NA = "Delivered NR/NA".
                </div>
            )}
        </div>
    );
};

export default TelecallerDetailReport;