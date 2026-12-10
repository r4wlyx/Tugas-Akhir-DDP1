import json
from pathlib import Path

from schedule import Anggota, Schedule, validasi_kegiatan


FILE_JADWAL_LAMA = Path(__file__).with_name("jadwal.json")


def baca_semua(query):
    ukuran = 500
    hasil = []
    while True:
        halaman = query.range(len(hasil), len(hasil) + ukuran - 1).execute().data
        hasil.extend(halaman)
        if len(halaman) < ukuran:
            return hasil


class DatabaseJadwal:
    def __init__(self, client, file_lama=FILE_JADWAL_LAMA):
        self.client = client
        self.file_lama = file_lama

    def pastikan_profil(self, user):
        profil = self.client.table("tk_profil")
        data = profil.select("id,impor_lokal").eq("id", user.id).execute().data
        if not data:
            metadata = user.user_metadata or {}
            nama = user.email.split("@")[0] or user.email
            for field in ("nama", "full_name", "name"):
                nilai = metadata.get(field)
                if isinstance(nilai, str) and nilai.strip():
                    nama = nilai.strip()
                    break
            profil.upsert({"id": user.id, "nama": nama[:120]}, ignore_duplicates=True).execute()
        if not data or not data[0]["impor_lokal"]:
            self.impor_jadwal_lama(user.id)

    def impor_jadwal_lama(self, id_anggota):
        if not self.file_lama.is_file():
            return
        data_lama = json.loads(self.file_lama.read_text(encoding="utf-8"))
        for orang in data_lama:
            if orang["id"] != id_anggota:
                continue

            kegiatan = []
            for item in orang["kegiatan"]:
                kegiatan.append({"pemilik": id_anggota, **validasi_kegiatan(item)})
            if kegiatan:
                self.client.table("tk_kegiatan").upsert(
                    kegiatan, on_conflict="pemilik,hari,mulai,selesai,nama", ignore_duplicates=True
                ).execute()

            temu = []
            for item in orang.get("jadwal_temu", []):
                temu.append({
                    "pemilik": id_anggota,
                    "hari": item["hari"],
                    "mulai": item["mulai"],
                    "selesai": item["selesai"],
                    "id_anggota": sorted(set(item["id_anggota"])),
                })
            if temu:
                self.client.table("tk_pertemuan").upsert(
                    temu, on_conflict="pemilik,hari,mulai,id_anggota", ignore_duplicates=True
                ).execute()

            perubahan = {"impor_lokal": True}
            if orang["sudah_isi"]:
                perubahan["sudah_isi"] = True
            self.client.table("tk_profil").update(perubahan).eq("id", id_anggota).execute()
            break

    def daftar_teman(self, pemilik):
        query = self.client.table("tk_teman").select("teman,dipilih").eq("pemilik", pemilik).order("teman")
        return baca_semua(query)

    def ambil_jadwal(self, id_pembanding):
        profil = self.client.table("tk_profil").select("id,nama,sudah_isi").order("id")
        anggota = []
        for orang in baca_semua(profil):
            anggota.append(Anggota(orang["id"], orang["nama"], orang["sudah_isi"]))

        kegiatan = self.client.table("tk_kegiatan").select("id,pemilik,hari,mulai,selesai,nama")
        data = baca_semua(kegiatan.in_("pemilik", id_pembanding).order("id"))
        orang_per_id = {orang.id: orang for orang in anggota}

        for item in data:
            pemilik = orang_per_id.get(item.pop("pemilik"))
            if pemilik is not None:
                pemilik.kegiatan.append(item)
        return Schedule(anggota)

    def daftar_temu(self, pemilik):
        query = self.client.table("tk_pertemuan").select("hari,mulai,selesai,id_anggota")
        return baca_semua(query.eq("pemilik", pemilik).order("id"))

    def daftar_tugas(self, pemilik):
        query = self.client.table("tk_tugas").select("id,judul,mata_kuliah,deadline,selesai")
        return baca_semua(query.eq("pemilik", pemilik).order("deadline").order("id"))

    def tambah_tugas(self, pemilik, tugas):
        self.client.table("tk_tugas").upsert(
            {"pemilik": pemilik, **tugas}, on_conflict="pemilik,id", ignore_duplicates=True,
        ).execute()

    def ubah_status_tugas(self, pemilik, id_tugas, selesai):
        query = self.client.table("tk_tugas").update({"selesai": selesai})
        if not query.eq("pemilik", pemilik).eq("id", id_tugas).execute().data:
            raise ValueError("Tugas tidak ditemukan atau sudah dihapus.")

    def hapus_tugas(self, pemilik, id_tugas):
        self.client.table("tk_tugas").delete().eq("pemilik", pemilik).eq("id", id_tugas).execute()

    def tambah_kegiatan(self, pemilik, kegiatan):
        self.client.table("tk_kegiatan").insert({"pemilik": pemilik, **kegiatan}).execute()

    def hapus_kegiatan(self, pemilik, id_kegiatan):
        query = self.client.table("tk_kegiatan").delete().eq("id", id_kegiatan).eq("pemilik", pemilik)
        if not query.execute().data:
            raise ValueError("Kegiatan sudah dihapus atau tidak ditemukan di jadwalmu.")

    def simpan_jadwal_kosong(self, pemilik):
        self.client.table("tk_profil").update({"sudah_isi": True}).eq("id", pemilik).execute()

    def tambah_teman(self, pemilik, teman):
        if pemilik == teman:
            raise ValueError("Pilih anggota selain dirimu.")
        self.client.table("tk_teman").upsert(
            {"pemilik": pemilik, "teman": teman}, ignore_duplicates=True
        ).execute()

    def hapus_teman(self, pemilik, teman):
        self.client.table("tk_teman").delete().eq("pemilik", pemilik).eq("teman", teman).execute()

    def pilih_teman(self, pemilik, teman, dipilih):
        query = self.client.table("tk_teman").update({"dipilih": dipilih})
        if not query.eq("pemilik", pemilik).eq("teman", teman).execute().data:
            raise ValueError("Tambahkan teman ini dulu.")

    def simpan_temu(self, pemilik, temu):
        self.client.table("tk_pertemuan").insert({"pemilik": pemilik, **temu}).execute()
