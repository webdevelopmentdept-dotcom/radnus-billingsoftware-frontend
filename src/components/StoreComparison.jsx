// src/components/StoreComparison.jsx  (Analytics -> "Store wise" tab, admin only)
// Franchise-wise revenue: Store / City / State comparison. Admin store selector-a ignore pannum (eppovum ella store).
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";

const API = import.meta.env.VITE_API_URL;
const money = (n) => "₹" + Math.round(Number(n || 0)).toLocaleString("en-IN");
const ratingColor = (r) => (r == null ? "#94a3b8" : r < 3 ? "#dc2626" : r < 4 ? "#d97706" : "#16a34a");

const Kpi = ({ label, value, sub }) => (
  <div className="an-kpi">
    <div className="l">{label}</div>
    <div className="v">{value}</div>
    <div className="s">{sub && <span>{sub}</span>}</div>
  </div>
);

const Growth = ({ g }) => {
  if (g == null) return <span style={{ color: "#94a3b8" }}>—</span>;
  const up = g >= 0;
  return <span style={{ color: up ? "#16a34a" : "#dc2626", fontWeight: 700 }}>{up ? "▲" : "▼"} {Math.abs(g)}%</span>;
};

const StoreComparison = ({ range }) => {
  const [data, setData] = useState(null);
  const [view, setView] = useState("stores");           // stores | cities | states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState({ key: "income", dir: -1 });

  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    axios.get(`${API}/api/analytics/stores`, { params: { from: range.from, to: range.to } })
      .then((r) => { if (alive) setData(r.data); })
      .catch((e) => { if (alive) setError(e.response?.data?.message || "Could not load store comparison"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [range.from, range.to]);

  const columns = useMemo(() => {
    const first = {
      key: "name",
      label: view === "stores" ? "Store" : view === "cities" ? "City" : "State",
      render: (r) => (
        <>
          {r.name}
          {view === "stores" && r.code && (
            <span className="an-chip" style={{ marginLeft: 8, padding: "1px 8px", fontSize: ".66rem", cursor: "default" }}>{r.code}</span>
          )}
          {view === "stores" && r.active === false && <span style={{ marginLeft: 6, color: "#94a3b8", fontWeight: 500 }}>(inactive)</span>}
        </>
      ),
    };
    const geo =
      view === "stores" ? [{ key: "city", label: "City" }, { key: "state", label: "State" }]
      : view === "cities" ? [{ key: "state", label: "State" }, { key: "stores", label: "Stores" }]
      : [{ key: "stores", label: "Stores" }];
    return [
      first, ...geo,
      { key: "bookings", label: "Bookings" },
      { key: "delivered", label: "Delivered" },
      { key: "cancelled", label: "Cancelled" },
      { key: "open", label: "Pending now" },
      { key: "stale7", label: "Pending > 7d", render: (r) => <span style={{ color: r.stale7 ? "#dc2626" : undefined, fontWeight: r.stale7 ? 700 : 400 }}>{r.stale7}</span> },
      { key: "income", label: "Income", render: (r) => <b>{money(r.income)}</b> },
      { key: "profit", label: "Profit", render: (r) => money(r.profit) },
      { key: "margin", label: "Margin", render: (r) => (r.margin == null ? "—" : `${r.margin}%`) },
      { key: "share", label: "Share", render: (r) => (
          <>
            <span className="an-meter" style={{ width: Math.max(2, (r.share / 100) * 60) }} />{r.share}%
          </>
      ) },
      { key: "growth", label: "vs previous", render: (r) => <Growth g={r.growth} /> },
      { key: "avgTat", label: "Avg TAT", render: (r) => (r.avgTat == null ? "—" : `${r.avgTat}d`) },
      { key: "rating", label: "Feedback", render: (r) => (r.rating == null ? <span style={{ color: "#94a3b8" }}>—</span>
          : <span style={{ color: ratingColor(r.rating), fontWeight: 700 }}>★ {r.rating.toFixed(2)} <span style={{ color: "#94a3b8", fontWeight: 500 }}>({r.fbDone})</span></span>) },
    ];
  }, [view]);

  const rows = useMemo(() => {
    const list = data ? data[view] || [] : [];
    return [...list].sort((a, b) => {
      const x = a[sort.key], y = b[sort.key];
      if (typeof x === "string" || typeof y === "string") return String(x ?? "").localeCompare(String(y ?? "")) * sort.dir;
      return ((x ?? -1) - (y ?? -1)) * sort.dir;
    });
  }, [data, view, sort]);

  if (loading && !data) return <div className="an-empty">Loading store comparison…</div>;
  if (error) return <div className="an-err">{error}</div>;
  if (!data) return null;
  if (data.legacy) return <div className="an-empty">Stores are not set up yet (run node seedStores.js --apply)</div>;

  const t = data.totals || {};
  const top = (data.stores || [])[0];
  const toggle = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : -1 }));

  return (
    <>
      <div className="an-tiles">
        <Kpi label="Total income" value={money(t.income)} sub={t.growth == null ? null : `${t.growth >= 0 ? "▲" : "▼"} ${Math.abs(t.growth)}% vs previous period`} />
        <Kpi label="Total profit" value={money(t.profit)} sub={t.margin == null ? null : `${t.margin}% margin`} />
        <Kpi label="Stores" value={(data.stores || []).length} sub={`${(data.cities || []).length} cities · ${(data.states || []).length} states`} />
        <Kpi label="Top store" value={top && top.income > 0 ? top.name : "—"} sub={top && top.income > 0 ? `${money(top.income)} · ${top.share}% share` : null} />
      </div>

      <div className="an-card">
        <div className="an-h">
          Franchise comparison
          <span className="an-legend">Shows all stores (the store selector does not apply here) · Click a column to sort</span>
        </div>
        <div className="an-chips" style={{ marginBottom: 14 }}>
          {[["stores", "Store wise"], ["cities", "City wise"], ["states", "State wise"]].map(([k, l]) => (
            <button key={k} type="button" className={`an-chip ${view === k ? "on" : ""}`} onClick={() => setView(k)}>{l}</button>
          ))}
        </div>

        {!rows.length ? <div className="an-empty">No data in this range</div> : (
          <div className="an-scroll">
            <table className="an-table">
              <thead>
                <tr>{columns.map((c) => (
                  <th key={c.key} onClick={() => toggle(c.key)}>{c.label}{sort.key === c.key ? (sort.dir < 0 ? " ↓" : " ↑") : ""}</th>
                ))}</tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id || r.name}>{columns.map((c) => <td key={c.key}>{c.render ? c.render(r) : r[c.key]}</td>)}</tr>
                ))}
              </tbody>
              <tfoot>
                <tr>{columns.map((c, i) => (
                  <td key={c.key}>
                    {i === 0 ? "Total"
                      : c.key === "income" ? money(t.income)
                      : c.key === "profit" ? money(t.profit)
                      : c.key === "margin" ? (t.margin == null ? "—" : `${t.margin}%`)
                      : c.key === "share" ? "100%"
                      : c.key === "growth" ? <Growth g={t.growth} />
                      : c.key === "avgTat" ? (t.avgTat == null ? "—" : `${t.avgTat}d`)
                      : c.key === "rating" ? (t.rating == null ? "—" : `★ ${t.rating.toFixed(2)}`)
                      : ["bookings", "delivered", "cancelled", "open", "stale7"].includes(c.key) ? t[c.key] : ""}
                  </td>
                ))}</tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </>
  );
};

export default StoreComparison;