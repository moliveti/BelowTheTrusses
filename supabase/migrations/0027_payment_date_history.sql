-- Every time a payment's due date changes, remember where it was and where it
-- went, so revenue that slides from one year into the next can be measured.
-- Additive only: a new table and a trigger; no existing row or column changes.

create table milestone_date_changes (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references milestones(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  old_due_date date,
  new_due_date date,
  -- Still unpaid at the moment of the move: the revenue that actually moved.
  amount_outstanding numeric not null default 0,
  changed_at timestamptz not null default now(),
  changed_by uuid references profiles(id) on delete set null,
  -- 'app' = recorded live by the trigger below; 'backup' = reconstructed by
  -- comparing weekly backups, so changed_at is the later backup, not the exact day.
  source text not null default 'app' check (source in ('app', 'backup')),
  note text
);

create index milestone_date_changes_milestone_idx on milestone_date_changes(milestone_id, changed_at);
create index milestone_date_changes_project_idx on milestone_date_changes(project_id);

create or replace function log_milestone_date_change()
returns trigger as $$
begin
  if new.due_date is distinct from old.due_date then
    insert into milestone_date_changes (milestone_id, project_id, old_due_date, new_due_date, amount_outstanding, changed_by)
    values (
      new.id,
      new.project_id,
      old.due_date,
      new.due_date,
      greatest(coalesce(new.amount_due, 0) - coalesce(new.amount_paid, 0), 0),
      auth.uid()
    );
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger milestones_log_date_change
  after update of due_date on milestones
  for each row execute function log_milestone_date_change();

-- Read-only for the app: rows are only ever written by the trigger (or the
-- one-time backup reconstruction), never edited or deleted from the UI.
alter table milestone_date_changes enable row level security;

create policy "milestone_date_changes_select_owner_staff" on milestone_date_changes
  for select to authenticated using (is_owner_or_staff());
