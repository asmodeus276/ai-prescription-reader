# AI Prescription Reader & Health Assistant

Turns a photo of a handwritten prescription into structured, confidence-scored
medicine data — with a human-in-the-loop confirmation step before anything is
saved or a reminder is set. Not a diagnostic tool: always verify with a
pharmacist.

## Stack
- **Frontend:** React + Vite, deployed on Netlify
- **Backend:** Supabase (Postgres + Auth + Storage + Edge Functions)
- **AI:** Google Gemini (multimodal vision) via a Supabase Edge Function (key stays server-side)
- **Drug interactions:** RxNav (NLM, free, no key required)

## Repo layout
```
prescription-reader/
├── frontend/                        React app (Vite)
│   ├── src/
│   │   ├── lib/supabaseClient.js    Supabase client init
│   │   ├── pages/                   Login, Dashboard, Upload, Detail
│   │   ├── components/              ImageUpload, ExtractionReview, MedicineCard, InteractionAlert
│   │   └── styles/index.css
│   └── .env.example
└── supabase/
    ├── schema.sql                   Full DB schema + RLS policies
    ├── functions/
    │   ├── extract-prescription/    Calls Gemini, returns structured JSON
    │   └── check-interactions/      Calls RxNav for drug-interaction checks
    └── README.md                    How to deploy functions + run schema
```

## Setup order (do this next)

1. **Supabase project** (you already have the URL + anon key)
   - Open the SQL editor in the Supabase dashboard, paste and run `supabase/schema.sql`
   - Create a storage bucket named `prescriptions` (private)
   - Deploy the two edge functions — see `supabase/README.md`
   - Add your Gemini API key as a Supabase secret: `GEMINI_API_KEY` (edge functions read it server-side, so it's never exposed to the browser)

2. **Frontend**
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
   npm run dev
   ```

3. **Deploy**
   - Push to GitHub, connect the repo to Netlify, set the same two env vars in Netlify's dashboard, set build command `npm run build` and publish dir `dist` (base dir `frontend`).

## What's stubbed vs. what you still need to build

Already wired end-to-end (but simplified — treat as a working skeleton, not final UI):
- Auth (Supabase email/password)
- Image upload → Storage → Edge Function → Gemini → structured JSON back to client
- Confidence-scored review UI with editable fields before saving
- Save confirmed medicines to DB
- Basic interaction check call to RxNav

Still to build (good next turns):
- Dosage-shorthand parser → actual reminder times (e.g. "1-0-1" → 8am/8pm) + a notifications mechanism
- Prescription history dashboard charts/filters
- Multi-language output (Gemini prompt already accepts a `target_language` param — just needs a UI selector)
- Real design pass on the UI (current styling is intentionally minimal)
