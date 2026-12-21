# Klinik Cinta: tes kesehatan hubungan

Website kuis untuk pasangan. Alurnya:

1. **User 1** mengisi 25 pertanyaan pilihan ganda (5 aspek hubungan).
2. Jawaban disimpan di database, lalu User 1 mendapat **link** untuk dikirim ke pasangannya (WhatsApp, salin link, atau menu bagikan di HP).
3. **User 2** membuka link dan mengisi kuis yang sama. Jawaban User 1 tetap tersembunyi sampai User 2 selesai.
4. Sistem menghitung **skor kecocokan** dengan jawaban User 1 sebagai patokan, lalu menampilkan hasil lab cinta: skor total, diagnosis, skor per aspek, resep (saran), dan rincian jawaban.
5. Hasil bisa **diunduh atau dibagikan sebagai PDF** (3 halaman A4) dengan tema yang sama dengan website.

Link yang sama dipakai untuk semua tahap: sebelum User 2 selesai, User 1 melihat layar "menunggu" (cek otomatis tiap 15 detik); setelah selesai, siapa pun yang membuka link melihat hasilnya.

## Cara skor dihitung

- Jawaban sama persis: 1 poin.
- Soal berskala (misalnya "seberapa sering…"), jawaban bersebelahan: 0,5 poin.
- Lainnya: 0 poin.

Skor total = poin ÷ 25 × 100%. Skor per aspek dihitung dari 5 soal aspek itu. Logikanya ada di `js/score.js`.

## Struktur

```
index.html            halaman tunggal (SPA tanpa build step)
css/style.css         seluruh tampilan, termasuk tata letak halaman PDF
js/app.js             alur layar: beranda, nama, kuis, link, menunggu, hasil
js/questions.js       5 aspek, 25 soal, label diagnosis, resep per aspek
js/score.js           perhitungan skor
js/api.js             panggilan ke Supabase (3 fungsi RPC)
js/pdf.js             pembuat PDF (html2canvas-pro + jsPDF, dimuat saat dibutuhkan)
js/art.js             maskot Dokter Degdeg, ikon, garis EKG (SVG buatan sendiri)
js/config.js          URL & kunci publik Supabase
fonts/, vendor/       font (DynaPuff, Plus Jakarta Sans) & pustaka PDF, disimpan lokal
supabase/migrations/  skema database
tests/e2e.mjs         uji alur lengkap dengan Playwright
```

## Database (Supabase)

Project: `web-pasangan-lucu` (region Singapura). Isinya satu tabel `couple_tests` dan tiga fungsi:

| Fungsi | Dipakai oleh | Kegunaan |
| --- | --- | --- |
| `create_couple_test` | User 1 | Menyimpan jawaban, mengembalikan id link |
| `get_couple_test` | semua | Membaca status tes; jawaban hanya dikirim setelah User 2 selesai |
| `submit_partner_answers` | User 2 | Menyimpan jawaban (hanya sekali) dan mengembalikan hasil |

Tabelnya tertutup untuk klien (RLS aktif, tanpa policy, hak akses dicabut), jadi kunci publik di `js/config.js` hanya bisa memanggil tiga fungsi di atas. Advisor Supabase akan memberi peringatan bahwa fungsi `SECURITY DEFINER` bisa dipanggil tanpa login. Itu disengaja, karena ketiga fungsi itulah satu-satunya pintu masuk.

> **Perhatian:** project Supabase gratis akan **dijeda otomatis** kalau tidak dipakai selama 7 hari. Kalau website tiba-tiba gagal menyimpan atau membuka hasil, buka dashboard Supabase lalu klik **Restore project**.

## Online-kan dengan GitHub Pages

Workflow `.github/workflows/pages.yml` men-deploy otomatis setiap ada push ke branch utama repo.

1. Gabungkan (merge) branch ini ke branch utama repo.
2. Di GitHub, buka **Settings → Pages**, lalu di bagian **Build and deployment** pilih **Source: GitHub Actions**.
3. Buka tab **Actions**, jalankan workflow **Deploy ke GitHub Pages** (atau push apa saja ke branch utama).
4. Website tersedia di `https://<username>.github.io/<nama-repo>/`.

Semua path di website bersifat relatif, jadi berjalan normal di sub-folder GitHub Pages.

## Jalankan di komputer sendiri

```bash
python3 -m http.server 8765
# buka http://localhost:8765
```

## Uji otomatis

Tes Playwright menjalankan alur lengkap (User 1 di HP, User 2 di laptop, hasil di iPad, unduh PDF). Panggilan Supabase ditiru di memori dengan aturan yang sama seperti fungsi SQL.

```bash
python3 -m http.server 8765 &
node tests/e2e.mjs test-output
```

## Mengubah soal

Edit `js/questions.js`. Kalau urutan atau jumlah soal berubah, **naikkan `QUIZ_VERSION`**. Tes yang dibuat dengan jumlah soal berbeda akan menampilkan pesan bahwa versinya tidak cocok, bukan hasil yang salah.

---

Klinik Cinta dibuat untuk seru-seruan berdua. Hasilnya bukan diagnosis profesional.
