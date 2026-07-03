# Supabase setup

## 1. Run the schema
Open your Supabase project → SQL editor → paste the full contents of `schema.sql` → Run.

## 2. Create the storage bucket
Dashboard → Storage → New bucket → name it `prescriptions` → set **Private** (not public).
The edge function downloads images using the service-role key, so it doesn't need the
bucket to be public, and private keeps prescription photos from being guessable/URL-accessible.

## 3. Install the Supabase CLI (if you haven't)
```bash
npm install -g supabase
supabase login
supabase link --project-ref <your-project-ref>   # find this in your project URL
```

## 4. Set secrets
```bash
supabase secrets set GEMINI_API_KEY=your_gemini_key_here
```
(`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are automatically available inside edge
functions — you don't need to set those yourself.)

## 5. Deploy the functions
```bash
supabase functions deploy extract-prescription
supabase functions deploy check-interactions
```

## 6. Test a function directly (optional, sanity check)
```bash
curl -X POST 'https://<project-ref>.functions.supabase.co/check-interactions' \
  -H "Authorization: Bearer <anon-key>" \
  -H "Content-Type: application/json" \
  -d '{"medicineNames": ["Warfarin", "Aspirin"]}'
```
You should get back a JSON list of interactions — this one is a well-known real pair,
useful for confirming the pipeline works end to end.
