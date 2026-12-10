import json
import webbrowser
from datetime import datetime, timedelta, timezone
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from os import environ
from pathlib import Path
from secrets import token_urlsafe
from threading import Lock
from time import monotonic
from urllib.parse import parse_qs, urlsplit
from uuid import UUID

from httpx import HTTPError
from postgrest.exceptions import APIError
from supabase_auth.errors import AuthError, AuthRetryableError

from auth import Auth
from database import DatabaseJadwal, FILE_JADWAL_LAMA
from schedule import BUKA, DURASI, HARI, LANGKAH, TUTUP, validasi_kegiatan


HALAMAN = Path(__file__).with_name("temukampus.html")
ASET = {
    "/logo.svg": ("logo.svg", "image/svg+xml"),
    "/temukampus.js": ("temukampus.js", "text/javascript; charset=utf-8"),
}
COOKIE_SESI = "temukampus_sesi"
COOKIE_GOOGLE = "temukampus_google"
CALLBACK_GOOGLE = "/api/google/callback"
WAKTU_GOOGLE = 10 * 60
WIB = timezone(timedelta(hours=7))


def pembanding(pemilik, teman):
    return [pemilik] + [item["teman"] for item in teman if item["dipilih"]]


def dashboard(database, user):
    teman = database.daftar_teman(user.id)
    pilihan = pembanding(user.id, teman)
    jadwal = database.ambil_jadwal(pilihan)
    cocok, alternatif, pesan = [], [], ""
    try:
        cocok, alternatif = jadwal.cari_irisan(pilihan)
    except ValueError as error:
        pesan = str(error)

    return {
        "id": user.id,
        "email": user.email,
        "hari": HARI,
        "slot": [(mulai, mulai + DURASI)
                 for mulai in range(BUKA, TUTUP - DURASI + 1, LANGKAH)],
        "anggota": [
            {"id": orang.id, "nama": orang.nama, "kegiatan": orang.kegiatan,
             "sudah_isi": orang.sudah_isi}
            for orang in jadwal.anggota
        ],
        "teman": teman,
        "jadwal_temu": database.daftar_temu(user.id),
        "cocok": cocok,
        "alternatif": alternatif,
        "pesan": pesan,
    }


def ubah_kegiatan(database, pemilik, data):
    aksi = data["aksi"]
    if aksi == "tambah":
        kegiatan = validasi_kegiatan(data["kegiatan"])
        database.tambah_kegiatan(pemilik, kegiatan)
    elif aksi == "hapus":
        database.hapus_kegiatan(pemilik, data["id_kegiatan"])
    elif aksi == "simpan":
        database.simpan_jadwal_kosong(pemilik)
    else:
        raise ValueError("Aksi jadwal tidak dikenal.")


def ubah_teman(database, pemilik, data):
    aksi, teman = data["aksi"], data["teman"]
    if aksi == "tambah":
        database.tambah_teman(pemilik, teman)
    elif aksi == "hapus":
        database.hapus_teman(pemilik, teman)
    elif aksi == "pilih" and isinstance(data.get("dipilih"), bool):
        database.pilih_teman(pemilik, teman, data["dipilih"])
    else:
        raise ValueError("Aksi pilihan teman tidak valid.")


def ubah_tugas(database, pemilik, data):
    try:
        id_tugas = str(UUID(data["id"]))
    except (AttributeError, ValueError) as error:
        raise ValueError("ID tugas tidak valid.") from error

    aksi = data["aksi"]
    if aksi == "tambah":
        judul = data["judul"].strip()
        mata_kuliah = data["mata_kuliah"].strip()
        if not 1 <= len(judul) <= 120 or "\x00" in judul:
            raise ValueError("Isi nama tugas, maksimal 120 karakter.")
        if not 1 <= len(mata_kuliah) <= 80 or "\x00" in mata_kuliah:
            raise ValueError("Isi mata kuliah, maksimal 80 karakter.")
        try:
            deadline = datetime.fromisoformat(data["deadline"])
            if deadline.isoformat(timespec="minutes") != data["deadline"] or deadline.tzinfo is not None:
                raise ValueError
        except (TypeError, ValueError) as error:
            raise ValueError("Pilih tanggal dan jam deadline dalam WIB.") from error
        database.tambah_tugas(pemilik, {
            "id": id_tugas, "judul": judul, "mata_kuliah": mata_kuliah,
            "deadline": deadline.replace(tzinfo=WIB).isoformat(),
        })
    elif aksi == "status" and isinstance(data.get("selesai"), bool):
        database.ubah_status_tugas(pemilik, id_tugas, data["selesai"])
    elif aksi == "hapus":
        database.hapus_tugas(pemilik, id_tugas)
    else:
        raise ValueError("Aksi tugas tidak valid.")


def kunci_jadwal(database, pemilik, data):
    id_anggota = sorted(pembanding(pemilik, database.daftar_teman(pemilik)))
    jadwal = database.ambil_jadwal(id_anggota)
    cocok, _ = jadwal.cari_irisan(id_anggota)
    for slot in cocok:
        if (slot["hari"], slot["mulai"]) == (data["hari"], data["mulai"]):
            database.simpan_temu(pemilik, {
                "hari": slot["hari"],
                "mulai": slot["mulai"],
                "selesai": slot["selesai"],
                "id_anggota": id_anggota,
            })
            return
    raise ValueError("Slot ini sudah tidak kosong untuk semua anggota.")


class TemuKampus(BaseHTTPRequestHandler):
    def log_request(self, code="-", size="-"):
        if self.path.partition("?")[0] == CALLBACK_GOOGLE:
            self.log_message('"%s %s %s" %s %s',
                             self.command, CALLBACK_GOOGLE, self.request_version, code, size)
        else:
            super().log_request(code, size)

    def kirim(self, status, data, content_type="application/json; charset=utf-8", lokasi=None):
        isi = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(isi)))
        self.send_header("Cache-Control", "no-store")
        if lokasi:
            self.send_header("Location", lokasi)
            self.send_header("Referrer-Policy", "no-referrer")
        for cookie in self.cookie.values():
            self.send_header("Set-Cookie", cookie.OutputString())
        self.end_headers()
        self.wfile.write(isi)

    def atur_cookie(self, token, max_age=None, *, nama=COOKIE_SESI, path="/", same_site="Strict"):
        self.cookie[nama] = token
        cookie = self.cookie[nama]
        cookie["path"] = path
        cookie["httponly"] = True
        cookie["samesite"] = same_site
        cookie["secure"] = self.server.alamat.startswith("https://")
        if max_age is not None:
            cookie["max-age"] = max_age

    def baca_cookie(self, nama):
        cookie = SimpleCookie(self.headers.get("Cookie", "")).get(nama)
        return cookie.value if cookie else ""

    def simpan_sesi(self, auth, token_lama, ingat):
        token = token_urlsafe(32)
        self.server.sesi.pop(token_lama, None)
        self.server.sesi[token] = auth
        self.atur_cookie(token, 30 * 24 * 60 * 60 if ingat else None)

    def ambil_google(self):
        token = self.baca_cookie(COOKIE_GOOGLE)
        if token:
            self.atur_cookie("", 0, nama=COOKIE_GOOGLE, path="/api/", same_site="Lax")
        return self.server.google.pop(token, None)

    def mulai_google(self, token_lama, ingat):
        auth = Auth(flow_type="pkce")
        callback = self.server.alamat.rstrip("/") + CALLBACK_GOOGLE
        lokasi = auth.mulai_google(callback)
        sekarang = monotonic()
        self.server.google = {
            token: alur for token, alur in self.server.google.items()
            if alur[0] > sekarang
        }
        self.server.google.pop(self.baca_cookie(COOKIE_GOOGLE), None)
        token = token_urlsafe(32)
        self.server.google[token] = (sekarang + WAKTU_GOOGLE, auth, token_lama, ingat)
        self.atur_cookie(token, WAKTU_GOOGLE, nama=COOKIE_GOOGLE, path="/api/", same_site="Lax")
        return 200, {"url": lokasi}

    def callback_google(self, query):
        alur = self.ambil_google()
        if not alur or alur[0] <= monotonic():
            return "/?google=kedaluwarsa#"
        if query.get("error") == ["access_denied"] and not query.get("error_code"):
            return "/?google=batal#"
        kode = query.get("code", [])
        if len(kode) != 1 or query.get("error") or query.get("error_code"):
            return "/?google=gagal#"

        _, auth, token_lama, ingat = alur
        try:
            auth.selesaikan_google(kode[0])
        except (AuthError, HTTPError, ValueError):
            return "/?google=gagal#"
        self.simpan_sesi(auth, token_lama, ingat)
        return "/#"

    def do_GET(self):
        self.proses()

    def do_POST(self):
        self.proses()

    def proses(self):
        self.cookie = SimpleCookie()
        url = urlsplit(self.path)
        if self.command == "GET" and url.path in ("/", "/temukampus.html"):
            self.kirim(200, HALAMAN.read_bytes(), "text/html; charset=utf-8")
            return
        if self.command == "GET" and url.path in ASET:
            nama, tipe = ASET[url.path]
            self.kirim(200, (HALAMAN.parent / "res" / nama).read_bytes(), tipe)
            return
        if self.command == "GET" and url.path == CALLBACK_GOOGLE:
            with self.server.kunci:
                lokasi = self.callback_google(parse_qs(url.query))
            self.kirim(303, b"", lokasi=lokasi)
            return

        try:
            data = {}
            if self.command == "POST":
                if self.headers.get_content_type() != "application/json":
                    raise ValueError("Format data harus JSON.")
                ukuran = int(self.headers.get("Content-Length", 0))
                if not 0 < ukuran <= 32768:
                    raise ValueError("Ukuran data tidak valid.")
                data = json.loads(self.rfile.read(ukuran))

            token = self.baca_cookie(COOKIE_SESI)
            with self.server.kunci:
                hasil = self.api(url.path, data, token)
        except (AuthRetryableError, HTTPError):
            hasil = 503, {"pesan": "Supabase belum bisa dihubungi. Coba lagi."}
        except AuthError as error:
            pesan = str(error)
            if getattr(error, "code", None) == "over_email_send_rate_limit":
                pesan = "Tunggu sebentar sebelum meminta tautan lagi."
            hasil = 400, {"pesan": pesan}
        except APIError as error:
            hasil = self.pesan_database(url.path, error)
        except (RuntimeError, OSError) as error:
            self.log_error("%s", error)
            hasil = 500, {"pesan": "Konfigurasi atau penyimpanan TemuKampus bermasalah."}
        except ValueError as error:
            hasil = 400, {"pesan": str(error)}
        except (KeyError, TypeError, AttributeError):
            hasil = 400, {"pesan": "Data yang dikirim tidak lengkap atau tidak valid."}
        self.kirim(*hasil)

    def pesan_database(self, path, error):
        if error.code in ("PGRST205", "42P01"):
            if path == "/api/tugas":
                return 503, {"pesan": "Reminder Tugas belum siap. Jalankan migrasi reminder tugas dari README."}
            return 503, {"pesan": "Tabel Supabase belum siap. Jalankan migrasi database dari README."}
        if error.code == "23505":
            pesan = "Jadwal temu ini sudah terkunci." if path == "/api/temu" else "Kegiatan ini sudah ada di jadwalmu."
            return 409, {"pesan": pesan}
        if error.code == "42501":
            return 403, {"pesan": "Akun ini tidak punya izin untuk perubahan tersebut."}
        if error.code in ("22P02", "23503", "23514"):
            return 400, {"pesan": "Data yang dipilih tidak valid atau sudah tidak tersedia."}
        self.log_error("Supabase database: %s", error.code)
        return 503, {"pesan": "Data Supabase belum bisa diakses. Coba lagi."}

    def api(self, path, data, token):
        rute = (self.command, path)
        sesi = self.server.sesi
        if rute == ("POST", "/api/google"):
            return self.mulai_google(token, data.get("ingat") is True)
        if rute in (("POST", "/api/daftar"), ("POST", "/api/masuk"), ("POST", "/api/konfirmasi")):
            auth = Auth()
            if path == "/api/daftar":
                user = auth.daftar(data["nama"], data["email"], data["password"], self.server.alamat)
                if user is None:
                    return 200, {"perlu_konfirmasi": True}
            elif path == "/api/masuk":
                auth.masuk(data["email"], data["password"])
            else:
                auth.sesi_email(data["access_token"], data["refresh_token"])

            self.ambil_google()
            self.simpan_sesi(auth, token, data.get("ingat"))
            return 200, {}

        if rute == ("POST", "/api/reset-sandi"):
            Auth().kirim_reset(data["email"], self.server.alamat)
            return 200, {}

        if rute == ("POST", "/api/kata-sandi-baru"):
            Auth().kata_sandi_baru(data)
            self.ambil_google()
            sesi.pop(token, None)
            self.atur_cookie("", 0)
            return 200, {}

        if rute == ("POST", "/api/keluar"):
            self.ambil_google()
            auth = sesi.pop(token, None)
            self.atur_cookie("", 0)
            if auth:
                try:
                    auth.keluar()
                except AuthError:
                    self.log_error("Sesi lokal dihapus. Supabase gagal mencabut sesi.")
            return 200, {}

        if rute not in (
            ("GET", "/api/dashboard"), ("POST", "/api/kegiatan"),
            ("POST", "/api/teman"), ("POST", "/api/temu"),
            ("GET", "/api/tugas"), ("POST", "/api/tugas"),
        ):
            return 404, {"pesan": "Halaman tidak ditemukan."}

        auth = sesi.get(token)
        try:
            user = auth.pengguna() if auth else None
        except AuthRetryableError:
            raise
        except AuthError:
            user = None
        if not user:
            sesi.pop(token, None)
            if token:
                self.atur_cookie("", 0)
            return 401, {"pesan": "Silakan masuk dulu untuk melihat jadwal."}

        database = DatabaseJadwal(auth.client, self.server.file_lama)
        if path == "/api/tugas":
            if self.command == "GET":
                return 200, {"tugas": database.daftar_tugas(user.id)}
            ubah_tugas(database, user.id, data)
            return 200, {}
        database.pastikan_profil(user)
        if path == "/api/dashboard":
            return 200, dashboard(database, user)
        if path == "/api/kegiatan":
            ubah_kegiatan(database, user.id, data)
        elif path == "/api/teman":
            ubah_teman(database, user.id, data)
        else:
            kunci_jadwal(database, user.id, data)
        return 200, {}


def jalankan(port=8000, file_lama=FILE_JADWAL_LAMA, buka_browser=False):
    host = environ.get("TEMUKAMPUS_HOST", "127.0.0.1")
    port = int(environ.get("PORT", port))
    with ThreadingHTTPServer((host, port), TemuKampus) as server:
        alamat_lokal = f"http://127.0.0.1:{server.server_port}/"
        server.alamat = environ.get("TEMUKAMPUS_URL", alamat_lokal)
        server.sesi = {}
        server.google = {}
        server.kunci = Lock()
        server.file_lama = file_lama
        print(f"TemuKampus berjalan di {server.alamat}", flush=True)
        if buka_browser:
            webbrowser.open_new_tab(server.alamat)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
