import React, { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import axios from "axios";
import * as XLSX from "xlsx";
import JobSheetSidebar from "./JobSheetSidebar";

const API = import.meta.env.VITE_API_URL;
const today = () => new Date().toLocaleDateString("en-CA");
const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toLocaleDateString("en-CA"); };
const fmtDT = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const errMsg = (e) => e?.response?.data?.message || e?.message || "Something went wrong";

const btn = (bg, color = "#fff") => ({
  background: bg, color, border: "none", borderRadius: 8, padding: "8px 14px",
  fontWeight: 700, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap",
});
const input = { height: 36, padding: "0 10px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 14 };
const th = { padding: "10px 9px", fontWeight: 600, color: "#64748b", whiteSpace: "nowrap", textAlign: "left", fontSize: 12.5 };
const td = { padding: "11px 9px", whiteSpace: "nowrap" };

const STATUS = {
  draft: ["#fef3c7", "#b45309", "Draft"],
  awaiting: ["#dbeafe", "#1d4ed8", "Awaiting"],
  taken: ["#ede9fe", "#6d28d9", "With Billing"],
  completed: ["#dcfce7", "#15803d", "Completed"],
  cancelled: ["#e2e8f0", "#475569", "Cancelled"],
  expired: ["#e2e8f0", "#475569", "Expired"],
};

const TelecallerReport = () => {
  const role = JSON.parse(sessionStorage.getItem("user") || "{}").role;
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(today());
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [openId, setOpenId] = useState("");
  const [openName, setOpenName] = useState("");
  const [detail, setDetail] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setOpenId("");
    try {
      const res = await axios.get(`${API}/api/telecaller/report`, { params: { from, to } });
      setRows(res.data.rows || []);
      setTotals(res.data.totals || null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => { load(); }, [load]);

  const openDetail = async (r) => {
    if (openId === r.telecallerId) { setOpenId(""); return; }
    setOpenId(r.telecallerId);
    setOpenName(r.telecaller);
    setDetail([]);
    setDetailLoading(true);
    try {
      const res = await axios.get(`${API}/api/telecaller/report/entries`, { params: { telecallerId: r.telecallerId, from, to } });
      setDetail(res.data.items || []);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setDetailLoading(false);
    }
  };

  const downloadExcel = () => {
    const data = rows.map((r) => ({
      Telecaller: r.telecaller,
      Entries: r.entries,
      Draft: r.draft,
      Awaiting: r.awaiting,
      Completed: r.completed,
      Returned: r.returned || 0,
      Cancelled: r.cancelled,
      "Conversion %": r.conversion,
      Delivered: r.delivered || 0,
      "Not Delivered": r.notDelivered || 0,
      "Income": r.income || 0,
      "Service": r.service || 0,
      "Spare": r.spare || 0,
      "Others": r.others || 0,
      "Balance": r.balance || 0,
      "Avg Days to Complete": r.completed ? r.avgDays : "",
    }));
    if (totals) {
      data.push({
        Telecaller: "TOTAL",
        Entries: totals.entries,
        Draft: totals.draft,
        Awaiting: totals.awaiting,
        Completed: totals.completed,
        Returned: totals.returned || 0,
        Cancelled: totals.cancelled,
        "Conversion %": totals.conversion,
        Delivered: totals.delivered || 0,
        "Not Delivered": totals.notDelivered || 0,
        "Income": totals.income || 0,
        "Service": totals.service || 0,
        "Spare": totals.spare || 0,
        "Others": totals.others || 0,
        "Balance": totals.balance || 0,
        "Avg Days to Complete": "",
      });
    }
    const ws = XLSX.utils.json_to_sheet(data);
    ws["!cols"] = [{ wch: 24 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 20 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Telecaller Report");
    XLSX.writeFile(wb, `TelecallerReport_${from}_to_${to}.xlsx`);
  };


  if (role !== "admin" && role !== "storeManager" && role !== "user") return <Navigate to="/jobsheet/new" replace />;

  const card = (label, value, color) => (
    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 14px" }}>
      <div style={{ fontSize: 12.5, color: "#64748b", fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color }}>{value}</div>
    </div>
  );

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#f1f5f9" }}>
      <JobSheetSidebar />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ background: "#0f172a", color: "#fff", padding: "12px 24px", display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontWeight: 800, letterSpacing: 1 }}>RADNUS</span>
          <span style={{ fontSize: 13, color: "#94a3b8" }}>/ Telecaller Report</span>
        </div>

        <div style={{ padding: "20px 24px", maxWidth: 1600 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 700 }}>From</label>
            <input type="date" style={input} value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            <label style={{ fontSize: 13, fontWeight: 700 }}>To</label>
            <input type="date" style={input} value={to} min={from} max={today()} onChange={(e) => setTo(e.target.value)} />
            <button style={btn("#dc2626")} onClick={load}>Apply</button>
            <button style={{ ...btn("#16a34a"), marginLeft: "auto" }} disabled={!rows.length} onClick={downloadExcel}>⬇ Download Excel</button>
          </div>

          {error && <div style={{ background: "#fee2e2", color: "#991b1b", padding: "10px 14px", borderRadius: 8, marginBottom: 14, fontWeight: 600 }}>{error}</div>}

          {totals && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10, marginBottom: 16 }}>
              {card("Entries", totals.entries, "#0f172a")}
              {card("Completed", totals.completed, "#15803d")}
              {card("Returned", totals.returned || 0, "#dc2626")}
              {card("Awaiting", totals.awaiting, "#1d4ed8")}
              {card("Draft", totals.draft, "#b45309")}
              {card("Conversion", `${totals.conversion}%`, "#4f46e5")}
              {card("Delivered", totals.delivered || 0, "#15803d")}
              {card("Not delivered", totals.notDelivered || 0, "#b45309")}
              {card("Income", `₹${Number(totals.income || 0).toLocaleString("en-IN")}`, "#0f766e")}
              {card("Service", `₹${Number(totals.service || 0).toLocaleString("en-IN")}`, "#7c3aed")}
            </div>
          )}

          <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ background: "#f8fafc" }}>
                  <th style={th}>Telecaller</th>
                  <th style={th}>Entries</th>
                  <th style={th}>Draft</th>
                  <th style={th}>Awaiting</th>
                  <th style={th}>Completed</th>
                  <th style={th}>Returned</th>
                  <th style={th}>Cancelled</th>
                  <th style={th}>Conversion</th>
                  <th style={th}>Delivered</th>
                  <th style={th}>Not delivered</th>
                  <th style={th}>Income ₹</th>
                  <th style={th}>Service ₹</th>
                  <th style={th}>Spare ₹</th>
                  <th style={th}>Others ₹</th>
                  <th style={th}>Balance ₹</th>
                  <th style={th}>Avg days</th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={16} style={{ ...td, textAlign: "center", color: "#64748b" }}>Loading…</td></tr>}
                {!loading && rows.length === 0 && <tr><td colSpan={16} style={{ ...td, textAlign: "center", color: "#94a3b8", padding: 24 }}>No data for this range</td></tr>}
                {!loading && rows.map((r) => (
                  <React.Fragment key={r.telecallerId}>
                    <tr style={{ borderTop: "1px solid #f1f5f9", cursor: "pointer", background: openId === r.telecallerId ? "#f8fafc" : undefined }} onClick={() => openDetail(r)}>
                      <td style={{ ...td, fontWeight: 700, color: "#4f46e5" }}>{openId === r.telecallerId ? "▾" : "▸"} {r.telecaller}</td>
                      <td style={td}>{r.entries}</td>
                      <td style={td}>{r.draft}</td>
                      <td style={td}>{r.awaiting}</td>
                      <td style={{ ...td, fontWeight: 800, color: "#15803d" }}>{r.completed}</td>
                      <td style={{ ...td, fontWeight: 800, color: r.returned ? "#dc2626" : "#94a3b8" }}>{r.returned || 0}</td>
                      <td style={td}>{r.cancelled}</td>
                      <td style={td}>{r.conversion}%</td>
                      <td style={{ ...td, fontWeight: 800, color: "#15803d" }}>{r.delivered || 0}</td>
                      <td style={td}>{r.notDelivered || 0}</td>
                      <td style={{ ...td, fontWeight: 800, color: "#0f766e" }}>₹{Number(r.income || 0).toLocaleString("en-IN")}</td>
                      <td style={td}>₹{Number(r.service || 0).toLocaleString("en-IN")}</td>
                      <td style={td}>₹{Number(r.spare || 0).toLocaleString("en-IN")}</td>
                      <td style={td}>₹{Number(r.others || 0).toLocaleString("en-IN")}</td>
                      <td style={td}>₹{Number(r.balance || 0).toLocaleString("en-IN")}</td>
                      <td style={td}>{r.completed ? r.avgDays : "—"}</td>
                    </tr>
                    {openId === r.telecallerId && (
                      <tr>
                        <td colSpan={16} style={{ background: "#f8fafc", padding: 0 }}>
                          <div style={{ position: "sticky", left: 0, boxSizing: "border-box", width: "calc(100vw - 180px)", maxWidth: 1100, padding: "8px 16px 16px", overflowX: "auto" }}>
                          <div style={{ fontWeight: 700, margin: "6px 0 8px" }}>{openName}: entries</div>
                          {detailLoading ? "Loading…" : (
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                              <thead>
                                <tr>{["S.No", "Customer", "Device", "Mode", "Created", "Status", "Job Sheet"].map((h) => <th key={h} style={{ ...th, fontSize: 11.5 }}>{h}</th>)}</tr>
                              </thead>
                              <tbody>
                                {detail.map((e) => {
                                  const [bg, fg, text] = STATUS[e.status] || STATUS.draft;
                                  return (
                                    <tr key={e._id} style={{ borderTop: "1px solid #e2e8f0" }}>
                                      <td style={td}>{e.serialNo}</td>
                                      <td style={td}>{e.customer?.name}<div style={{ fontSize: 12, color: "#64748b" }}>{e.customer?.contact}</div></td>
                                      <td style={td}>{[e.device?.make, e.device?.model].filter(Boolean).join(" ") || "—"}</td>
                                      <td style={td}>{e.deliveryMode === "walkin" ? "Walk-in" : "Courier"}</td>
                                      <td style={td}>{fmtDT(e.createdAt)}</td>
                                      <td style={td}><span style={{ background: bg, color: fg, padding: "2px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700 }}>{text}</span>{e.returned && <span title={e.returnReason || ""} style={{ background: "#fee2e2", color: "#b91c1c", padding: "2px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, marginLeft: 6 }}>↩ Returned{e.returnReason ? ` – ${e.returnReason}` : ""}</span>}</td>
                                      <td style={{ ...td, fontWeight: 700 }}>{e.jobSheetNo || "—"}</td>
                                    </tr>
                                  );
                                })}
                                {detail.length === 0 && <tr><td colSpan={7} style={{ ...td, color: "#94a3b8" }}>No entries</td></tr>}
                              </tbody>
                            </table>
                          )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: 12, color: "#64748b", marginTop: 10 }}>
            Entries = entries created in the selected date range. Completed = entries whose job sheet has been saved. Returned = completed entries whose device was later Delivered NR/NA. Conversion = Completed ÷ Entries.
          </div>
        </div>
      </div>
    </div>
  );
};

export default TelecallerReport;