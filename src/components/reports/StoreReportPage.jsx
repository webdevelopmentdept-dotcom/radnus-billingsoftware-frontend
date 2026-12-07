import React, { useEffect, useMemo, useState, useCallback } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, Store, Search, RotateCcw, Printer, FileSpreadsheet,
  Loader2, Inbox, IndianRupee, PackageCheck, ClipboardList, TrendingUp,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL;

/* ================= HELPERS ================= */
const istToday = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const monthStart = () => istToday().slice(0, 8) + "01";
const fmtDMY = (ymd) => (ymd ? ymd.split("-").reverse().join("-") : "—");
const money = (n) => `₹${Math.round(Number(n || 0)).toLocaleString("en-IN")}`;

const COLS = [
  { key: "name", label: "Store", text: true },
  { key: "city", label: "City", text: true },
  { key: "bookings", label: "Received" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
  { key: "open", label: "Pending (now)" },
  { key: "stale7", label: "Pending 7d+" },
  { key: "income", label: "Income", money: true },
  { key: "profit", label: "Service Profit", money: true },
  { key: "margin", label: "Margin", pct: true },
  { key: "share", label: "Share", pct: true },
  { key: "growth", label: "Growth", growth: true },
  { key: "avgTat", label: "Avg TAT (days)" },
];

const Kpi = ({ icon: Icon, tone, label, value }) => (
  <div className="sr-kpi">
    <div className="sr-kpi-ic" style={{ background: tone.bg, color: tone.fg }}><Icon size={20} /></div>
    <div>
      <div className="sr-kpi-l">{label}</div>
      <div className="sr-kpi-v">{value}</div>
    </div>
  </div>
);

const StoreReportPage = () => {
  const navigate = useNavigate();
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(istToday());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState({ key: "income", dir: -1 });

  const load = useCallback(async (f, t) => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${API}/api/analytics/stores`, { params: { from: f, to: t } });
      setData(res.data);
    } catch (e) {
      setError(e.response?.data?.message || "Report load aagala ❌");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(from, to); /* first load */ }, []); // eslint-disable-line

  const handleSearch = () => load(from, to);
  const handleReset = () => {
    const f = monthStart(), t = istToday();
    setFrom(f); setTo(t); load(f, t);
  };

  const rows = useMemo(() => {
    const list = [...(data?.stores || [])];
    const { key, dir } = sort;
    list.sort((a, b) => {
      const x = a[key], y = b[key];
      if (typeof x === "string" || typeof y === "string")
        return String(x ?? "").localeCompare(String(y ?? "")) * dir;
      return ((x ?? -1) - (y ?? -1)) * dir;
    });
    return list;
  }, [data, sort]);

  const totals = data?.totals;
  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: -1 }));

  const cell = (r, c) => {
    const v = r[c.key];
    if (c.money) return money(v);
    if (c.pct) return v == null ? "—" : `${v}%`;
    if (c.growth)
      return v == null ? "—" : (
        <span style={{ color: v >= 0 ? "#16a34a" : "#dc2626", fontWeight: 700 }}>
          {v >= 0 ? "▲" : "▼"} {Math.abs(v)}%
        </span>
      );
    if (c.key === "avgTat") return v == null ? "—" : v;
    return v ?? "—";
  };

  const exportExcel = () => {
    const toRow = (r, label) => ({
      Store: label || r.name,
      Code: label ? "" : r.code,
      City: label ? "" : r.city,
      State: label ? "" : r.state,
      Received: r.bookings,
      Delivered: r.delivered,
      Cancelled: r.cancelled,
      "Pending (now)": r.open,
      "Pending 7d+": r.stale7,
      Income: r.income,
      "Service Profit": r.profit,
      "Margin %": r.margin ?? "",
      "Share %": r.share ?? "",
      "Growth %": r.growth ?? "",
      "Avg TAT (days)": r.avgTat ?? "",
    });
    const out = rows.map((r) => toRow(r));
    if (totals) out.push(toRow(totals, "TOTAL"));
    const ws = XLSX.utils.json_to_sheet(out);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Store Report");
    XLSX.writeFile(wb, `Store_Report_${from}_to_${to}.xlsx`);
  };

  return (
    <div className="sr-page">
      <style>{CSS}</style>
      <div className="sr-wrap">
        <button className="sr-back sr-noprint" onClick={() => navigate("/report")}>
          <ArrowLeft size={16} /> Back to Reports
        </button>

        <div className="sr-head">
          <div className="sr-title">
            <Store size={26} color="#6366f1" />
            <div>
              <h1>Store Wise Report</h1>
              <p>
                {fmtDMY(data?.range?.from || from)} to {fmtDMY(data?.range?.to || to)}
                {data?.prevRange && ` · Growth vs ${fmtDMY(data.prevRange.from)} to ${fmtDMY(data.prevRange.to)}`}
              </p>
            </div>
          </div>
          <div className="sr-actions sr-noprint">
            <button className="sr-btn sr-green" onClick={exportExcel} disabled={!rows.length}>
              <FileSpreadsheet size={16} /> Excel
            </button>
            <button className="sr-btn sr-dark" onClick={() => window.print()} disabled={!rows.length}>
              <Printer size={16} /> Print
            </button>
          </div>
        </div>

        <div className="sr-card sr-noprint sr-filters">
          <label>From
            <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>To
            <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button className="sr-btn sr-red" onClick={handleSearch} disabled={loading}>
            <Search size={16} /> Search
          </button>
          <button className="sr-btn sr-light" onClick={handleReset} disabled={loading}>
            <RotateCcw size={16} /> Reset
          </button>
        </div>

        {totals && (
          <div className="sr-kpis">
            <Kpi icon={ClipboardList} tone={{ bg: "#dbeafe", fg: "#2563eb" }} label="Received" value={totals.bookings} />
            <Kpi icon={PackageCheck} tone={{ bg: "#d1fae5", fg: "#047857" }} label="Delivered" value={totals.delivered} />
            <Kpi icon={IndianRupee} tone={{ bg: "#ede9fe", fg: "#7c3aed" }} label="Total Income" value={money(totals.income)} />
            <Kpi icon={TrendingUp} tone={{ bg: "#fef3c7", fg: "#d97706" }} label="Service Profit" value={money(totals.profit)} />
          </div>
        )}

        {error && <div className="sr-error">{error}</div>}

        <div className="sr-card" style={{ padding: 0, overflow: "hidden" }}>
          {loading ? (
            <div className="sr-empty"><Loader2 size={28} className="sr-spin" /> Loading...</div>
          ) : data?.legacy ? (
            <div className="sr-empty"><Inbox size={28} /> Stores innum set up aagala.</div>
          ) : !rows.length ? (
            <div className="sr-empty"><Inbox size={28} /> Indha date range-la data illa.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>#</th>
                    {COLS.map((c) => (
                      <th key={c.key} onClick={() => toggleSort(c.key)}
                        style={{ textAlign: c.text ? "left" : "right", cursor: "pointer" }}>
                        {c.label}{sort.key === c.key ? (sort.dir === -1 ? " ▼" : " ▲") : ""}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id} style={r.active ? undefined : { opacity: 0.55 }}>
                      <td>{i + 1}</td>
                      {COLS.map((c) => (
                        <td key={c.key} style={{ textAlign: c.text ? "left" : "right" }}>
                          {c.key === "name" ? (
                            <>
                              <b>{r.name}</b>
                              <span className="sr-chip">{r.code}</span>
                              {r.isDefault && <span className="sr-chip sr-main">Main</span>}
                              {!r.active && <span className="sr-chip sr-off">Inactive</span>}
                            </>
                          ) : cell(r, c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {totals && (
                  <tfoot>
                    <tr>
                      <td></td>
                      {COLS.map((c) => (
                        <td key={c.key} style={{ textAlign: c.text ? "left" : "right" }}>
                          {c.key === "name" ? "TOTAL" : c.key === "city" ? "" : cell(totals, c)}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>

        <p className="sr-note">
          Received = indha dates-la create aana jobs · Delivered = indha dates-la deliver aanadhu ·
          Income / Service Profit = revenue ledger-la indha dates-la vandhadhu ·
          Pending (now) = ippo open-la irukkura jobs (date filter apply aagaadhu).
        </p>
      </div>
    </div>
  );
};

const CSS = `
.sr-page{background:#f8fafc;min-height:100vh;padding:24px 16px;font-family:inherit}
.sr-wrap{max-width:1300px;margin:0 auto}
.sr-back{display:inline-flex;align-items:center;gap:8px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:9px 16px;font-weight:600;cursor:pointer;margin-bottom:16px}
.sr-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px}
.sr-title{display:flex;align-items:center;gap:12px}
.sr-title h1{font-size:24px;font-weight:800;margin:0;color:#0f172a}
.sr-title p{margin:2px 0 0;color:#64748b;font-size:13px}
.sr-actions{display:flex;gap:8px}
.sr-btn{display:inline-flex;align-items:center;gap:6px;border:none;border-radius:10px;padding:9px 16px;font-weight:700;font-size:14px;cursor:pointer}
.sr-btn:disabled{opacity:.5;cursor:not-allowed}
.sr-green{background:#16a34a;color:#fff}.sr-dark{background:#334155;color:#fff}
.sr-red{background:#dc2626;color:#fff}.sr-light{background:#e2e8f0;color:#0f172a}
.sr-card{background:#fff;border-radius:14px;box-shadow:0 1px 4px rgba(0,0,0,.06);padding:16px;margin-bottom:16px}
.sr-filters{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap}
.sr-filters label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:#475569}
.sr-filters input{border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;font-size:14px}
.sr-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px}
.sr-kpi{display:flex;align-items:center;gap:12px;background:#fff;border-radius:14px;padding:14px;box-shadow:0 1px 4px rgba(0,0,0,.06)}
.sr-kpi-ic{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center}
.sr-kpi-l{font-size:12px;color:#64748b;font-weight:600}.sr-kpi-v{font-size:20px;font-weight:800;color:#0f172a}
.sr-table{width:100%;border-collapse:collapse;font-size:13.5px;min-width:1100px}
.sr-table th{background:#fef3c7;padding:10px 12px;font-size:12px;text-transform:uppercase;letter-spacing:.3px;color:#78350f;white-space:nowrap;user-select:none}
.sr-table td{padding:10px 12px;border-top:1px solid #f1f5f9;white-space:nowrap}
.sr-table tbody tr:hover{background:#f8fafc}
.sr-table tfoot td{background:#f1f5f9;font-weight:800;border-top:2px solid #cbd5e1}
.sr-chip{margin-left:6px;background:#ede9fe;color:#5b21b6;border-radius:6px;padding:1px 7px;font-size:11px;font-weight:700}
.sr-main{background:#dbeafe;color:#1d4ed8}.sr-off{background:#fee2e2;color:#b91c1c}
.sr-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:48px;color:#94a3b8;font-weight:600}
.sr-error{background:#fee2e2;color:#b91c1c;border-radius:10px;padding:10px 14px;margin-bottom:12px;font-weight:600}
.sr-note{color:#64748b;font-size:12px;line-height:1.6}
.sr-spin{animation:srspin 1s linear infinite}
@keyframes srspin{to{transform:rotate(360deg)}}
@media print{.sr-noprint{display:none !important}.sr-page{background:#fff;padding:0}.sr-card,.sr-kpi{box-shadow:none}}
`;

export default StoreReportPage;