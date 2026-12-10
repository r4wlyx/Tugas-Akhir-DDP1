begin;

create table if not exists public.tk_tugas (
    pemilik uuid not null references auth.users (id) on delete cascade,
    id uuid not null,
    judul text not null check (char_length(btrim(judul)) between 1 and 120),
    mata_kuliah text not null check (char_length(btrim(mata_kuliah)) between 1 and 80),
    deadline timestamptz not null check (isfinite(deadline)),
    selesai boolean not null default false,
    primary key (pemilik, id)
);

create index if not exists tk_tugas_urut on public.tk_tugas (pemilik, deadline, id);

alter table public.tk_tugas enable row level security;
revoke all on public.tk_tugas from public, anon, authenticated;
grant select, insert, delete on public.tk_tugas to authenticated;
grant update (selesai) on public.tk_tugas to authenticated;

drop policy if exists tugas_milik_sendiri on public.tk_tugas;
create policy tugas_milik_sendiri on public.tk_tugas
    for all to authenticated using ((select auth.uid()) = pemilik)
    with check ((select auth.uid()) = pemilik);

commit;
