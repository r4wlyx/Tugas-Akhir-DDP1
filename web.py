import json
import webbrowser
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from os import environ
from pathlib import Path
from secrets import token_urlsafe
from threading import Lock
from urllib.parse import urlsplit

from httpx import HTTPError

from postgrest.exceptions import APIError
from supabase_auth.errors import AuthError, AuthRetryableError

from auth import Auth
from database import DatabaseJadwal, FILE_JADWAL_LAMA
from schedule import BUKA, DURASI, HARI, LANGKAH, TUTUP, validasi_kegiatan


HALAMAN = Path(__file__).with_name("temukampus.html")
ASET = {
    "/logo.png": ("Calendar--Streamline-Radix.png", "image/png"),
    "/temukampus.js": ("temukampus.js", "text/javascript; charset=utf-8"),
}
COOKIE_SESI = "temukampus_sesi"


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
    def kirim(self, status, data, content_type="application/json; charset=utf-8"):
        isi = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(isi)))
        self.send_header("Cache-Control", "no-store")
        if self.cookie is not None:
            self.send_header("Set-Cookie", self.cookie.output(header="").strip())
        self.end_headers()
        self.wfile.write(isi)

    def atur_cookie(self, token, max_age=None):
        self.cookie = SimpleCookie()
        self.cookie[COOKIE_SESI] = token
        self.cookie[COOKIE_SESI]["path"] = "/"
        self.cookie[COOKIE_SESI]["httponly"] = True
        self.cookie[COOKIE_SESI]["samesite"] = "Strict"
        self.cookie[COOKIE_SESI]["secure"] = self.server.alamat.startswith("https://")
        if max_age is not None:
            self.cookie[COOKIE_SESI]["max-age"] = max_age

    def do_GET(self):
        self.proses()

    def do_POST(self):
        self.proses()

    def proses(self):
        self.cookie = None
        url = urlsplit(self.path)
        if self.command == "GET" and url.path in ("/", "/temukampus.html"):
            self.kirim(200, HALAMAN.read_bytes(), "text/html; charset=utf-8")
            return
        if self.command == "GET" and url.path in ASET:
            nama, tipe = ASET[url.path]
            self.kirim(200, (HALAMAN.parent / "res" / nama).read_bytes(), tipe)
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

            cookie = SimpleCookie(self.headers.get("Cookie", "")).get(COOKIE_SESI)
            token = cookie.value if cookie else ""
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

            token_baru = token_urlsafe(32)
            sesi.pop(token, None)
            sesi[token_baru] = auth
            self.atur_cookie(token_baru, 30 * 24 * 60 * 60 if data.get("ingat") else None)
            return 200, {}

        if rute == ("POST", "/api/reset-sandi"):
            Auth().kirim_reset(data["email"], self.server.alamat)
            return 200, {}

        if rute == ("POST", "/api/kata-sandi-baru"):
            Auth().kata_sandi_baru(data)
            sesi.pop(token, None)
            self.atur_cookie("", 0)
            return 200, {}

        if rute == ("POST", "/api/keluar"):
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
            ("POST", "/api/teman"), ("POST", "/api/temu")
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
        server.kunci = Lock()
        server.file_lama = file_lama
        print(f"TemuKampus berjalan di {server.alamat}", flush=True)
        if buka_browser:
            webbrowser.open_new_tab(server.alamat)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
