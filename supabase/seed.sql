begin;

-- Akun referensi untuk profil demo. Akses login dinonaktifkan.
insert into auth.users (id, email, banned_until)
values
    ('9c27b840-07f5-42ae-b9b0-21f01474f501', 'rina@temukampus.test', '2100-01-01 00:00:00+00'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f502', 'ari@temukampus.test', '2100-01-01 00:00:00+00'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f503', 'nadia@temukampus.test', '2100-01-01 00:00:00+00'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f504', 'dimas@temukampus.test', '2100-01-01 00:00:00+00'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f505', 'salsa@temukampus.test', '2100-01-01 00:00:00+00'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f506', 'bima@temukampus.test', '2100-01-01 00:00:00+00'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f507', 'fara@temukampus.test', '2100-01-01 00:00:00+00')
on conflict (id) do nothing;

insert into public.tk_profil (id, nama, sudah_isi)
values
    ('9c27b840-07f5-42ae-b9b0-21f01474f501', 'Rina (Demo)', true),
    ('9c27b840-07f5-42ae-b9b0-21f01474f502', 'Ari (Demo)', true),
    ('9c27b840-07f5-42ae-b9b0-21f01474f503', 'Nadia (Demo)', true),
    ('9c27b840-07f5-42ae-b9b0-21f01474f504', 'Dimas (Demo)', true),
    ('9c27b840-07f5-42ae-b9b0-21f01474f505', 'Salsa (Demo)', true),
    ('9c27b840-07f5-42ae-b9b0-21f01474f506', 'Bima (Demo)', true),
    ('9c27b840-07f5-42ae-b9b0-21f01474f507', 'Fara (Demo)', true)
on conflict (id) do nothing;

-- Jam disimpan sebagai menit sejak tengah malam. Semua profil demo kosong Senin 13.00–14.00.
insert into public.tk_kegiatan (pemilik, hari, mulai, selesai, nama)
values
    ('9c27b840-07f5-42ae-b9b0-21f01474f501', 'Senin', 480, 570, 'Dasar Pemrograman'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f501', 'Selasa', 570, 660, 'Kalkulus'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f501', 'Rabu', 780, 900, 'Praktikum DDP'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f501', 'Kamis', 600, 690, 'Bahasa Inggris'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f501', 'Jumat', 840, 930, 'Rapat BEM'),

    ('9c27b840-07f5-42ae-b9b0-21f01474f502', 'Senin', 570, 660, 'Matematika Diskret'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f502', 'Selasa', 480, 600, 'Praktikum DDP'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f502', 'Rabu', 630, 720, 'Kalkulus'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f502', 'Kamis', 840, 930, 'Rapat Himpunan'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f502', 'Jumat', 540, 630, 'Tutorial DDP'),

    ('9c27b840-07f5-42ae-b9b0-21f01474f503', 'Senin', 660, 780, 'Praktikum DDP'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f503', 'Selasa', 780, 870, 'Matematika Diskret'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f503', 'Rabu', 480, 570, 'Bahasa Inggris'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f503', 'Kamis', 690, 750, 'Bimbingan Akademik'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f503', 'Jumat', 900, 990, 'Latihan Paduan Suara'),

    ('9c27b840-07f5-42ae-b9b0-21f01474f504', 'Senin', 840, 930, 'Kalkulus'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f504', 'Selasa', 630, 720, 'Dasar Pemrograman'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f504', 'Rabu', 900, 990, 'Latihan Futsal'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f504', 'Kamis', 480, 600, 'Praktikum DDP'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f504', 'Jumat', 780, 840, 'Rapat Kelompok'),

    ('9c27b840-07f5-42ae-b9b0-21f01474f505', 'Senin', 930, 1020, 'Rapat Kepanitiaan'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f505', 'Selasa', 870, 960, 'Bahasa Inggris'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f505', 'Rabu', 540, 660, 'Praktikum DDP'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f505', 'Kamis', 780, 870, 'Kalkulus'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f505', 'Jumat', 480, 570, 'Matematika Diskret'),

    ('9c27b840-07f5-42ae-b9b0-21f01474f506', 'Senin', 480, 600, 'Praktikum DDP'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f506', 'Selasa', 660, 750, 'Kalkulus'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f506', 'Rabu', 840, 930, 'Rapat Himpunan'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f506', 'Kamis', 540, 630, 'Matematika Diskret'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f506', 'Jumat', 930, 1020, 'Latihan Basket'),

    ('9c27b840-07f5-42ae-b9b0-21f01474f507', 'Senin', 600, 720, 'Praktikum DDP'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f507', 'Selasa', 540, 630, 'Bahasa Inggris'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f507', 'Rabu', 720, 810, 'Dasar Pemrograman'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f507', 'Kamis', 900, 990, 'Kalkulus'),
    ('9c27b840-07f5-42ae-b9b0-21f01474f507', 'Jumat', 600, 690, 'Matematika Diskret')
on conflict (pemilik, hari, mulai, selesai, nama) do nothing;

commit;
