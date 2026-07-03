export default function MedicineCard({ medicine }) {
  return (
    <div className="medicine-card">
      <h3>{medicine.name}</h3>
      <dl>
        <dt>Dosage</dt>
        <dd>{medicine.dosage || "—"}</dd>
        <dt>Frequency</dt>
        <dd>{medicine.frequency_raw || "—"}</dd>
      </dl>
    </div>
  );
}
