-- Studio D CRM: run ONCE in Supabase > SQL Editor (after supabase-setup.sql).
-- Owner = sanjayok46@gmail.com. Visitors can only DROP a follow request / enquiry into crm_inbox;
-- they can never read any customer data. The owner dashboard moves inbox rows into customers/bookings.

create table if not exists crm_customers (id bigint generated always as identity primary key, data jsonb not null default '{}', created_at timestamptz default now());
create table if not exists crm_bookings  (id bigint generated always as identity primary key, data jsonb not null default '{}', created_at timestamptz default now());
create table if not exists crm_receipts  (id bigint generated always as identity primary key, data jsonb not null default '{}', created_at timestamptz default now());
create table if not exists crm_messages  (id bigint generated always as identity primary key, data jsonb not null default '{}', created_at timestamptz default now());
create table if not exists crm_inbox     (id bigint generated always as identity primary key, data jsonb not null default '{}', created_at timestamptz default now());

alter table crm_customers enable row level security;
alter table crm_bookings  enable row level security;
alter table crm_receipts  enable row level security;
alter table crm_messages  enable row level security;
alter table crm_inbox     enable row level security;

-- owner: full access to everything
create policy "owner all customers" on crm_customers for all to authenticated using ((auth.jwt()->>'email')='sanjayok46@gmail.com') with check ((auth.jwt()->>'email')='sanjayok46@gmail.com');
create policy "owner all bookings"  on crm_bookings  for all to authenticated using ((auth.jwt()->>'email')='sanjayok46@gmail.com') with check ((auth.jwt()->>'email')='sanjayok46@gmail.com');
create policy "owner all receipts"  on crm_receipts  for all to authenticated using ((auth.jwt()->>'email')='sanjayok46@gmail.com') with check ((auth.jwt()->>'email')='sanjayok46@gmail.com');
create policy "owner all messages"  on crm_messages  for all to authenticated using ((auth.jwt()->>'email')='sanjayok46@gmail.com') with check ((auth.jwt()->>'email')='sanjayok46@gmail.com');
create policy "owner all inbox"     on crm_inbox     for all to authenticated using ((auth.jwt()->>'email')='sanjayok46@gmail.com') with check ((auth.jwt()->>'email')='sanjayok46@gmail.com');

-- public website visitors: insert only, and only well-formed follow / enquiry rows
create policy "public drop inbox" on crm_inbox for insert to anon
  with check (
    data->>'kind' in ('follow','enquiry')
    and length(coalesce(data->>'name',''))  between 1 and 80
    and length(coalesce(data->>'phone','')) between 10 and 15
    and pg_column_size(data) < 2000
  );
