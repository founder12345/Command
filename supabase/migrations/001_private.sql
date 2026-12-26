begin;
create schema command;
revoke all on schema command from public, anon;
grant usage on schema command to authenticated;
create table command.owner (singleton boolean primary key default true check(singleton), id uuid unique not null references auth.users(id));
alter table command.owner enable row level security;
revoke all on command.owner from public, anon, authenticated;
grant select on command.owner to authenticated;
create policy self on command.owner for select to authenticated using (id=(select auth.uid()));
create table command.preferences (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 timezone text not null default 'Europe/Paris', theme text default 'dark', week_a date default '2027-01-04', unique(owner_id)
);
alter table command.preferences enable row level security;
revoke all on command.preferences from public, anon, authenticated;
grant select,insert,update,delete on command.preferences to authenticated;
create policy isolated on command.preferences to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.calendars (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 name text not null, color text, source text not null default 'local'
);
alter table command.calendars enable row level security;
revoke all on command.calendars from public, anon, authenticated;
grant select,insert,update,delete on command.calendars to authenticated;
create policy isolated on command.calendars to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.projects (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 name text not null
);
alter table command.projects enable row level security;
revoke all on command.projects from public, anon, authenticated;
grant select,insert,update,delete on command.projects to authenticated;
create policy isolated on command.projects to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.subjects (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 name text not null
);
alter table command.subjects enable row level security;
revoke all on command.subjects from public, anon, authenticated;
grant select,insert,update,delete on command.subjects to authenticated;
create policy isolated on command.subjects to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.objectives (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 title text not null, period text, target numeric check(target>0), progress numeric default 0, project_id uuid, foreign key(owner_id,project_id) references command.projects(owner_id,id)
);
alter table command.objectives enable row level security;
revoke all on command.objectives from public, anon, authenticated;
grant select,insert,update,delete on command.objectives to authenticated;
create policy isolated on command.objectives to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.recurrence_rules (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 rule text not null, ends_on date
);
alter table command.recurrence_rules enable row level security;
revoke all on command.recurrence_rules from public, anon, authenticated;
grant select,insert,update,delete on command.recurrence_rules to authenticated;
create policy isolated on command.recurrence_rules to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.events (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 calendar_id uuid not null, title text not null, start_at timestamptz not null, end_at timestamptz not null, timezone text not null, all_day boolean default false, recurrence_id uuid, project_id uuid, external_id text, etag text, check(end_at>start_at), foreign key(owner_id,calendar_id) references command.calendars(owner_id,id), foreign key(owner_id,recurrence_id) references command.recurrence_rules(owner_id,id), foreign key(owner_id,project_id) references command.projects(owner_id,id)
);
alter table command.events enable row level security;
revoke all on command.events from public, anon, authenticated;
grant select,insert,update,delete on command.events to authenticated;
create policy isolated on command.events to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.event_exceptions (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 event_id uuid not null, original_at timestamptz not null, patch jsonb, cancelled boolean default false, unique(owner_id,event_id,original_at), foreign key(owner_id,event_id) references command.events(owner_id,id)
);
alter table command.event_exceptions enable row level security;
revoke all on command.event_exceptions from public, anon, authenticated;
grant select,insert,update,delete on command.event_exceptions to authenticated;
create policy isolated on command.event_exceptions to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.tasks (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 title text not null, project_id uuid, objective_id uuid, subject_id uuid, parent_id uuid, due_at timestamptz, completed_at timestamptz, recurrence_id uuid, foreign key(owner_id,project_id) references command.projects(owner_id,id), foreign key(owner_id,objective_id) references command.objectives(owner_id,id), foreign key(owner_id,subject_id) references command.subjects(owner_id,id), foreign key(owner_id,parent_id) references command.tasks(owner_id,id), foreign key(owner_id,recurrence_id) references command.recurrence_rules(owner_id,id)
);
alter table command.tasks enable row level security;
revoke all on command.tasks from public, anon, authenticated;
grant select,insert,update,delete on command.tasks to authenticated;
create policy isolated on command.tasks to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.timetable_rules (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 subject_id uuid not null, event_id uuid not null, rotation text, teacher text, room text, foreign key(owner_id,subject_id) references command.subjects(owner_id,id), foreign key(owner_id,event_id) references command.events(owner_id,id)
);
alter table command.timetable_rules enable row level security;
revoke all on command.timetable_rules from public, anon, authenticated;
grant select,insert,update,delete on command.timetable_rules to authenticated;
create policy isolated on command.timetable_rules to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.assessments (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 subject_id uuid not null, title text, due_at timestamptz, foreign key(owner_id,subject_id) references command.subjects(owner_id,id)
);
alter table command.assessments enable row level security;
revoke all on command.assessments from public, anon, authenticated;
grant select,insert,update,delete on command.assessments to authenticated;
create policy isolated on command.assessments to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.grades (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 assessment_id uuid not null, mark numeric check(mark between 0 and 20), coefficient numeric check(coefficient>0), foreign key(owner_id,assessment_id) references command.assessments(owner_id,id)
);
alter table command.grades enable row level security;
revoke all on command.grades from public, anon, authenticated;
grant select,insert,update,delete on command.grades to authenticated;
create policy isolated on command.grades to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create table command.integrations (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 provider text not null, secret_ref uuid, revoked_at timestamptz
);
alter table command.integrations enable row level security;
revoke all on command.integrations from public, anon, authenticated;
-- Server access only.
create table command.sync_state (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 integration_id uuid not null, cursor_encrypted bytea, last_sync timestamptz, foreign key(owner_id,integration_id) references command.integrations(owner_id,id)
);
alter table command.sync_state enable row level security;
revoke all on command.sync_state from public, anon, authenticated;
-- Server access only.
create table command.notification_subscriptions (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 encrypted_subscription bytea not null, revoked_at timestamptz
);
alter table command.notification_subscriptions enable row level security;
revoke all on command.notification_subscriptions from public, anon, authenticated;
-- Server access only.
create table command.notification_schedules (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 subscription_id uuid not null, due_at timestamptz not null, sent_at timestamptz, attempts int default 0, dedupe text not null, unique(owner_id,dedupe), foreign key(owner_id,subscription_id) references command.notification_subscriptions(owner_id,id)
);
alter table command.notification_schedules enable row level security;
revoke all on command.notification_schedules from public, anon, authenticated;
-- Server access only.
create table command.audit_logs (
 id uuid default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references command.owner(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,id),
 action text not null, resource uuid, request_id uuid, unique(owner_id,request_id)
);
alter table command.audit_logs enable row level security;
revoke all on command.audit_logs from public, anon, authenticated;
-- Server access only.
create index event_time on command.events(owner_id,start_at,end_at);
create index task_due on command.tasks(owner_id,due_at) where completed_at is null;
create index pending_push on command.notification_schedules(due_at) where sent_at is null;
commit;
