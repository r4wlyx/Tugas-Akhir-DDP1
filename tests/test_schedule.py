import unittest

from schedule import Anggota, Schedule, validasi_kegiatan


class TesSchedule(unittest.TestCase):
    def setUp(self):
        self.rina = Anggota("rina", "Rina", True)
        self.ari = Anggota("ari", "Ari", True)
        self.jadwal = Schedule([self.rina, self.ari])

    def test_irisan_memakai_jadwal_kedua_anggota(self):
        self.rina.kegiatan = [{"hari": "Senin", "mulai": 480, "selesai": 555}]
        self.ari.kegiatan = [{"hari": "Senin", "mulai": 570, "selesai": 600}]
        cocok, alternatif = self.jadwal.cari_irisan(["rina", "ari"])
        self.assertEqual((cocok[0]["hari"], cocok[0]["mulai"], cocok[0]["selesai"]), ("Senin", 600, 660))
        self.assertEqual(alternatif[0]["bentrok"], ["Rina"])

    def test_jadwal_kosong_yang_disimpan_bisa_dibandingkan(self):
        cocok, alternatif = self.jadwal.cari_irisan(["rina", "ari"])
        self.assertEqual(len(cocok), 85)
        self.assertEqual(alternatif, [])

    def test_alternatif_memuat_nama_satu_atau_dua_anggota_yang_bentrok(self):
        nadia = Anggota("nadia", "Nadia", True)
        dimas = Anggota("dimas", "Dimas", True)
        jadwal = Schedule([self.rina, self.ari, nadia, dimas])
        self.rina.kegiatan = [{"hari": "Senin", "mulai": 480, "selesai": 600}]
        self.ari.kegiatan = [{"hari": "Senin", "mulai": 480, "selesai": 540}]
        nadia.kegiatan = [{"hari": "Senin", "mulai": 480, "selesai": 510}]

        cocok, alternatif = jadwal.cari_irisan(["rina", "ari", "nadia", "dimas"])
        alternatif_senin = {
            slot["mulai"]: slot["bentrok"] for slot in alternatif if slot["hari"] == "Senin"
        }
        self.assertNotIn(480, alternatif_senin)
        self.assertEqual(alternatif_senin[510], ["Rina", "Ari"])
        self.assertEqual(alternatif_senin[540], ["Rina"])
        self.assertEqual(cocok[0]["mulai"], 600)

    def test_perlu_dua_anggota_berbeda_yang_sudah_mengisi(self):
        with self.assertRaisesRegex(ValueError, "minimal dua"):
            self.jadwal.cari_irisan(["rina", "rina"])

        self.ari.sudah_isi = False
        with self.assertRaisesRegex(ValueError, "Ari"):
            self.jadwal.cari_irisan(["rina", "ari"])

    def test_validasi_kegiatan(self):
        kegiatan = {"nama": " DDP ", "hari": "Senin", "mulai": 480, "selesai": 540}
        self.assertEqual(validasi_kegiatan(kegiatan)["nama"], "DDP")
        kegiatan["selesai"] = 480
        with self.assertRaisesRegex(ValueError, "jam"):
            validasi_kegiatan(kegiatan)


if __name__ == "__main__":
    unittest.main()
