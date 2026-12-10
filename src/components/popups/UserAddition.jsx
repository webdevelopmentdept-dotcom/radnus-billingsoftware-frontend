import React, { useState, useEffect } from "react";
import axios from "axios";

const UserAddition = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState("user"); // "user" | "salesrep"
  const API = import.meta.env.VITE_API_URL;

  // ── USER FORM ──
  const [form, setForm] = useState({
    name: "",
    username: "",
    password: "",
    role: "user",
    feedbackAccess: "none",   // ✅ NEW
    storeId: "",
    feedbackStores: "own",
    linkedRep: ""
  });
  const [loading, setLoading] = useState(false);

  const me = JSON.parse(sessionStorage.getItem("user") || "{}");
  const isAdmin = me.role === "admin";
  const needsStore = isAdmin && (form.role === "storeManager" || form.role === "telecaller");
  const [stores, setStores] = useState([]);

  // ── SALES REP ──
  const [repList, setRepList] = useState([]);
  const [newName, setNewName] = useState("");
  const [repLoading, setRepLoading] = useState(false);

  useEffect(() => {
    window.getSelection()?.removeAllRanges();
    if (isAdmin) {
      axios.get(`${API}/api/stores`)
        .then(r => setStores((r.data || []).filter(s => s.active)))
        .catch(() => { });
    }
    fetchReps();
  }, []);

  const fetchReps = () =>
    axios.get(`${API}/api/salesreps`)
      .then(res => setRepList(res.data))
      .catch(() => { });

  // ── HANDLERS: USER ──
  const handleSubmit = async () => {
    if (!form.name.trim() || !form.username.trim() || !form.password.trim()) {
      alert("All fields required");
      return;
    }
    try {
      setLoading(true);
      if (needsStore && !form.storeId) {
        alert("Select a store for this role");
        return;
      }
      await axios.post(`${API}/api/users`, { ...form, storeId: form.storeId || undefined });
      alert("User created ✅");
      setForm({ name: "", username: "", password: "", role: "user", feedbackAccess: "none", linkedRep: "", storeId: "", feedbackStores: "own" });
      onClose();
    } catch (err) {
      alert(err.response?.data?.message || "Error ❌");
    } finally {
      setLoading(false);
    }
  };

  // ── HANDLERS: SALES REP ──
  const handleAddRep = async () => {
    if (!newName.trim()) { alert("Name required"); return; }
    setRepLoading(true);
    try {
      await axios.post(`${API}/api/salesreps`, { name: newName.trim() });
      setNewName("");
      fetchReps();
    } catch (err) {
      alert(err.response?.data?.message || "Error ❌");
    } finally {
      setRepLoading(false);
    }
  };


  const toggleRep = async (rep) => {
    const off = rep.active !== false;
    if (!window.confirm(off
      ? `Mark "${rep.name}" as relieved? Old data stays.`
      : `Mark "${rep.name}" as rejoined?`)) return;
    try {
      await axios.patch(`${API}/api/salesreps/${rep._id}/active`, { active: !off });
      fetchReps();
    } catch (err) {
      alert(err.response?.data?.message || "Update failed ❌");
    }
  };


  const handleDeleteRep = async (id) => {
    if (!window.confirm("Delete this service rep?")) return;
    await axios.delete(`${API}/api/salesreps/${id}`);
    fetchReps();
  };

  const roleColors = {
    user: { bg: "#eff6ff", border: "#3b82f6", text: "#1d4ed8", label: "👤 User (Reception)" },
    engineer: { bg: "#f0fdf4", border: "#22c55e", text: "#15803d", label: "🔧 Engineer" },
    admin: { bg: "#fef3c7", border: "#f59e0b", text: "#b45309", label: "⚙️ Admin" },
    storeManager: { bg: "#f5f3ff", border: "#8b5cf6", text: "#6d28d9", label: "🏬 Store Manager" },
    telecaller: { bg: "#fff7ed", border: "#f97316", text: "#c2410c", label: "📞 Telecaller" },
  };

  // ---- UI only styles (no logic change) ----
  const S = {
    label: { display: "block", marginBottom: 4, fontSize: 13, fontWeight: 600, color: "#374151" },
    field: {
      width: "100%", height: 38, padding: "0 12px", border: "1px solid #d9dee7", borderRadius: 8,
      fontSize: 14, color: "#111827", background: "#fff", outline: "none", boxSizing: "border-box",
    },
    group: { marginBottom: 14 },
    section: {
      fontSize: 11, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase",
      color: "#94a3b8", margin: "18px 0 10px", paddingBottom: 6, borderBottom: "1px solid #f1f5f9",
    },
    hint: { fontSize: 11, fontWeight: 500, color: "#94a3b8", marginLeft: 6 },
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1050, background: "rgba(15,23,42,0.6)",
        backdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: "#fff", color: "#111827", width: "100%", maxWidth: 480, maxHeight: "92vh",
          display: "flex", flexDirection: "column", borderRadius: 16,
          boxShadow: "0 20px 50px rgba(0,0,0,0.3)", overflow: "hidden",
        }}
      >
        {/* HEADER */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 24px 12px" }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#111", display: "flex", alignItems: "center", gap: 10 }}>
            <span>{activeTab === "user" ? "👤" : "🧑‍💼"}</span>
            {activeTab === "user" ? "Add New User" : "Service Rep Management"}
          </h2>
          <button
            onClick={onClose}
            style={{ width: 32, height: 32, borderRadius: 8, fontSize: 16, cursor: "pointer", border: "none", background: "#f1f5f9", color: "#475569" }}
          >✕</button>
        </div>

        {/* TAB TOGGLE */}
        <div style={{ display: "flex", gap: 4, background: "#f1f5f9", borderRadius: 10, padding: 4, margin: "0 24px 8px" }}>
          {[
            { key: "user", label: "👤 Add User" },
            { key: "salesrep", label: "🧑‍💼 Service Reps" },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                flex: 1, height: 34, border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600,
                background: activeTab === tab.key ? "#fff" : "transparent",
                color: activeTab === tab.key ? "#1d4ed8" : "#6b7280",
                boxShadow: activeTab === tab.key ? "0 1px 4px rgba(0,0,0,0.1)" : "none",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ══════════════ USER TAB ══════════════ */}
        {activeTab === "user" && (
          <>
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 24px 8px" }}>

              <div style={S.section}>Account</div>

              <div style={S.group}>
                <label style={S.label}>Full Name</label>
                <input
                  type="text"
                  placeholder="Enter full name"
                  style={S.field}
                  value={form.name}
                  onChange={e => {
                    const v = e.target.value;
                    const match = repList.filter(r => r.active !== false).find(
                      r => r.name.trim().toLowerCase() === v.trim().toLowerCase()
                    );
                    setForm({ ...form, name: v, linkedRep: match ? match.name : form.linkedRep });
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: 12 }}>
                <div style={{ ...S.group, flex: 1, minWidth: 0 }}>
                  <label style={S.label}>Username</label>
                  <input
                    type="text"
                    placeholder="Enter username"
                    style={S.field}
                    value={form.username}
                    onChange={e => setForm({ ...form, username: e.target.value })}
                  />
                </div>

                <div style={{ ...S.group, flex: 1, minWidth: 0 }}>
                  <label style={S.label}>Password</label>
                  <input
                    type="password"
                    placeholder="Enter password"
                    style={S.field}
                    value={form.password}
                    onChange={e => setForm({ ...form, password: e.target.value })}
                  />
                </div>
              </div>

              <div style={S.section}>Role &amp; Store</div>

              <div style={S.group}>
                <label style={{ ...S.label, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span>Role</span>
                  <span
                    style={{
                      padding: "2px 10px", borderRadius: 999, fontSize: 11, fontWeight: 600,
                      background: roleColors[form.role]?.bg,
                      border: `1px solid ${roleColors[form.role]?.border}`,
                      color: roleColors[form.role]?.text,
                    }}
                  >
                    {roleColors[form.role]?.label}
                  </span>
                </label>
                <select
                  style={S.field}
                  value={form.role}
                  onChange={e => setForm({ ...form, role: e.target.value })}
                >
                  <option value="user">👤 User (Reception)</option>
                  <option value="engineer">🔧 Engineer</option>
                  <option value="telecaller">📞 Telecaller</option>
                  {isAdmin && <option value="storeManager">🏬 Store Manager</option>}
                  {isAdmin && <option value="admin">⚙️ Admin</option>}
                </select>
              </div>

              {isAdmin && form.role !== "admin" && (
                <div style={S.group}>
                  <label style={S.label}>
                    Store {needsStore ? "(required)" : ""}
                  </label>
                  <select
                    style={S.field}
                    value={form.storeId}
                    onChange={e => setForm({ ...form, storeId: e.target.value })}
                  >
                    {!needsStore && <option value="">Current store (default)</option>}
                   {needsStore && <option value="">— Select store —</option>}
                  {stores.filter(s => !(s.isDefault && !needsStore)).map(s => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.city}){s.isDefault ? " – Main" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {form.role === "user" && (
                <>
                  <div style={S.section}>Access</div>

                  <div style={S.group}>
                    <label style={S.label}>Linked Service Rep</label>
                    <select
                      style={S.field}
                      value={form.linkedRep}
                      onChange={e => setForm({ ...form, linkedRep: e.target.value })}
                    >
                      <option value="">— Not a service rep —</option>
                      {repList.filter(r => r.active !== false || r.name === form.linkedRep).map(r => (
                        <option key={r._id} value={r.name}>{r.name}</option>
                      ))}
                    </select>
                  </div>

                  <div style={S.group}>
                    <label style={S.label}>Feedback Access</label>
                    <select
                      style={S.field}
                      value={form.feedbackAccess}
                      onChange={e => setForm({ ...form, feedbackAccess: e.target.value })}
                    >
                      <option value="none">None</option>
                      <option value="with_billing">Feedback + Billing work</option>
                      <option value="only">Feedback only</option>
                    </select>
                  </div>
                </>
              )}

              {isAdmin && form.role === "user" && (
                <div style={S.group}>
                  <label style={S.label}>
                    Feedback can see
                    <span style={S.hint}>(only if feedback access is given)</span>
                  </label>
                  <select
                    style={S.field}
                    value={form.feedbackStores}
                    onChange={e => setForm({ ...form, feedbackStores: e.target.value })}
                  >
                    <option value="own">My store only</option>
                    <option value="all">All stores</option>
                  </select>
                </div>
              )}

            </div>

            {/* FOOTER (always visible) */}
            <div style={{ display: "flex", gap: 10, padding: "14px 24px 18px", borderTop: "1px solid #eef0f4", background: "#fff" }}>
              <button
                onClick={onClose}
                style={{ flex: 1, height: 40, border: "1px solid #d9dee7", borderRadius: 8, background: "#fff", color: "#334155", fontWeight: 600, fontSize: 14, cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading}
                style={{ flex: 2, height: 40, border: "none", borderRadius: 8, background: "#2563eb", color: "#fff", fontWeight: 600, fontSize: 14, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}
              >
                {loading ? "Saving..." : "Save User"}
              </button>
            </div>
          </>
        )}

        {/* ══════════════ SALES REP TAB ══════════════ */}
        {activeTab === "salesrep" && (
          <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", padding: "8px 24px 20px" }}>

            {/* ADD INPUT */}
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <input
                style={{ ...S.field, flex: 1, minWidth: 0 }}
                placeholder="Service Rep Name (e.g. Kalai)"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleAddRep()}
              />
              <button
                onClick={handleAddRep}
                disabled={repLoading}
                style={{ height: 38, padding: "0 18px", border: "none", borderRadius: 8, background: "#2563eb", color: "#fff", fontWeight: 600, fontSize: 14, cursor: "pointer" }}
              >
                {repLoading ? "..." : "Add"}
              </button>
            </div>

            {/* LIST */}
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", maxHeight: 320, display: "flex", flexDirection: "column", gap: 8 }}>
              {repList.length === 0 ? (
                <p style={{ color: "#9ca3af", fontSize: 14, textAlign: "center", padding: "24px 0", margin: 0 }}>
                  No service reps yet. Add one above ☝️
                </p>
              ) : (
                repList.map((rep, i) => (
                  <div
                    key={rep._id}
                    style={{
                      display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10,
                      borderRadius: 12, padding: "8px 12px",
                      background: rep.active === false ? "#f8fafc" : "#f0fdf4",
                      border: `1px solid ${rep.active === false ? "#e2e8f0" : "#bbf7d0"}`,
                      opacity: rep.active === false ? 0.7 : 1,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      <div
                        style={{
                          flex: "0 0 32px", width: 32, height: 32, borderRadius: "50%", display: "flex",
                          alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700,
                          background: rep.active === false ? "#e2e8f0" : "#dcfce7",
                          color: rep.active === false ? "#64748b" : "#166534",
                        }}
                      >
                        {rep.name?.[0]?.toUpperCase()}
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 600, color: "#1f2937", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {rep.name}
                      </span>
                      {rep.active === false && (
                        <span style={{ flex: "0 0 auto", fontSize: 11, fontWeight: 700, color: "#b91c1c", background: "#fee2e2", padding: "2px 8px", borderRadius: 999 }}>
                          Relieved
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flex: "0 0 auto" }}>
                      <button
                        type="button"
                        onClick={() => toggleRep(rep)}
                        style={{
                          height: 26, padding: "0 10px", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer",
                          border: "1px solid", background: "#fff",
                          borderColor: rep.active === false ? "#86efac" : "#fcd34d",
                          color: rep.active === false ? "#15803d" : "#b45309",
                        }}
                      >
                        {rep.active === false ? "Rejoin" : "Relieve"}
                      </button>
                      <button
                        onClick={() => handleDeleteRep(rep._id)}
                        style={{ height: 26, padding: "0 10px", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer", border: "1px solid #fecaca", background: "#fff", color: "#dc2626" }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {repList.length > 0 && (
              <p style={{ fontSize: 12, color: "#9ca3af", textAlign: "center", margin: "12px 0 0" }}>
                {repList.length} service rep{repList.length > 1 ? "s" : ""} registered
              </p>
            )}

          </div>
        )}

      </div>
    </div>
  );
};

export default UserAddition;