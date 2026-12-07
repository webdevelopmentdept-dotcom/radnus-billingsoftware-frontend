import React, { useEffect, useState } from "react";
import axios from "axios";

const FaultPopup = ({ onClose }) => {
  const [faults, setFaults] = useState([]);
  const [faultName, setFaultName] = useState("");
  const [editId, setEditId] = useState(null);
  const API = import.meta.env.VITE_API_URL;
  

  useEffect(() => {
    fetchFaults();
  }, []);

  const fetchFaults = async () => {
    const res = await axios.get(`${API}/api/faults`);
    setFaults(res.data);
  };

  const handleSave = async () => {
    if (!faultName.trim()) {
      alert("Enter fault name");
      return;
    }

    try {
      if (editId) {
        await axios.put(`${API}/api/faults/${editId}`, {
          name: faultName,
        });
      } else {
        const res = await axios.post(`${API}/api/faults`, {
          name: faultName,
        });

        // ✅ NEW — backend now returns { alreadyExists, message } instead of silently
        // returning the existing record. Show the user clearly whether this was a
        // fresh add or it matched an existing fault case-insensitively
        // (e.g. typing "Screen Crack" when "screen crack" already exists).
        if (res.data?.alreadyExists) {
          alert(res.data.message || `"${res.data.name}" already exists ⚠️`);
        }
      }

      setFaultName("");
      setEditId(null);
      fetchFaults();
      // ✅ NEW — tells JobSheetPage (and anywhere else listening) that the fault master
      // list changed, so its Visual Inspection dropdown can refetch immediately instead
      // of staying stuck with whatever it had at page-load time.
      window.dispatchEvent(new Event("faultListUpdated"));

    } catch (err) {
      console.error(err);
      alert("Error saving fault ❌");
    }
  };

  const handleEdit = (f) => {
    setFaultName(f.name);
    setEditId(f._id);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this fault?")) return;

    await axios.delete(`${API}/api/faults/${id}`);
    fetchFaults();
    // ✅ NEW — same reason as above, so a deleted fault also disappears live from Job Sheet.
    window.dispatchEvent(new Event("faultListUpdated"));
  };

  // ---- UI only styles (no logic change) ----
  const th = {
    padding: "10px 14px", background: "#f8fafc", color: "#64748b", fontSize: 11, fontWeight: 700,
    textTransform: "uppercase", letterSpacing: ".04em", borderBottom: "1px solid #e5e7eb",
    position: "sticky", top: 0, zIndex: 1,
  };
  const td = { padding: "9px 14px", borderBottom: "1px solid #f1f5f9", verticalAlign: "middle", fontSize: 14 };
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
          background: "#fff", color: "#111827", width: "100%", maxWidth: 640, maxHeight: "90vh",
          display: "flex", flexDirection: "column", borderRadius: 16,
          boxShadow: "0 20px 50px rgba(0,0,0,0.3)", overflow: "hidden",
        }}
      >

        {/* HEADER */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 24px", borderBottom: "1px solid #eef0f4" }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#111", display: "flex", alignItems: "center", gap: 10 }}>
            ⚙ Fault Master
            <span style={{ fontSize: 12, fontWeight: 600, background: "#eef2ff", color: "#4338ca", padding: "2px 10px", borderRadius: 999 }}>
              {faults.length}
            </span>
          </h2>
          <button
            onClick={onClose}
            style={{ width: 32, height: 32, borderRadius: 8, fontSize: 16, cursor: "pointer", border: "none", background: "#f1f5f9", color: "#475569" }}
          >✕</button>
        </div>

        {/* INPUT */}
        <div style={{ display: "flex", gap: 8, padding: "16px 24px 12px" }}>
          <input
            placeholder="Enter Fault"
            value={faultName}
            onChange={(e) => setFaultName(e.target.value)}
            style={{
              flex: 1, minWidth: 0, height: 38, padding: "0 12px", border: "1px solid #d9dee7", borderRadius: 8,
              fontSize: 14, color: "#111827", background: "#fff", outline: "none", boxSizing: "border-box",
            }}
          />
          <button
            onClick={handleSave}
            style={{
              height: 38, padding: "0 20px", border: "none", borderRadius: 8, color: "#fff", fontWeight: 600,
              fontSize: 14, cursor: "pointer", backgroundColor: editId ? "#f59e0b" : "#16a34a",
            }}
          >
            {editId ? "Update" : "Add"}
          </button>
        </div>

        {/* TABLE */}
        <div style={{ padding: "0 24px", flex: 1, minHeight: 0, display: "flex" }}>
          <div style={{ flex: 1, overflowY: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
            <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, tableLayout: "fixed" }}>
              <colgroup>
                <col />
                <col style={{ width: 170 }} />
              </colgroup>
              <thead>
                <tr>
                  <th style={{ ...th, textAlign: "left" }}>Fault</th>
                  <th style={{ ...th, textAlign: "center" }}>Action</th>
                </tr>
              </thead>

              <tbody>
                {faults.map((f) => (
                  <tr key={f._id}>
                    <td style={{ ...td, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={f.name}>
                      {f.name}
                    </td>
                    <td style={{ ...td, textAlign: "center" }}>
                      <div style={{ display: "inline-flex", gap: 6 }}>

                        <button style={smBtn("#2563eb")} onClick={() => handleEdit(f)}>
                          Edit
                        </button>

                        <button style={smBtn("#dc2626")} onClick={() => handleDelete(f._id)}>
                          Delete
                        </button>

                      </div>
                    </td>
                  </tr>
                ))}
                {faults.length === 0 && (
                  <tr>
                    <td colSpan={2} style={{ padding: 20, textAlign: "center", color: "#9ca3af" }}>
                      No faults added yet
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

export default FaultPopup;