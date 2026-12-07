import React, { useEffect, useState } from "react";
import axios from "axios";

const UserListPopup = ({ onClose }) => {

  const [users, setUsers] = useState([]);
  const [reps, setReps] = useState([]);
  const [error, setError] = useState("");
  const API = import.meta.env.VITE_API_URL;

  const isAdmin = JSON.parse(sessionStorage.getItem("user") || "{}").role === "admin";
  const [stores, setStores] = useState([]);
  const [myStore, setMyStore] = useState("");
  const mainStore = stores.find(s => s.isDefault);
  // storeId illa / theriyaadha id = Main Store (backend storeScope maariye)
  const storeOf = (u) => {
    const known = stores.find(s => String(s._id) === String(u.storeId));
    return known ? known._id : (mainStore ? mainStore._id : "");
  };

  useEffect(() => {
    fetchUsers();
    axios.get(`${API}/api/salesreps`).then(r => setReps(r.data)).catch(() => { });
    if (isAdmin) {
      axios.get(`${API}/api/stores`).then(r => setStores(r.data || [])).catch(() => { });
    } else {
      axios.get(`${API}/api/stores/mine`).then(r => setMyStore(r.data?.store?.name || "")).catch(() => { });
    }  // ✅ NEW
  }, []);

  const fetchUsers = async () => {
    try {
      setError("");
      const res = await axios.get(`${API}/api/users`);
      setUsers(res.data);
    } catch (err) {
      setError(
        `${err.response?.status || ""} ${err.response?.data?.message || err.message}`
      );
    }
  };

  // ✅ NEW — dropdown maathina udane save
  const updateAccess = async (id, patch) => {
    try {
      await axios.patch(`${API}/api/users/${id}/access`, patch);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || "Update failed ❌");
    }
  };

  const updateStore = async (u, storeId) => {
    const s = stores.find(x => String(x._id) === String(storeId));
    if (!window.confirm(`Move "${u.username}" to ${s?.name || "this store"}?`)) return;
    try {
      await axios.patch(`${API}/api/users/${u._id}/store`, { storeId });
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || "Store update failed ❌");
    }
  };

  const toggleActive = async (u) => {
    const off = u.active !== false;
    if (!window.confirm(off
      ? `Deactivate "${u.username}"? They will not be able to login. Old data stays.`
      : `Reactivate "${u.username}"?`)) return;
    try {
      await axios.patch(`${API}/api/users/${u._id}/${off ? "deactivate" : "reactivate"}`);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || "Update failed ❌");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this user?")) return;
    try {
      await axios.delete(`${API}/api/users/${id}`);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || "Delete failed ❌");
    }
  };

  // ---- UI only helpers (no logic change) ----
  const roleLabel = (role) => (role === "storeManager" ? "Store Manager" : role);
  const roleClass = (role) =>
    role === "admin" ? "ulp-role ulp-role-admin"
      : role === "engineer" ? "ulp-role ulp-role-engineer"
        : role === "storeManager" ? "ulp-role ulp-role-manager"
          : "ulp-role ulp-role-user";

  return (

    <div className="modal d-block ulp" style={{ background: "rgba(15,23,42,0.55)" }}>

      <style>{`
        .ulp .ulp-card { border: 0; border-radius: 14px; overflow: hidden; box-shadow: 0 20px 50px rgba(0,0,0,.25); }
        .ulp .ulp-head { padding: 16px 24px; border-bottom: 1px solid #eef0f4; display: flex; align-items: center; justify-content: space-between; }
        .ulp .ulp-title { font-size: 1.15rem; font-weight: 700; margin: 0; display: flex; align-items: center; gap: 10px; }
        .ulp .ulp-count { font-size: .75rem; font-weight: 600; background: #eef2ff; color: #4338ca; padding: 3px 10px; border-radius: 999px; }
        .ulp .ulp-body { padding: 0; max-height: 70vh; overflow: auto; }
        .ulp .ulp-table { width: 100%; min-width: 980px; table-layout: fixed; border-collapse: separate; border-spacing: 0; margin: 0; }
        .ulp .ulp-table thead th {
          position: sticky; top: 0; z-index: 2; background: #f8fafc; color: #64748b;
          font-size: .72rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em;
          padding: 12px 14px; border-bottom: 1px solid #e5e7eb; white-space: nowrap;
        }
        .ulp .ulp-table tbody td { padding: 12px 14px; vertical-align: middle; border-bottom: 1px solid #f1f5f9; font-size: .9rem; }
        .ulp .ulp-table tbody tr:hover { background: #fafbff; }
        .ulp .ulp-table tbody tr:last-child td { border-bottom: 0; }
        .ulp .ulp-user { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .ulp .ulp-avatar {
          flex: 0 0 32px; width: 32px; height: 32px; border-radius: 50%; background: #e0e7ff; color: #4338ca;
          display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: .85rem; text-transform: uppercase;
        }
        .ulp .ulp-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .ulp .ulp-role { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: .75rem; font-weight: 600; text-transform: capitalize; }
        .ulp .ulp-role-admin { background: #fee2e2; color: #b91c1c; }
        .ulp .ulp-role-engineer { background: #dbeafe; color: #1d4ed8; }
        .ulp .ulp-role-manager { background: #fef3c7; color: #b45309; }
        .ulp .ulp-role-user { background: #dcfce7; color: #15803d; }
        .ulp .ulp-relieved { background: #fee2e2; color: #b91c1c; font-size: .68rem; font-weight: 700; padding: 2px 8px; border-radius: 999px; flex: 0 0 auto; }
        .ulp .ulp-select { width: 100%; font-size: .85rem; border-radius: 8px; border-color: #d9dee7; }
        .ulp .ulp-dash { color: #cbd5e1; }
        .ulp .ulp-text { color: #475569; font-size: .85rem; }
        .ulp .ulp-btn { width: 108px; font-size: .8rem; font-weight: 600; border-radius: 8px; }
        .ulp .ulp-off { opacity: .55; background: #f8fafc; }
      `}</style>

      <div className="modal-dialog modal-xl modal-dialog-centered">
        <div className="modal-content bg-white text-dark ulp-card">

          {/* HEADER */}
          <div className="ulp-head bg-white text-dark">
            <h5 className="ulp-title">
              👤 User List <span className="ulp-count">{users.length}</span>
            </h5>
            <button className="btn-close" onClick={onClose}></button>
          </div>

          {/* BODY */}
          <div className="ulp-body bg-white text-dark">

            {error && <div className="alert alert-danger py-2 m-3">{error}</div>}

            <table className="ulp-table bg-white text-dark">

              <colgroup>
                <col style={{ width: "18%" }} />
                <col style={{ width: "11%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "15%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "10%" }} />
              </colgroup>

              <thead>
                <tr>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Store</th>
                  <th>Linked Rep</th>
                  <th>Feedback Access</th>
                  <th>Feedback Stores</th>
                  <th style={{ textAlign: "center" }}>Action</th>
                </tr>
              </thead>

              <tbody>

                {users.map((u) => (

                  <tr key={u._id} className={u.active === false ? "ulp-off" : ""}>
                    <td>
                      <div className="ulp-user">
                        <div className="ulp-avatar">{(u.username || "?").charAt(0)}</div>
                        <span className="ulp-name" title={u.username}>{u.username}</span>
                        {u.active === false && <span className="ulp-relieved">Relieved</span>}
                      </div>
                    </td>
                    <td><span className={roleClass(u.role)}>{roleLabel(u.role)}</span></td>
                    <td>
                      {u.role === "admin" ? <span className="ulp-dash">—</span> : isAdmin ? (
                        <select
                          className="form-select form-select-sm ulp-select"
                          value={storeOf(u)}
                          onChange={e => updateStore(u, e.target.value)}
                        >
                          {stores.map(s => (
                            <option key={s._id} value={s._id} disabled={!s.active}>
                              {s.name}{s.isDefault ? " (Main)" : ""}
                            </option>
                          ))}
                        </select>
                      ) : <span className="ulp-text">{myStore || "—"}</span>}
                    </td>

                    <td>
                      {u.role === "user" ? (
                        <select
                          className="form-select form-select-sm ulp-select"
                          value={u.linkedRep || ""}
                          onChange={e => updateAccess(u._id, { linkedRep: e.target.value })}
                        >
                          <option value="">—</option>
                          {reps.map(r => <option key={r._id} value={r.name}>{r.name}</option>)}
                        </select>
                      ) : <span className="ulp-dash">—</span>}
                    </td>
                    <td>
                      {u.role === "user" ? (
                        <select
                          className="form-select form-select-sm ulp-select"
                          value={u.feedbackAccess || "none"}
                          onChange={e => updateAccess(u._id, { feedbackAccess: e.target.value })}
                        >
                          <option value="none">None</option>
                          <option value="with_billing">Feedback + Billing</option>
                          <option value="only">Feedback only</option>
                        </select>
                      ) : <span className="ulp-dash">—</span>}
                    </td>
                    <td>
                      {u.role === "user" && u.feedbackAccess && u.feedbackAccess !== "none" ? (
                        isAdmin ? (
                          <select
                            className="form-select form-select-sm ulp-select"
                            value={u.feedbackStores || "own"}
                            onChange={e => updateAccess(u._id, { feedbackStores: e.target.value })}
                          >
                            <option value="own">My store only</option>
                            <option value="all">All stores</option>
                          </select>
                        ) : <span className="ulp-text">{u.feedbackStores === "all" ? "All stores" : "My store"}</span>
                      ) : <span className="ulp-dash">—</span>}
                    </td>

                    <td style={{ textAlign: "center" }}>
                      <button
                        className={`btn btn-sm ulp-btn ${u.active === false ? "btn-success" : "btn-warning"}`}
                        onClick={() => toggleActive(u)}
                      >
                        {u.active === false ? "Reactivate" : "Deactivate"}
                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>
        </div>
      </div>
    </div>

  );
};

export default UserListPopup;