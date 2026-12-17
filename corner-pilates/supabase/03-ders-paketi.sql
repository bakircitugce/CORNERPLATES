-- =====================================================================
-- CORNER Pilates — DERS PAKETİ (üye 8 ders alır, geldikçe düşer)
-- Supabase > SQL Editor'de bir kez çalıştırın. Tekrar çalıştırmak güvenli.
-- =====================================================================

create table if not exists public.lesson_packages (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.profiles(id) on delete cascade,
  lessons     int  not null check (lessons between 1 and 200),
  starts_on   date not null default current_date,
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists lesson_packages_member_idx on public.lesson_packages (member_id);

alter table public.lesson_packages enable row level security;
drop policy if exists packages_select on public.lesson_packages;
create policy packages_select on public.lesson_packages for select to authenticated
  using (member_id = auth.uid() or public.is_admin());
drop policy if exists packages_admin on public.lesson_packages;
create policy packages_admin on public.lesson_packages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Üyenin ders hakkı: toplam alınan, kullanılan (geldi), rezerve (gelecek dersler), kalan
create or replace function public.lesson_balance(p_member uuid)
returns table (total int, used int, booked int, remaining int)
language sql stable security definer set search_path = public as $$
  with p as (
    select coalesce(sum(lessons), 0)::int as total, min(starts_on) as since
    from lesson_packages where member_id = p_member
  ), u as (
    select count(*)::int as used from bookings b join class_slots s on s.id = b.slot_id, p
    where b.member_id = p_member and b.attendance = 'present'
      and p.since is not null and s.starts_at >= (p.since::timestamp at time zone 'Europe/Istanbul')
  ), k as (
    select count(*)::int as booked from bookings b join class_slots s on s.id = b.slot_id
    where b.member_id = p_member and b.status = 'booked' and b.attendance = 'pending' and s.starts_at >= now()
  )
  select p.total, u.used, k.booked, p.total - u.used
  from p, u, k
  where p_member = auth.uid() or public.is_admin();
$$;
grant execute on function public.lesson_balance(uuid) to authenticated;

-- Rezervasyon: üye kendisi alırken ders hakkı bittiyse durdur (admin yine de atayabilir)
create or replace function public.book_slot(p_slot uuid, p_member uuid default null, p_makeup boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare
  s class_slots;
  n int;
  v_admin boolean := public.is_admin();
  v_member uuid := coalesce(p_member, auth.uid());
  bal record;
begin
  if auth.uid() is null then raise exception 'Giris yapmalisiniz'; end if;
  if p_member is not null and not v_admin then raise exception 'Yetkiniz yok'; end if;
  select * into s from class_slots where id = p_slot for update;
  if not found then raise exception 'Ders bulunamadi'; end if;
  if not v_admin then
    if not s.is_open then raise exception 'Bu ders rezervasyona kapali'; end if;
    if s.starts_at < now() then raise exception 'Gecmis bir derse kayit olunamaz'; end if;
    if not exists (select 1 from profiles where id = v_member and active) then
      raise exception 'Uyeliginiz aktif degil, studyo ile iletisime gecin';
    end if;
    if exists (select 1 from lesson_packages where member_id = v_member) then
      select * into bal from public.lesson_balance(v_member);
      if bal.remaining - bal.booked <= 0 then
        raise exception 'Ders hakkin doldu. Yeni paket icin studyo ile iletisime gec.';
      end if;
    end if;
  end if;
  select count(*) into n from bookings where slot_id = p_slot and status = 'booked';
  if n >= s.capacity then raise exception 'Bu ders dolu (% kisi)', s.capacity; end if;
  insert into bookings (slot_id, member_id, is_makeup) values (p_slot, v_member, v_admin and p_makeup)
  on conflict (slot_id, member_id) do update
    set status = 'booked', attendance = 'pending', cancelled_at = null, is_makeup = excluded.is_makeup
    where bookings.status = 'cancelled';
  if not found then raise exception 'Bu derse zaten kayitli'; end if;
  return 'ok';
end $$;
grant execute on function public.book_slot(uuid, uuid, boolean) to authenticated;
