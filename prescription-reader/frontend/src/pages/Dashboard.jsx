import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

export default function Dashboard() {
  const [prescriptions, setPrescriptions] = useState(null);

  useEffect(() => {
    supabase
      .from("prescriptions")
      .select("id, doctor_name, status, created_at")
      .order("created_at", { ascending: false })
      .then(({ data }) => setPrescriptions(data ?? []));
  }, []);

  return (
    <section className="dashboard">
      <div className="section-header">
        <h2>Your prescriptions</h2>
        <Link to="/upload" className="primary-btn">+ Scan new prescription</Link>
      </div>

      {prescriptions === null && <p>Loading…</p>}
      {prescriptions?.length === 0 && (
        <p className="empty-state">
          No prescriptions yet. Scan your first one to build your medicine history.
        </p>
      )}

      <ul className="prescription-list">
        {prescriptions?.map((p) => (
          <li key={p.id}>
            <Link to={`/prescriptions/${p.id}`}>
              <span className="doctor-name">{p.doctor_name || "Unknown doctor"}</span>
              <span className={`status-pill status-${p.status}`}>{p.status.replace("_", " ")}</span>
              <span className="date">{new Date(p.created_at).toLocaleDateString()}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
