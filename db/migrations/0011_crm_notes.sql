-- =====================================================================
-- PHOENIX — 0011 CRM follow-up notes on leads (append-only)
-- =====================================================================
create table public.lead_notes (
  id          uuid primary key default gen_random_uuid(),
  lead_id     uuid not null references public.leads(id) on delete cascade,
  author_id   uuid not null references public.users(id),
  note        text not null check (length(trim(note)) > 0),
  next_follow_up_at timestamptz,
  created_at  timestamptz not null default now()
);
create index lead_notes_lead_idx on public.lead_notes(lead_id, created_at desc);
create trigger lead_notes_immutable before update or delete on public.lead_notes
  for each row execute function app.block_mutation();
alter table public.lead_notes enable row level security;
grant select, insert on public.lead_notes to phoenix_app;
create policy lead_notes_select on public.lead_notes for select to phoenix_app using (
  exists (select 1 from public.leads l where l.id = lead_id and (app.is_staff() or l.assigned_to = app.current_user_id()))
);
create policy lead_notes_insert on public.lead_notes for insert to phoenix_app with check (
  author_id = app.current_user_id()
  and exists (select 1 from public.leads l where l.id = lead_id and (app.is_staff() or l.assigned_to = app.current_user_id()))
);
