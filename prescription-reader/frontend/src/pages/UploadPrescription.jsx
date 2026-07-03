import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import ImageUpload from "../components/ImageUpload.jsx";
import ExtractionReview from "../components/ExtractionReview.jsx";

const SUPABASE_FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

export default function UploadPrescription() {
  const [step, setStep] = useState("upload"); // 'upload' | 'extracting' | 'review' | 'error'
  const [imagePath, setImagePath] = useState(null);
  const [extraction, setExtraction] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const navigate = useNavigate();

  async function handleFileSelected(file) {
    setStep("extracting");
    setErrorMsg(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const path = `${user.id}/${Date.now()}-${file.name}`;

      const { error: uploadError } = await supabase.storage.from("prescriptions").upload(path, file);
      if (uploadError) throw uploadError;
      setImagePath(path);

      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/extract-prescription`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ imagePath: path, targetLanguage: "en" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Extraction failed");

      setExtraction(json);
      setStep("review");
    } catch (err) {
      setErrorMsg(err.message);
      setStep("error");
    }
  }

  async function handleConfirm(confirmedMedicines, doctorName) {
    const { data: { user } } = await supabase.auth.getUser();

    const { data: prescription, error: pErr } = await supabase
      .from("prescriptions")
      .insert({
        user_id: user.id,
        image_path: imagePath,
        doctor_name: doctorName,
        raw_extraction: extraction,
        status: "confirmed",
      })
      .select()
      .single();
    if (pErr) { setErrorMsg(pErr.message); return; }

    const rows = confirmedMedicines.map((m) => ({
      prescription_id: prescription.id,
      name: m.name,
      dosage: m.dosage,
      frequency_raw: m.frequency_raw,
      confidence_name: m.confidence_name,
      confidence_dosage: m.confidence_dosage,
      confidence_frequency: m.confidence_frequency,
      confirmed_by_user: true,
    }));
    const { error: mErr } = await supabase.from("medicines").insert(rows);
    if (mErr) { setErrorMsg(mErr.message); return; }

    navigate(`/prescriptions/${prescription.id}`);
  }

  return (
    <section className="upload-page">
      <h2>Scan a prescription</h2>

      {step === "upload" && <ImageUpload onFileSelected={handleFileSelected} />}
      {step === "extracting" && <p className="loading">Reading the prescription… this can take a few seconds.</p>}
      {step === "error" && (
        <div className="error-box">
          <p>Something went wrong: {errorMsg}</p>
          <button onClick={() => setStep("upload")}>Try again</button>
        </div>
      )}
      {step === "review" && extraction && (
        <ExtractionReview extraction={extraction} onConfirm={handleConfirm} />
      )}
    </section>
  );
}
