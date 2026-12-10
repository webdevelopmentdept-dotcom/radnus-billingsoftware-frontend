import { useEffect, useState } from "react";
import axios from "axios";

const API = import.meta.env.VITE_API_URL;

// Sidebar badge: take pannalaam-nu ready-aa irukkura telecaller leads count (45 sec-ku oru thadava refresh)
export default function useLeadBadge(enabled = true, intervalMs = 45000) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const run = () => {
      if (!sessionStorage.getItem("token")) return;
      axios.get(`${API}/api/telecaller/badge`)
        .then((r) => alive && setCount(r.data.count || 0))
        .catch(() => {});
    };
    run();
    const t = setInterval(run, intervalMs);
    return () => { alive = false; clearInterval(t); };
  }, [enabled, intervalMs]);

  return count;
}