import { useState } from "react";

const LOW_CONFIDENCE_THRESHOLD = 0.6;

export default function ExtractionReview({ extraction, onConfirm }) {
  const [doctorName, setDoctorName] = useState(extraction.doctor_name || "");
  const [medicines, setMedicines] = useState(
    (extraction.medicines || []).map((m) => ({ ...m, included: true })),
  );

  function updateField(index, field, value) {
    setMedicines((prev) => prev.map((m, i) => (i === index ? { ...m, [field]: value } : m)));
  }

  function toggleIncluded(index) {
    setMedicines((prev) => prev.map((m, i) => (i === index ? { ...m, included: !m.included } : m)));
  }

  function confidenceClass(score) {
    if (score == null) return "confidence-unknown";
    return score < LOW_CONFIDENCE_THRESHOLD ? "confidence-low" : "confidence-ok";
  }

  const anyLowConfidence = medicines.some(
    (m) => m.included && [m.confidence_name, m.confidence_dosage, m.confidence_frequency].some((c) => c < LOW_CONFIDENCE_THRESHOLD),
  );

  return (
    <div className="extraction-review">
      <p className="review-intro">
        Check every field below — the AI read these from handwriting, so it can be wrong.
        Anything highlighted was low-confidence and needs your eyes.
      </p>

      <label className="doctor-field">
        Doctor name
        <input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} />
      </label>

      {medicines.map((m, i) => (
        <div key={i} className={`medicine-review-row ${m.included ? "" : "excluded"}`}>
          <label className="include-toggle">
            <input type="checkbox" checked={m.included} onChange={() => toggleIncluded(i)} />
            Include
          </label>

          <label className={confidenceClass(m.confidence_name)}>
            Medicine name
            <input value={m.name || ""} onChange={(e) => updateField(i, "name", e.target.value)} />
          </label>

          <label className={confidenceClass(m.confidence_dosage)}>
            Dosage
            <input value={m.dosage || ""} onChange={(e) => updateField(i, "dosage", e.target.value)} />
          </label>

          <label className={confidenceClass(m.confidence_frequency)}>
            Frequency (as written)
            <input value={m.frequency_raw || ""} onChange={(e) => updateField(i, "frequency_raw", e.target.value)} />
          </label>
        </div>
      ))}

      {anyLowConfidence && (
        <p className="warning-text">
          One or more fields were low-confidence reads. Please double-check them against the
          original prescription, or confirm with your pharmacist, before relying on this.
        </p>
      )}

      <button
        className="primary-btn"
        onClick={() => onConfirm(medicines.filter((m) => m.included), doctorName)}
      >
        Confirm and save
      </button>
    </div>
  );
}
