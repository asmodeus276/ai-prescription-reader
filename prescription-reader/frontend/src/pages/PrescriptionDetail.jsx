import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import MedicineCard from "../components/MedicineCard.jsx";
import InteractionAlert from "../components/InteractionAlert.jsx";

const SUPABASE_FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

export default function PrescriptionDetail() {
  const { id } = useParams();
  const [prescription, setPrescription] = useState(null);
  const [medicines, setMedicines] = useState([]);
  const [interactions, setInteractions] = useState(null);
  const [checkingInteractions, setCheckingInteractions] = useState(false);

  useEffect(() => {
    supabase.from("prescriptions").select("*").eq("id", id).single()
      .then(({ data }) => setPrescription(data));
    supabase.from("medicines").select("*").eq("prescription_id", id)
      .then(({ data }) => setMedicines(data ?? []));
  }, [id]);

  async function handleCheckInteractions() {
    setCheckingInteractions(true);
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/check-interactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ medicineNames: medicines.map((m) => m.name) }),
    });
    const json = await res.json();
    setInteractions(json.interactions ?? []);
    setCheckingInteractions(false);
  }

  if (!prescription) return <p className="loading">Loading…</p>;

  return (
    <section className="prescription-detail">
      <h2>{prescription.doctor_name || "Prescription"}</h2>
      <p className="date">{new Date(prescription.created_at).toLocaleString()}</p>

      <div className="medicine-grid">
        {medicines.map((m) => <MedicineCard key={m.id} medicine={m} />)}
      </div>

      {medicines.length >= 2 && (
        <button className="primary-btn" onClick={handleCheckInteractions} disabled={checkingInteractions}>
          {checkingInteractions ? "Checking…" : "Check drug interactions"}
        </button>
      )}

      <InteractionAlert interactions={interactions} />
    </section>
  );
}
