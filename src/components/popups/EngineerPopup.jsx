import React, { useEffect, useState } from "react";
import axios from "axios";
import { getActiveStoreId } from "../../activeStore";

const EngineerPopup = ({ onClose }) => {
  const [list, setList] = useState([]);
  const [name, setName] = useState("");
  const [editId, setEditId] = useState(null);
  const isAdmin = JSON.parse(sessionStorage.getItem("user") || "{}").role === "admin";
  const [stores, setStores] = useState([]);
  const [storeId, setStoreId] = useState("");   // "" = store-a maathala (new: Main, edit: ippo irukkura store)
  const mainStore = stores.find(s => s.isDefault);
  const storeName = (id) => {
    if (!stores.length) return "";
    const s = stores.find(x => String(x._id) === String(id));
    return s ? s.name : (mainStore?.name || "Main Store");   // illa / theriyaadha = Main
  };
  const API = import.meta.env.VITE_API_URL;

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    fetchData();
    if (isAdmin) {
      axios.get(`${API}/api/stores`)
        .then(r => setStores((r.data || []).filter(s => s.active)))
        .catch(() => { });
    }
  }, []);

  const fetchData = async () => {
    const res = await axios.get(`${API}/api/engineers`);
    setList(res.data);
  };

  const handleSave = async () => {
    if (!name.trim()) return alert("Enter engineer name");
    if (editId) {
      await axios.put(`${API}/api/engineers/${editId}`, { name, ...(isAdmin && storeId ? { storeId } : {}) }); setStoreId("");
    } else {
      await axios.post(`${API}/api/engineers`, { name, ...(isAdmin && storeId ? { storeId } : {}) }); setStoreId("");
    }
    setName("");
    setEditId(null);
    fetchData();
  };

  const handleEdit = (e) => {
    setName(e.name);
    setEditId(e._id);
    setStoreId(e.storeId ? String(e.storeId) : "");
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this engineer?")) return;
    await axios.delete(`${API}/api/engineers/${id}`);
    fetchData();
  };

  // ---- UI only styles (no logic change) ----
  const th = {
    padding: "10px 14px", background: "#f8fafc", color: "#64748b", fontSize: 11, fontWeight: 700,
    textTransform: "uppercase", letterSpacing: ".04em", borderBottom: "1px solid #e5e7eb",
    position: "sticky", top: 0, zIndex: 1,
  };
  const td = { padding: "10px 14px", borderBottom: "1px solid #f1f5f9", verticalAlign: "middle", fontSize: 14 };
  const field = {
    height: 38, padding: "0 12px", border: "1px solid #d9dee7", borderRadius: 8,
    color: "#111827", fontSize: 14, background: "#fff", outline: "none", boxSizing: "border-box",
  };
  const btn = (bg) => ({
    backgroundColor: bg, color: "#fff", border: "none", height: 38, padding: "0 18px",
    borderRadius: 8, cursor: "pointer", fontWeight: 600, fontSize: 14, whiteSpace: "nowrap",
  });
  const smBtn = (bg) => ({
    backgroundColor: bg, color: "#fff", border: "none", height: 30, minWidth: 64, padding: "0 12px",
    borderRadius: 6, cursor: "pointer", fontWeight: 600, fontSize: 13,
  });

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1050, background: "rgba(15,23,42,0.55)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "#ffffff", color: "#111827", width: "100%", maxWidth: 560,
          maxHeight: "90vh", display: "flex", flexDirection: "column",
          borderRadius: 16, boxShadow: "0 20px 50px rgba(0,0,0,0.3)", overflow: "hidden",
        }}
      >
        {/* HEADER */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 24px", borderBottom: "1px solid #eef0f4" }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "#111", margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
            👨‍🔧 Engineer Master
            <span style={{ fontSize: 12, fontWeight: 600, background: "#eef2ff", color: "#4338ca", padding: "2px 10px", borderRadius: 999 }}>
              {list.length}
            </span>
          </h2>
          <button
            onClick={onClose}
            style={{ width: 32, height: 32, borderRadius: 8, fontSize: 16, cursor: "pointer", border: "none", background: "#f1f5f9", color: "#475569" }}
          >✕</button>
        </div>

        {/* FORM */}
        <div style={{ padding: "16px 24px 8px" }}>

          {/* STORE (admin only) */}
          {isAdmin && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 700, color: "#475569" }}>Store</label>
              <select
                value={storeId || getActiveStoreId() || (mainStore ? mainStore._id : "")}
                onChange={(e) => setStoreId(e.target.value)}
                style={{ ...field, width: "100%" }}
              >
                {stores.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.city}){s.isDefault ? " – Main" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* INPUT ROW */}
          <div style={{ display: "flex", gap: 8 }}>
            <input
              type="text"
              placeholder="Enter Engineer Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              style={{ ...field, flex: 1, minWidth: 0 }}
            />
            <button onClick={handleSave} style={btn(editId ? "#f59e0b" : "#16a34a")}>
              {editId ? "Update" : "Add"}
            </button>
            {editId && (
              <button
                onClick={() => { setName(""); setEditId(null); setStoreId(""); }}
                style={{ ...btn("#6b7280"), padding: "0 12px" }}
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* TABLE */}
        <div style={{ padding: "8px 24px 0", flex: 1, minHeight: 0, display: "flex" }}>
          <div style={{ flex: 1, overflowY: "auto", maxHeight: 340, border: "1px solid #e5e7eb", borderRadius: 10 }}>
            <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, tableLayout: "fixed" }}>
              <colgroup>
                <col style={{ width: 48 }} />
                <col />
                <col style={{ width: 160 }} />
              </colgroup>
              <thead>
                <tr>
                  <th style={{ ...th, textAlign: "left" }}>#</th>
                  <th style={{ ...th, textAlign: "left" }}>Engineer Name</th>
                  <th style={{ ...th, textAlign: "center" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {list.map((e, i) => (
                  <tr key={e._id}>
                    <td style={{ ...td, color: "#94a3b8", fontSize: 13 }}>{i + 1}</td>
                    <td style={{ ...td, fontWeight: 600 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={e.name}>
                          🔧 {e.name}
                        </span>
                        {isAdmin && storeName(e.storeId) && (
                          <span style={{ flex: "0 0 auto", whiteSpace: "nowrap", fontSize: 11, fontWeight: 700, background: "#e0e7ff", color: "#3730a3", padding: "2px 8px", borderRadius: 999 }}>
                            {storeName(e.storeId)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ ...td, textAlign: "center" }}>
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        <button onClick={() => handleEdit(e)} style={smBtn("#2563eb")}>
                          Edit
                        </button>
                        <button onClick={() => handleDelete(e._id)} style={smBtn("#dc2626")}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {list.length === 0 && (
                  <tr>
                    <td colSpan={3} style={{ padding: "20px", textAlign: "center", color: "#9ca3af" }}>
                      No engineers added yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* FOOTER */}
        <div style={{ padding: "14px 24px 18px", textAlign: "right" }}>
          <button
            onClick={onClose}
            style={{ height: 34, padding: "0 16px", border: "1px solid #d9dee7", borderRadius: 8, cursor: "pointer", background: "#fff", color: "#334155", fontWeight: 600 }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default EngineerPopup;