from os import environ
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import dotenv_values
from httpx import get
from supabase import ClientOptions, create_client
from supabase_auth.errors import AuthError, AuthRetryableError


class Auth:
    def __init__(self, flow_type="implicit"):
        config = {**dotenv_values(Path(__file__).with_name(".env")), **environ}
        url = config.get("SUPABASE_URL")
        key = config.get("SUPABASE_PUBLISHABLE_KEY")

        if not url or not key:
            raise RuntimeError(
                "Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di file .env."
            )

        options = ClientOptions(flow_type=flow_type, auto_refresh_token=False)
        self.client = create_client(url, key, options=options)

    def mulai_google(self, redirect):
        hasil = self.client.auth.sign_in_with_oauth({
            "provider": "google",
            "options": {"redirect_to": redirect, "query_params": {"prompt": "select_account"}},
        })
        response = get(hasil.url, follow_redirects=False)
        if response.status_code == 400:
            raise ValueError("Login Google belum tersedia. Cek pengaturan Google di Supabase.")
        if response.is_error:
            response.raise_for_status()
        lokasi = response.headers.get("Location", "")
        tujuan = urlsplit(lokasi)
        if not response.has_redirect_location or tujuan.scheme != "https" or tujuan.netloc != "accounts.google.com":
            raise ValueError("Halaman login Google belum bisa dibuka. Coba lagi.")
        return lokasi

    def selesaikan_google(self, code):
        hasil = self.client.auth.exchange_code_for_session({"auth_code": code})
        if not hasil.session or not hasil.user or not hasil.user.email:
            raise ValueError("Sesi Google gagal dibuat.")

    def daftar(self, nama, email, password, redirect=None):
        nama = nama.strip()
        email = email.strip().lower()

        if not nama or not email:
            raise ValueError("Isi nama dan email dulu.")
        if len(password) < 8:
            raise ValueError("Password minimal 8 karakter.")

        try:
            hasil = self.client.auth.sign_up({
                "email": email,
                "password": password,
                "options": {"data": {"nama": nama}, "email_redirect_to": redirect},
            })
        except AuthRetryableError:
            raise
        except AuthError as error:
            raise ValueError(str(error)) from error

        return hasil.user if hasil.session else None

    def masuk(self, email, password):
        email = email.strip().lower()

        if not email or not password:
            raise ValueError("Isi email dan password dulu.")

        try:
            hasil = self.client.auth.sign_in_with_password({
                "email": email,
                "password": password,
            })
        except AuthRetryableError:
            raise
        except AuthError as error:
            if getattr(error, "code", None) == "invalid_credentials":
                raise ValueError("Email atau kata sandi salah. Kalau lupa, pilih Lupa kata sandi.") from error
            if getattr(error, "code", None) == "email_not_confirmed":
                raise ValueError("Buka tautan konfirmasi dari email, lalu coba masuk lagi.") from error
            raise ValueError(str(error)) from error

        if not hasil.session or not hasil.user:
            raise ValueError("Sesi login gagal dibuat.")

        return hasil.user

    def sesi_email(self, access_token, refresh_token):
        try:
            hasil = self.client.auth.set_session(access_token, refresh_token)
        except AuthRetryableError:
            raise
        except (AuthError, ValueError) as error:
            raise ValueError("Tautan email sudah kedaluwarsa atau tidak valid.") from error
        if not hasil.session or not hasil.user or not hasil.user.email_confirmed_at:
            raise ValueError("Tautan email sudah kedaluwarsa atau tidak valid.")

    def kirim_reset(self, email, redirect):
        email = email.strip().lower()
        if not email:
            raise ValueError("Isi email akunmu dulu.")
        self.client.auth.reset_password_for_email(email, {"redirect_to": redirect})

    def kata_sandi_baru(self, data):
        if len(data["password"]) < 8:
            raise ValueError("Kata sandi minimal 8 karakter.")
        self.sesi_email(data["access_token"], data["refresh_token"])
        self.client.auth.update_user({"password": data["password"]})

    def pengguna(self):
        sesi = self.client.auth.get_session()
        return sesi.user if sesi else None

    def keluar(self):
        self.client.auth.sign_out({"scope": "local"})
