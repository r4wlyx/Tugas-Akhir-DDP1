# TemuKampus

TemuKampus membantu mahasiswa mencari waktu pertemuan dengan membandingkan jadwal kuliah dan kegiatan mereka. Untuk dua anggota atau lebih, aplikasi memeriksa slot 60 menit setiap 30 menit pada Senin–Jumat pukul 08.00–17.00. Hasilnya memuat waktu kosong bersama dan alternatif yang menyebutkan satu atau dua anggota yang berhalangan.

Backend Python menangani akun melalui Supabase Auth, menyimpan kegiatan dan daftar teman, mengunci waktu temu, serta mencatat tugas kuliah dengan tenggat dalam WIB dan status selesai.

**Status antarmuka.** Pada revisi sumber [`05998d2`](https://github.com/r4wlyx/Tugas-Akhir-DDP1/tree/05998d2ed21eb858daedb9aef45137b49f884b42), halaman `temukampus.html` memuat `/temukampus.js`. Server mencarinya di `res/temukampus.js`, tetapi berkas tersebut belum tersedia. Server dapat menyajikan halaman dan logo. Interaksi seperti masuk, menyimpan kegiatan, dan memilih teman melalui halaman itu memerlukan skrip yang hilang. Pengujian logika jadwal di bawah dapat dijalankan secara mandiri.

## Instalasi

Ekstrak paket proyek, lalu buka terminal di folder yang memuat `main.py` dan `requirements.txt`. Siapkan Python 3.12 dengan `pip`. Untuk memakai berkas ini bersama klona Git, salin isi folder paket ke akar klona terlebih dahulu.

**Windows PowerShell**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

**Linux atau macOS**

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
```

Jika sudah memiliki `.env`, gunakan berkas tersebut. Isi dua nilai berikut dengan URL proyek dan *publishable key* dari proyek Supabase milik tim.

```dotenv
SUPABASE_URL=https://<id-proyek>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable-key-proyek>
```

### Menyiapkan Supabase

1. Buka SQL Editor pada proyek Supabase tujuan. Jalankan [migrasi jadwal](supabase/migrations/202612090001_jadwal_bersama.sql) untuk membuat tabel profil, kegiatan, teman, dan pertemuan beserta kebijakan aksesnya.
2. Jalankan [migrasi tugas](supabase/migrations/202612100001_reminder_tugas.sql) untuk membuat tabel tugas pribadi.
3. Jika ingin mencoba data contoh, jalankan [seed](supabase/seed.sql) setelah migrasi. Tujuh profil demo memiliki jadwal kosong bersama pada Senin pukul 13.00–14.00. Login profil demo dinonaktifkan, jadi gunakan akun sendiri untuk mengakses aplikasi.
4. Aktifkan penyedia Email di Supabase Auth. Untuk pengembangan lokal, daftarkan `http://127.0.0.1:8000/` sebagai URL pengalihan konfirmasi dan pemulihan akun. Untuk Google, aktifkan penyedia Google, masukkan kredensial OAuth, daftarkan URL callback Supabase pada klien Google, lalu izinkan `http://127.0.0.1:8000/api/google/callback` pada daftar pengalihan Supabase.

## Cara menjalankan

| Keperluan | Windows PowerShell | Linux atau macOS |
| --- | --- | --- |
| Web dan API lokal | `.\.venv\Scripts\python.exe main.py` | `.venv/bin/python main.py` |
| Pratinjau tata letak desktop Flet | `.\.venv\Scripts\python.exe main.py --flet` | `.venv/bin/python main.py --flet` |
| Uji logika jadwal | `.\.venv\Scripts\python.exe -m unittest discover -s tests -v` | `.venv/bin/python -m unittest discover -s tests -v` |

Perintah web membuka browser di [alamat lokal](http://127.0.0.1:8000/). Tekan `Ctrl+C` di terminal untuk menghentikan server. Untuk mengganti port, atur variabel lingkungan `PORT` di terminal sebelum menjalankan aplikasi. Jika memakai alamat lain untuk login, sesuaikan `TEMUKAMPUS_URL` dan URL pengalihan di Supabase. `TEMUKAMPUS_HOST` mengatur alamat tempat server mendengarkan.

Kelima uji di `tests/test_schedule.py` memakai pustaka standar Python. Uji ini dapat dijalankan sebelum instalasi dependensi atau konfigurasi Supabase dengan `python -m unittest discover -s tests -v` dari akar proyek.

## Dependensi

| Komponen | Fungsi |
| --- | --- |
| `supabase`, `supabase-auth`, `postgrest` | Klien Supabase, sesi pengguna, dan penanganan galat API basis data. |
| `python-dotenv`, `httpx` | Membaca konfigurasi lokal dan memeriksa pengalihan OAuth. |
| `flet[desktop]` | Membuka pratinjau desktop melalui opsi `--flet`. |
| Supabase Auth dan PostgreSQL | Menyimpan akun dan data aplikasi. Fitur akun dan penyimpanan memerlukan koneksi ke proyek Supabase. |
| Tailwind CSS dan Google Fonts | Halaman web memuat gaya dan fon melalui internet. |
| `jose`, `fast-xml-parser`, `cookie` | Dependensi handler SSO CAS Node.js di `api/`. Manifes aslinya bernama `package,json`. npm memerlukan nama `package.json` jika handler ini dikembangkan terpisah. |

Jalur Python menggunakan [requirements.txt](requirements.txt). Server `web.py` menyediakan rute API sendiri. Handler CAS di `api/` membutuhkan lingkungan serverless yang menyediakan `req` dan `res`, serta konfigurasi `APP_URL`, `SESSION_SECRET`, dan `CAS_SERVER` opsional. Handler callback mengarahkan browser ke `/dashboard.html`, yang belum tersedia. Prototipe `index.html` menggunakan `main.js` dan juga merujuk ke `login.js` yang belum tersedia di akar proyek.

## Struktur folder

```text
TemuKampus/
├── main.py                  Titik masuk web dan pratinjau Flet
├── web.py                   Server HTTP, rute API, dan sesi
├── auth.py                  Login, registrasi, dan pemulihan akun
├── database.py              Akses Supabase dan impor jadwal lokal lama
├── schedule.py              Validasi kegiatan dan perhitungan slot
├── temukampus.html          Halaman yang disajikan server Python
├── index.html               Halaman prototipe
├── main.js                  Logika antarmuka prototipe
├── api/                     Handler SSO CAS untuk Node.js
│   ├── login.js
│   ├── callback.js
│   ├── me.js
│   └── logout.js
├── res/
│   └── logo.svg
├── supabase/
│   ├── migrations/
│   │   ├── 202612090001_jadwal_bersama.sql
│   │   └── 202612100001_reminder_tugas.sql
│   └── seed.sql
├── tests/
│   └── test_schedule.py
├── package,json             Manifes Node.js sesuai nama dalam sumber
├── requirements.txt
├── .env.example
├── .gitignore
├── RIWAYAT_COMMIT.md
└── README.md
```

## Membaca kode

Mulai dari `main.py` untuk melihat pemilihan mode. Untuk menelusuri pencarian waktu temu, ikuti `dashboard()` di `web.py`, `DatabaseJadwal.ambil_jadwal()` di `database.py`, lalu `Schedule.cari_irisan()` di `schedule.py`. Fungsi terakhir memeriksa setiap calon slot dan mengelompokkan hasil menurut jumlah anggota yang berhalangan.

Waktu disimpan sebagai menit sejak tengah malam. Misalnya, Senin pukul 09.00 bernilai `540`. Kegiatan yang berakhir tepat pukul 09.00 mengizinkan pertemuan dimulai pukul 09.00. Konstanta `HARI`, `BUKA`, `TUTUP`, `LANGKAH`, dan `DURASI` mendefinisikan aturan pencarian. Skema SQL juga membatasi hari, jam, dan durasi pertemuan, sehingga perubahan aturan perlu diperiksa di kedua tempat.

## Anggota dan kontribusi

Kelompok 5 DDP 1 E
Daffi Razan Dewangga - 2606748156
Carissa Talitha Putrijiska - 2606806351
Akmal Faiq Muhammad Ranyan - 2606805494
Laverda Wahyu Nathania - 2606887986

[Riwayat commit seluruh anggota](RIWAYAT_COMMIT.md) mencakup 39 commit unik dari empat cabang GitHub per 10 Desember 2026. Laporan memuat rekap per akun, nama penulis asli, waktu dalam WIB, pesan commit, dan tautan untuk melihat perubahan.
