-- =====================================================================
-- CORNER Pilates — Supabase veritabanı şeması
-- Supabase Dashboard > SQL Editor içine bu dosyanın TAMAMINI yapıştırıp
-- "Run" deyin. Tekrar çalıştırmak güvenlidir (idempotent yazıldı).
-- =====================================================================

-- gen_random_uuid() Postgres 13+ içinde yerleşik, ek eklenti gerekmez

-- ---------------------------------------------------------------------
-- 1) PROFİLLER (her kullanıcı: admin veya üye)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  full_name    text not null,
  phone        text unique,
  role         text not null default 'member' check (role in ('admin','member')),
  active       boolean not null default true,
  monthly_fee  numeric(10,2),            -- aylık ücret (ödeme durumunu hesaplamak için)
  notes        text,                      -- sadece admin görür
  start_date   date,                      -- başlama tarihi
  height_cm    numeric(5,1),              -- boy
  created_at   timestamptz not null default now()
);
alter table public.profiles add column if not exists start_date date;
alter table public.profiles add column if not exists height_cm numeric(5,1);

-- Giriş yapan kişi admin mi?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Yeni kullanıcı oluşunca otomatik profil aç
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, monthly_fee)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)),
    nullif(new.raw_user_meta_data->>'phone',''),
    nullif(new.raw_user_meta_data->>'monthly_fee','')::numeric
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2) DERS SAATLERİ (max 4 kişi)
-- ---------------------------------------------------------------------
create table if not exists public.class_slots (
  id            uuid primary key default gen_random_uuid(),
  starts_at     timestamptz not null,
  duration_min  int  not null default 50 check (duration_min between 15 and 180),
  capacity      int  not null default 4  check (capacity between 1 and 4),
  is_open       boolean not null default true,     -- admin açar/kapatır
  title         text not null default 'Reformer',
  created_at    timestamptz not null default now()
);
create index if not exists class_slots_starts_idx on public.class_slots (starts_at);

-- ---------------------------------------------------------------------
-- 3) REZERVASYON + YOKLAMA
-- attendance: pending (henüz alınmadı) | present (geldi)
--             absent (gelmedi → devamsızlık sayılır) | excused (mazeretli)
-- ---------------------------------------------------------------------
create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  slot_id       uuid not null references public.class_slots(id) on delete cascade,
  member_id     uuid not null references public.profiles(id) on delete cascade,
  status        text not null default 'booked' check (status in ('booked','cancelled')),
  attendance    text not null default 'pending' check (attendance in ('pending','present','absent','excused')),
  is_makeup     boolean not null default false,   -- telafi dersi mi?
  cancelled_at  timestamptz,
  created_at    timestamptz not null default now(),
  unique (slot_id, member_id)
);
alter table public.bookings add column if not exists is_makeup boolean not null default false;
create index if not exists bookings_member_idx on public.bookings (member_id);

-- ---------------------------------------------------------------------
-- 4) ÖDEMELER (SADECE ADMIN GÖRÜR)
-- ---------------------------------------------------------------------
create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.profiles(id) on delete cascade,
  amount      numeric(10,2) not null check (amount >= 0),
  paid_at     date not null default current_date,
  period      text not null check (period ~ '^\d{4}-\d{2}$'),   -- hangi ay için: 2026-12
  method      text,                                              -- nakit / kart / havale
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists payments_member_idx on public.payments (member_id, period);

-- ---------------------------------------------------------------------
-- 5) VÜCUT ÖLÇÜLERİ
-- ---------------------------------------------------------------------
create table if not exists public.measurements (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null references public.profiles(id) on delete cascade,
  measured_at   date not null default current_date,
  weight_kg     numeric(5,1),
  height_cm     numeric(5,1),
  chest_cm      numeric(5,1),
  waist_cm      numeric(5,1),
  hip_cm        numeric(5,1),
  arm_cm        numeric(5,1),
  thigh_cm      numeric(5,1),
  body_fat_pct  numeric(4,1),
  note          text,
  created_at    timestamptz not null default now()
);
alter table public.measurements add column if not exists basen_cm   numeric(5,1);
alter table public.measurements add column if not exists arm_r_cm   numeric(5,1);
alter table public.measurements add column if not exists arm_l_cm   numeric(5,1);
alter table public.measurements add column if not exists thigh_r_cm numeric(5,1);
alter table public.measurements add column if not exists thigh_l_cm numeric(5,1);
create index if not exists measurements_member_idx on public.measurements (member_id, measured_at);

-- ---------------------------------------------------------------------
-- 6) BİLDİRİMLER ("şu saat boş" + duyurular)
-- target_member_id null ise herkese gider
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  body              text not null,
  slot_id           uuid references public.class_slots(id) on delete cascade,
  target_member_id  uuid references public.profiles(id) on delete cascade,
  created_at        timestamptz not null default now()
);
create index if not exists notifications_created_idx on public.notifications (created_at desc);

-- ---------------------------------------------------------------------
-- 7) 3D GELİŞİM RAPORU PAYLAŞIM LİNKLERİ (WhatsApp ile üyeye gönderilir)
-- ---------------------------------------------------------------------
create table if not exists public.progress_shares (
  token       text primary key,
  member_id   uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- =====================================================================
-- GÜVENLİK (Row Level Security)
-- =====================================================================
alter table public.profiles      enable row level security;
alter table public.class_slots   enable row level security;
alter table public.bookings      enable row level security;
alter table public.payments      enable row level security;
alter table public.measurements  enable row level security;
alter table public.notifications enable row level security;
alter table public.progress_shares enable row level security;

drop policy if exists shares_admin on public.progress_shares;
create policy shares_admin on public.progress_shares for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- profiles: kişi kendini görür, admin herkesi yönetir
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin on public.profiles;
create policy profiles_admin on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- class_slots: herkes okur, sadece admin değiştirir
drop policy if exists slots_select on public.class_slots;
create policy slots_select on public.class_slots for select to authenticated using (true);
drop policy if exists slots_admin on public.class_slots;
create policy slots_admin on public.class_slots for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- bookings: üye kendi kayıtlarını görür; ekleme/iptal fonksiyonlar üzerinden
drop policy if exists bookings_select on public.bookings;
create policy bookings_select on public.bookings for select to authenticated
  using (member_id = auth.uid() or public.is_admin());
drop policy if exists bookings_admin on public.bookings;
create policy bookings_admin on public.bookings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- payments: SADECE ADMIN (üye kendi ödemesini bile göremez)
drop policy if exists payments_admin on public.payments;
create policy payments_admin on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- measurements: üye kendi ölçülerini görür, admin yazar
drop policy if exists measurements_select on public.measurements;
create policy measurements_select on public.measurements for select to authenticated
  using (member_id = auth.uid() or public.is_admin());
drop policy if exists measurements_admin on public.measurements;
create policy measurements_admin on public.measurements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- notifications: herkese gidenler + kişiye özel olanlar
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
  using (target_member_id is null or target_member_id = auth.uid() or public.is_admin());
drop policy if exists notifications_admin on public.notifications;
create policy notifications_admin on public.notifications for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- FONKSİYONLAR (kapasite kontrolü veritabanında → aynı anda 2 kişi
-- son yeri alamaz)
-- =====================================================================

-- Ders listesi + doluluk (üye kimin kayıtlı olduğunu görmez, sadece sayıyı görür)
create or replace function public.get_slots(p_from timestamptz, p_to timestamptz)
returns table (id uuid, starts_at timestamptz, duration_min int, capacity int,
               is_open boolean, title text, booked_count int, my_booking_id uuid)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.duration_min, s.capacity, s.is_open, s.title,
         (select count(*) from bookings b where b.slot_id = s.id and b.status = 'booked')::int,
         (select b.id from bookings b where b.slot_id = s.id and b.member_id = auth.uid() and b.status = 'booked' limit 1)
  from class_slots s
  where auth.uid() is not null
    and s.starts_at >= p_from and s.starts_at < p_to
    and (s.is_open or public.is_admin()
         or exists (select 1 from bookings b where b.slot_id = s.id and b.member_id = auth.uid() and b.status = 'booked'))
  order by s.starts_at;
$$;

-- Rezervasyon: üye kendine, admin istediği üyeye (admin kapalı derse de ekleyebilir)
-- p_makeup = telafi dersi (sadece admin işaretleyebilir)
drop function if exists public.book_slot(uuid, uuid);
create or replace function public.book_slot(p_slot uuid, p_member uuid default null, p_makeup boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare
  s        class_slots;
  n        int;
  v_admin  boolean := public.is_admin();
  v_member uuid := coalesce(p_member, auth.uid());
begin
  if auth.uid() is null then raise exception 'Giriş yapmalısınız'; end if;
  if p_member is not null and not v_admin then raise exception 'Yetkiniz yok'; end if;

  select * into s from class_slots where id = p_slot for update;
  if not found then raise exception 'Ders bulunamadı'; end if;
  if not v_admin then
    if not s.is_open then raise exception 'Bu ders rezervasyona kapalı'; end if;
    if s.starts_at < now() then raise exception 'Geçmiş bir derse kayıt olunamaz'; end if;
    if not exists (select 1 from profiles where id = v_member and active) then
      raise exception 'Üyeliğiniz aktif değil, lütfen stüdyo ile iletişime geçin';
    end if;
  end if;

  select count(*) into n from bookings where slot_id = p_slot and status = 'booked';
  if n >= s.capacity then raise exception 'Bu ders dolu (% kişi)', s.capacity; end if;

  insert into bookings (slot_id, member_id, is_makeup) values (p_slot, v_member, v_admin and p_makeup)
  on conflict (slot_id, member_id) do update
    set status = 'booked', attendance = 'pending', cancelled_at = null, is_makeup = excluded.is_makeup
    where bookings.status = 'cancelled';
  if not found then raise exception 'Bu derse zaten kayıtlı'; end if;
  return 'ok';
end $$;

-- İptal: üye derse 12 saatten fazla varsa iptal edebilir.
-- Admin "gelemeyecek" işaretler → istenirse devamsızlık sayılır.
-- Gelecekteki derste yer açılınca tüm üyelere "boş yer" bildirimi gider.
create or replace function public.cancel_booking(p_booking uuid,
                                                 p_count_absence boolean default false,
                                                 p_notify boolean default true)
returns text language plpgsql security definer set search_path = public as $$
declare
  b       bookings;
  s       class_slots;
  v_admin boolean := public.is_admin();
  v_left  int;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception 'Rezervasyon bulunamadı'; end if;
  if b.status <> 'booked' then raise exception 'Bu rezervasyon zaten iptal edilmiş'; end if;
  select * into s from class_slots where id = b.slot_id;

  if not v_admin then
    if b.member_id <> auth.uid() then raise exception 'Yetkiniz yok'; end if;
    if s.starts_at < now() + interval '12 hours' then
      raise exception 'Derse 12 saatten az kaldı. İptal için lütfen stüdyoyu arayın.';
    end if;
  end if;

  update bookings
     set status = 'cancelled', cancelled_at = now(),
         attendance = case when v_admin and p_count_absence then 'absent' else 'excused' end
   where id = p_booking;

  if p_notify and s.starts_at > now() and s.is_open then
    select s.capacity - count(*)::int into v_left
      from bookings where slot_id = s.id and status = 'booked';
    insert into notifications (title, body, slot_id)
    values ('Boş yer açıldı!',
            to_char(s.starts_at at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI')
              || ' ' || s.title || ' dersinde ' || v_left || ' kişilik yer boşaldı. Hemen rezervasyon yapabilirsin.',
            s.id);
  end if;
  return 'ok';
end $$;

grant execute on function public.get_slots(timestamptz, timestamptz) to authenticated;
grant execute on function public.book_slot(uuid, uuid, boolean) to authenticated;
grant execute on function public.cancel_booking(uuid, boolean, boolean) to authenticated;

-- Canlı bildirim (Realtime) için tabloyu yayına ekle
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- =====================================================================
-- İLK ADMIN: Supabase > Authentication > Users > "Add user" ile kendi
-- e-postanız + güçlü şifrenizle kullanıcı açın, sonra şunu çalıştırın:
--
--   update public.profiles set role = 'admin', full_name = 'Adınız'
--   where id = (select id from auth.users where email = 'sizin@mailiniz.com');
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
