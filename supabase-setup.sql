-- Studio D: run once in Supabase > SQL Editor.
-- 1) Replace sanjayok46@gmail.com below with the email you will use as admin.

create table if not exists photos (
  id bigint generated always as identity primary key,
  url text not null, path text, title text default '', category text default '',
  hidden boolean default false, sort int default 0, created_at timestamptz default now());
create table if not exists settings (key text primary key, value jsonb);

alter table photos enable row level security;
alter table settings enable row level security;

create policy "public read photos" on photos for select using (true);
create policy "public read settings" on settings for select using (true);
create policy "owner write photos" on photos for all to authenticated
  using ((auth.jwt()->>'email')='sanjayok46@gmail.com') with check ((auth.jwt()->>'email')='sanjayok46@gmail.com');
create policy "owner write settings" on settings for all to authenticated
  using ((auth.jwt()->>'email')='sanjayok46@gmail.com') with check ((auth.jwt()->>'email')='sanjayok46@gmail.com');

insert into storage.buckets (id, name, public) values ('photos','photos',true) on conflict do nothing;
create policy "public read files" on storage.objects for select using (bucket_id='photos');
create policy "owner upload files" on storage.objects for insert to authenticated
  with check (bucket_id='photos' and (auth.jwt()->>'email')='sanjayok46@gmail.com');
create policy "owner delete files" on storage.objects for delete to authenticated
  using (bucket_id='photos' and (auth.jwt()->>'email')='sanjayok46@gmail.com');
