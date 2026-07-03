// Supabase Edge Function: extract-prescription
//
// Input  (POST JSON): { "imagePath": "userId/filename.jpg", "targetLanguage": "en" }
// Output (JSON):      { "medicines": [ { name, dosage, frequency_raw, confidence_name,
//                                        confidence_dosage, confidence_frequency } ],
//                       "doctor_name": string | null, "raw": <full gemini text> }
//
// Deploy with:  supabase functions deploy extract-prescription
// Secrets needed (set once): GEMINI_API_KEY
//   supabase secrets set GEMINI_API_KEY=your_key_here

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const GEMINI_MODEL = "gemini-2.0-flash"; // swap for a newer vision model if available on your key

const EXTRACTION_PROMPT = (targetLanguage: string) => `
You are reading a handwritten medical prescription photo. Extract every medicine you can
identify. For EACH medicine, return:
- "name": the medicine name as best you can read it
- "dosage": strength/amount as written (e.g. "500mg"), or null if not legible
- "frequency_raw": the shorthand exactly as written (e.g. "1-0-1", "OD", "BID"), or null
- "confidence_name": your confidence in the name, 0.0 to 1.0
- "confidence_dosage": your confidence in the dosage, 0.0 to 1.0
- "confidence_frequency": your confidence in the frequency, 0.0 to 1.0

Also extract "doctor_name" if legible, else null.

Be honest about confidence — if handwriting is ambiguous, give a LOW score rather than
guessing confidently. Do not invent medicines that are not visibly written.

Respond in ${targetLanguage === "en" ? "English" : targetLanguage} for any free text, but
keep medicine names in their standard form.

Respond with ONLY valid JSON, no markdown fences, no commentary, matching this shape:
{
  "doctor_name": string | null,
  "medicines": [
    {
      "name": string,
      "dosage": string | null,
      "frequency_raw": string | null,
      "confidence_name": number,
      "confidence_dosage": number,
      "confidence_frequency": number
    }
  ]
}
`;

Deno.serve(async (req) => {
  try {
    const { imagePath, targetLanguage = "en" } = await req.json();
    if (!imagePath) {
      return new Response(JSON.stringify({ error: "imagePath is required" }), { status: 400 });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Download the image from the private 'prescriptions' bucket
    const { data: fileData, error: downloadError } = await supabase
      .storage.from("prescriptions").download(imagePath);
    if (downloadError || !fileData) {
      return new Response(JSON.stringify({ error: `Could not fetch image: ${downloadError?.message}` }), { status: 404 });
    }

    const arrayBuffer = await fileData.arrayBuffer();
    const base64Image = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
    const mimeType = fileData.type || "image/jpeg";

    // Call Gemini
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: EXTRACTION_PROMPT(targetLanguage) },
              { inline_data: { mime_type: mimeType, data: base64Image } },
            ],
          }],
          generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
        }),
      },
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return new Response(JSON.stringify({ error: `Gemini API error: ${errText}` }), { status: 502 });
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return new Response(JSON.stringify({ error: "Gemini returned non-JSON output", raw: rawText }), { status: 502 });
    }

    return new Response(JSON.stringify(parsed), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
