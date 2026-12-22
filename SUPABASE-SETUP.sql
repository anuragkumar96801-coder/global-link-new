-- Run this in Supabase SQL Editor after the companies and requirements tables exist.
-- This resets only policies with these names and creates the required owner rules.

alter table public.companies enable row level security;
alter table public.requirements enable row level security;

drop policy if exists "Anyone can view companies" on public.companies;
drop policy if exists "Users can register their own company" on public.companies;
drop policy if exists "Users can update their own company" on public.companies;

create policy "Anyone can view companies"
on public.companies for select
to anon, authenticated
using (true);

create policy "Users can register their own company"
on public.companies for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own company"
on public.companies for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Anyone can view requirements" on public.requirements;
drop policy if exists "Logged in users can post requirements" on public.requirements;
drop policy if exists "Users can update their own requirements" on public.requirements;
drop policy if exists "Users can delete their own requirements" on public.requirements;

create policy "Anyone can view requirements"
on public.requirements for select
to anon, authenticated
using (true);

create policy "Logged in users can post requirements"
on public.requirements for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own requirements"
on public.requirements for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own requirements"
on public.requirements for delete
to authenticated
using (auth.uid() = user_id);
