HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]
BUKA, TUTUP = 8 * 60, 17 * 60
LANGKAH, DURASI = 30, 60


def validasi_kegiatan(kegiatan):
    nama = kegiatan["nama"].strip()
    hari = kegiatan["hari"]
    mulai, selesai = kegiatan["mulai"], kegiatan["selesai"]
    if not 1 <= len(nama) <= 80:
        raise ValueError("Isi nama kegiatan, maksimal 80 karakter.")
    if type(mulai) is not int or type(selesai) is not int:
        raise ValueError("Jam kegiatan tidak valid.")
    if hari not in HARI or not BUKA <= mulai < selesai <= TUTUP:
        raise ValueError("Pilih hari kerja dan jam antara 08.00 dan 17.00.")
    return {"nama": nama, "hari": hari, "mulai": mulai, "selesai": selesai}


class Anggota:
    def __init__(self, id_anggota, nama, sudah_isi):
        self.id = id_anggota
        self.nama = nama
        self.sudah_isi = sudah_isi
        self.kegiatan = []

    def bentrok(self, hari, mulai, selesai):
        for kegiatan in self.kegiatan:
            if kegiatan["hari"] == hari and mulai < kegiatan["selesai"] and selesai > kegiatan["mulai"]:
                return True
        return False


class Schedule:
    def __init__(self, anggota):
        self.anggota = anggota

    def ambil_anggota(self, id_anggota):
        for orang in self.anggota:
            if orang.id == id_anggota:
                return orang
        raise ValueError("Anggota tidak ditemukan.")

    def cari_irisan(self, id_anggota):
        pilihan = []
        for id_orang in id_anggota:
            orang = self.ambil_anggota(id_orang)
            if orang not in pilihan:
                pilihan.append(orang)

        if len(pilihan) < 2:
            raise ValueError("Pilih minimal dua anggota.")
        belum_isi = [orang.nama for orang in pilihan if not orang.sudah_isi]
        if belum_isi:
            raise ValueError("Simpan jadwal " + ", ".join(belum_isi) + " dulu.")

        slot_mingguan = [
            (hari, mulai)
            for hari in HARI
            for mulai in range(BUKA, TUTUP - DURASI + 1, LANGKAH)
        ]
        kosong_bersama = set(slot_mingguan)
        semua_jadwal_kosong = []

        for orang in pilihan:
            kosong_orang = set()
            for hari, mulai in slot_mingguan:
                if not orang.bentrok(hari, mulai, mulai + DURASI):
                    kosong_orang.add((hari, mulai))
            semua_jadwal_kosong.append((orang.nama, kosong_orang))
            kosong_bersama = kosong_bersama & kosong_orang

        semua_bisa, alternatif = [], []
        for hari, mulai in slot_mingguan:
            slot = (hari, mulai)
            hasil = {"hari": hari, "mulai": mulai, "selesai": mulai + DURASI, "bentrok": []}
            if slot in kosong_bersama:
                semua_bisa.append(hasil)
            else:
                for nama, kosong_orang in semua_jadwal_kosong:
                    if slot not in kosong_orang:
                        hasil["bentrok"].append(nama)
                if 1 <= len(hasil["bentrok"]) <= 2:
                    alternatif.append(hasil)

        return semua_bisa, alternatif
