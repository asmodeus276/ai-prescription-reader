export default function InteractionAlert({ interactions }) {
  if (!interactions || interactions.length === 0) return null;

  return (
    <div className="interaction-alert">
      <h3>Possible interactions found</h3>
      <p className="interaction-caveat">
        Sourced from RxNav, an automated database — always confirm with your pharmacist.
      </p>
      <ul>
        {interactions.map((it, i) => (
          <li key={i} className={`severity-${it.severity}`}>
            <strong>{it.medicine_a} + {it.medicine_b}</strong> — {it.severity}
            <p>{it.description}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
