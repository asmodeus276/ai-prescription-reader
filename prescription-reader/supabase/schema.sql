-- AI Prescription Reader — schema
-- Run this whole file once in the Supabase SQL editor.

-- 1. Profiles (extends auth.users) ------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  preferred_language text default 'en',   -- e.g. 'en', 'hi', 'ta', 'bn'
  created_at timestamptz default now()
);

-- 2. Prescriptions ------------------------------------------------------------------
create table if not exists public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  image_path text not null,               -- path inside the 'prescriptions' storage bucket
  doctor_name text,
  raw_extraction jsonb,                   -- full Gemini response, kept for audit/debugging
  status text not null default 'pending_review'
    check (status in ('pending_review', 'confirmed', 'discarded')),
  created_at timestamptz default now()
);

-- 3. Medicines (one row per extracted medicine, per prescription) -------------------
create table if not exists public.medicines (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions(id) on delete cascade,
  name text not null,
  dosage text,                            -- e.g. "500mg"
  frequency_raw text,                     -- e.g. "1-0-1" as written
  frequency_parsed jsonb,                 -- e.g. {"morning": true, "afternoon": false, "night": true, "with_food": true}
  confidence_name numeric check (confidence_name between 0 and 1),
  confidence_dosage numeric check (confidence_dosage between 0 and 1),
  confidence_frequency numeric check (confidence_frequency between 0 and 1),
  confirmed_by_user boolean not null default false,
  created_at timestamptz default now()
);

-- 4. Interaction logs -----------------------------------------------------------------
create table if not exists public.interaction_logs (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions(id) on delete cascade,
  medicine_a text not null,
  medicine_b text not null,
  severity text check (severity in ('minor', 'moderate', 'major', 'unknown')),
  description text,
  source text default 'rxnav',
  created_at timestamptz default now()
);

-- 5. Reminders --------------------------------------------------------------------------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references public.medicines(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  time_of_day time not null,
  active boolean not null default true,
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------------------------
-- Row Level Security: every table is scoped to the owning user
-- ---------------------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.prescriptions enable row level security;
alter table public.medicines enable row level security;
alter table public.interaction_logs enable row level security;
alter table public.reminders enable row level security;

create policy "profiles: owner read/write" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "prescriptions: owner read/write" on public.prescriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "medicines: owner read/write via prescription" on public.medicines
  for all using (
    exists (select 1 from public.prescriptions p
            where p.id = medicines.prescription_id and p.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.prescriptions p
            where p.id = medicines.prescription_id and p.user_id = auth.uid())
  );

create policy "interaction_logs: owner read via prescription" on public.interaction_logs
  for select using (
    exists (select 1 from public.prescriptions p
            where p.id = interaction_logs.prescription_id and p.user_id = auth.uid())
  );

create policy "reminders: owner read/write" on public.reminders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------------------
-- Auto-create a profile row whenever a new auth user signs up
-- ---------------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
