begin;

create table if not exists public.tk_profil (
    id uuid primary key references auth.users (id) on delete cascade,
    nama text not null check (char_length(btrim(nama)) between 1 and 120),
    sudah_isi boolean not null default false,
    impor_lokal boolean not null default false
);

create table if not exists public.tk_kegiatan (
    id bigint generated always as identity primary key,
    pemilik uuid not null references public.tk_profil (id) on delete cascade,
    hari text not null check (hari in ('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat')),
    mulai integer not null,
    selesai integer not null,
    nama text not null check (char_length(btrim(nama)) between 1 and 80),
    check (480 <= mulai and mulai < selesai and selesai <= 1020),
    unique (pemilik, hari, mulai, selesai, nama)
);

create table if not exists public.tk_teman (
    pemilik uuid references public.tk_profil (id) on delete cascade,
    teman uuid references public.tk_profil (id) on delete cascade,
    dipilih boolean not null default true,
    primary key (pemilik, teman),
    check (pemilik <> teman)
);

create table if not exists public.tk_pertemuan (
    id bigint generated always as identity primary key,
    pemilik uuid not null references public.tk_profil (id) on delete cascade,
    hari text not null check (hari in ('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat')),
    mulai integer not null,
    selesai integer not null,
    id_anggota uuid[] not null,
    check (480 <= mulai and selesai <= 1020 and selesai = mulai + 60 and mulai % 30 = 0),
    check (cardinality(id_anggota) >= 2 and pemilik = any(id_anggota)),
    unique (pemilik, hari, mulai, id_anggota)
);

alter table public.tk_profil enable row level security;
alter table public.tk_kegiatan enable row level security;
alter table public.tk_teman enable row level security;
alter table public.tk_pertemuan enable row level security;

revoke all on public.tk_profil, public.tk_kegiatan, public.tk_teman, public.tk_pertemuan
    from public, anon, authenticated;
grant select, insert, update on public.tk_profil to authenticated;
grant select, insert, delete on public.tk_kegiatan to authenticated;
grant select, insert, update, delete on public.tk_teman to authenticated;
grant select, insert on public.tk_pertemuan to authenticated;
grant usage on sequence public.tk_kegiatan_id_seq, public.tk_pertemuan_id_seq to authenticated;

drop policy if exists profil_terlihat on public.tk_profil;
create policy profil_terlihat on public.tk_profil
    for select to authenticated using (true);

drop policy if exists profil_buat_sendiri on public.tk_profil;
create policy profil_buat_sendiri on public.tk_profil
    for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists profil_ubah_sendiri on public.tk_profil;
create policy profil_ubah_sendiri on public.tk_profil
    for update to authenticated using ((select auth.uid()) = id)
    with check ((select auth.uid()) = id);

drop policy if exists kegiatan_terlihat on public.tk_kegiatan;
create policy kegiatan_terlihat on public.tk_kegiatan
    for select to authenticated using (true);

drop policy if exists kegiatan_buat_sendiri on public.tk_kegiatan;
create policy kegiatan_buat_sendiri on public.tk_kegiatan
    for insert to authenticated with check ((select auth.uid()) = pemilik);

drop policy if exists kegiatan_hapus_sendiri on public.tk_kegiatan;
create policy kegiatan_hapus_sendiri on public.tk_kegiatan
    for delete to authenticated using ((select auth.uid()) = pemilik);

drop policy if exists teman_milik_sendiri on public.tk_teman;
create policy teman_milik_sendiri on public.tk_teman
    for all to authenticated using ((select auth.uid()) = pemilik)
    with check ((select auth.uid()) = pemilik);

drop policy if exists pertemuan_milik_sendiri on public.tk_pertemuan;
create policy pertemuan_milik_sendiri on public.tk_pertemuan
    for select to authenticated using ((select auth.uid()) = pemilik);

drop policy if exists pertemuan_buat_sendiri on public.tk_pertemuan;
create policy pertemuan_buat_sendiri on public.tk_pertemuan
    for insert to authenticated with check ((select auth.uid()) = pemilik);

-- Begitu kegiatan pertama masuk, jadwal sudah diisi meskipun kegiatan itu dihapus nanti.
create or replace function public.tk_tandai_sudah_isi()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
    update public.tk_profil set sudah_isi = true
    where id = new.pemilik and sudah_isi = false;
    return new;
end;
$$;

drop trigger if exists tk_kegiatan_masuk on public.tk_kegiatan;
create trigger tk_kegiatan_masuk
    after insert on public.tk_kegiatan
    for each row execute function public.tk_tandai_sudah_isi();

commit;
