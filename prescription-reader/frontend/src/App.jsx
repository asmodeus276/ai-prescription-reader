import { useEffect, useState } from "react";
import { Routes, Route, Navigate, Link } from "react-router-dom";
import { supabase } from "./lib/supabaseClient";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import UploadPrescription from "./pages/UploadPrescription.jsx";
import PrescriptionDetail from "./pages/PrescriptionDetail.jsx";

export default function App() {
  const [session, setSession] = useState(undefined); // undefined = loading, null = logged out

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <p className="loading">Loading…</p>;

  if (!session) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand">Prescription Reader</Link>
        <nav>
          <Link to="/upload">Scan prescription</Link>
          <button className="link-btn" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </nav>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/upload" element={<UploadPrescription />} />
          <Route path="/prescriptions/:id" element={<PrescriptionDetail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="disclaimer">
        This tool assists with reading prescriptions. It does not diagnose or prescribe.
        Always confirm medicines and dosages with your pharmacist or doctor.
      </footer>
    </div>
  );
}
