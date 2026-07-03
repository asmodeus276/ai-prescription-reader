// Supabase Edge Function: check-interactions
//
// Input  (POST JSON): { "medicineNames": ["Metformin", "Aspirin"] }
// Output (JSON):      { "interactions": [ { medicine_a, medicine_b, severity, description } ] }
//
// Uses RxNav (NLM) — free, no API key required.
// Deploy with: supabase functions deploy check-interactions

const RXNAV_BASE = "https://rxnav.nlm.nih.gov/REST";

async function getRxCui(drugName: string): Promise<string | null> {
  const res = await fetch(`${RXNAV_BASE}/rxcui.json?name=${encodeURIComponent(drugName)}`);
  const json = await res.json();
  return json?.idGroup?.rxnormId?.[0] ?? null;
}

Deno.serve(async (req) => {
  try {
    const { medicineNames } = await req.json();
    if (!Array.isArray(medicineNames) || medicineNames.length < 2) {
      return new Response(
        JSON.stringify({ interactions: [], note: "Need at least 2 medicines to check interactions" }),
        { headers: { "Content-Type": "application/json" } },
      );
    }

    // Resolve each medicine name to an RxCUI, skipping ones RxNav can't find
    const resolved: { name: string; rxcui: string }[] = [];
    for (const name of medicineNames) {
      const rxcui = await getRxCui(name);
      if (rxcui) resolved.push({ name, rxcui });
    }

    if (resolved.length < 2) {
      return new Response(
        JSON.stringify({ interactions: [], note: "Could not resolve enough medicine names against RxNav" }),
        { headers: { "Content-Type": "application/json" } },
      );
    }

    const rxcuiList = resolved.map((r) => r.rxcui).join("+");
    const res = await fetch(`${RXNAV_BASE}/interaction/list.json?rxcuis=${rxcuiList}`);
    const json = await res.json();

    const interactions: { medicine_a: string; medicine_b: string; severity: string; description: string }[] = [];
    const groups = json?.fullInteractionTypeGroup ?? [];
    for (const group of groups) {
      for (const type of group.fullInteractionType ?? []) {
        for (const pair of type.interactionPair ?? []) {
          const names = type.minConcept?.map((c: { name: string }) => c.name) ?? [];
          interactions.push({
            medicine_a: names[0] ?? "unknown",
            medicine_b: names[1] ?? "unknown",
            severity: pair.severity ?? "unknown",
            description: pair.description ?? "",
          });
        }
      }
    }

    return new Response(JSON.stringify({ interactions }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
