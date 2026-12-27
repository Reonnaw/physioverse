# Konteks: mode "Data asli" di PhysioVerse

Dokumen ini untuk AI atau orang yang mengerjakan kode PhysioVerse. Baca sampai habis sebelum mengubah apa pun.

## Ringkasnya

PhysioVerse sekarang hanya memakai angka dari slider. Kami mau menambah satu mode baru di halaman Kinetic Rail, supaya angkanya datang dari **mobil mainan sungguhan** yang didorong pemain di mejanya. Webnya memutar ulang gerakan itu di rel 3D, lalu pemain menghitung percepatannya dari data dorongannya sendiri.

Ini penambahan fitur, bukan perombakan. Mode simulasi, misi, dan ruang lain tetap seperti sekarang.

## Proyeknya

- **PhysioVerse**: game belajar fisika 3D di browser untuk siswa SMA. Proyek Next.js, memakai pnpm. Webnya di physioverse.arpthef.my.id.
- **LAJU**: nama kit sensornya, sekaligus judul karya untuk lomba ICIIC 2027 (kategori Science, Engineering and Technology).
- **Tim**: Nailah Salsabila Ramadhani Kusnadi dan Mohammad Ariffansyah, Universitas Negeri Surabaya.
- **Tenggat**: mode ini sebaiknya selesai sebelum rekam video lomba. Batas kirim videonya 20 Januari 2027.

Abstrak dan poster lomba menyatakan bahwa game memutar ulang gerakan asli dalam 3D dan mengubah angka milik pemain menjadi misi. Jadi mode ini harus benar-benar berfungsi, bukan tampilan contoh saja.

## Cara kerja alatnya

1. Dua sensor inframerah berjarak 180 mm (0,18 m), disebut gerbang 1 dan gerbang 2.
2. Pemain mendorong mobil mainan yang membawa kartu putih selebar 50 mm melewati kedua gerbang.
3. ESP32 mencatat lama kartu menutupi tiap gerbang, lalu menghitung:
   - `v1` = lebar kartu / lama di gerbang 1
   - `v2` = lebar kartu / lama di gerbang 2
   - `a` = (v2 − v1) / waktu dari gerbang 1 ke gerbang 2
4. ESP32 mengirim hasilnya lewat WiFi memakai MQTT. Web menerimanya lewat MQTT di atas WebSocket.

```
mobil lewat -> 2 sensor -> ESP32 -> broker MQTT -> kitSensor.ts -> DataAsli.tsx -> rel 3D dan soal
```

Web tidak perlu backend atau database baru.

## Data yang diterima web

Tiap kit punya ID seperti `kit-a1b2c3`. Pemain mengetik ID ini di web.

| Topik MQTT | Isi |
|---|---|
| `physioverse/<id>/hasil` | hasil satu dorongan (JSON) |
| `physioverse/<id>/peristiwa` | mobil baru lewat gerbang 1. Belum dipakai `DataAsli.tsx` |
| `physioverse/<id>/status` | `online` atau `offline` |

Contoh isi `hasil`:

```json
{"no":1,"v1":0.7400,"v2":0.6500,"a":-0.3475,"selang":0.2590,"jarak":0.1800,"selisih":0.0,"valid":true,"kalibrasi":true,"demo":false}
```

| Kunci | Arti |
|---|---|
| `no` | nomor dorongan |
| `v1`, `v2` | kecepatan di gerbang 1 dan 2 (m/s) |
| `a` | percepatan (m/s²). **Sering negatif**, karena mobil melambat oleh gesekan |
| `selang` | waktu dari gerbang 1 ke 2 (detik), biasanya di bawah 1 detik |
| `jarak` | jarak antar gerbang (meter). Pakai nilai ini, jangan menulis 0,18 langsung |
| `selisih` | ketidakcocokan data dalam persen |
| `valid` | `false` kalau `selisih` lebih dari 10%. Pemain diminta mengulang |
| `kalibrasi` | apakah kit sudah dikalibrasi |
| `demo` | `true` untuk data contoh. Tidak boleh dicampur dengan data percobaan |

## File yang sudah ada

Keduanya sudah dites di proyek Next.js 16 kosong, tetapi belum di dalam PhysioVerse.

- **`kitSensor.ts`**: menyambung ke broker dan memeriksa bentuk data. Jangan ubah logikanya.
- **`DataAsli.tsx`**: kolom ID kit, status sambungan, tombol "Pakai data contoh", soal percepatan, cek jawaban, dan unduh CSV. Tampilannya masih polos.

```tsx
<DataAsli url={...} onData={(h) => { /* h.v1, h.a, h.selang, h.jarak */ }} />
```

`onData` hanya dipanggil untuk data yang valid, termasuk data contoh.

## Halaman yang diubah

`/belajar/kinetics` (Kinetic Rail, Gerak Lurus Berubah Beraturan). Keadaannya sekarang:

- Slider "Kecepatan awal" (bawaan 3,00 m/s) dan "Percepatan" (bawaan 1,500 m/s²)
- Tombol "Putar ulang"
- Rel sepanjang 20 meter
- Bagian "Hitungannya" yang ikut berubah saat slider digeser. Nilai bawaannya 8,31 m/s dan 3,54 s
- Tautan "Coba misinya" ke `/play/rail-01`

## Alur pemain yang diinginkan

1. Buka Kinetic Rail dan pilih "Data asli".
2. Ketik ID kit lalu tekan Sambungkan, atau tekan "Pakai data contoh" kalau tidak punya alat.
3. Dorong mobilnya. Kereta di layar memutar ulang gerakan itu.
4. Web menampilkan v₁, v₂, dan waktunya, lalu bertanya berapa percepatannya.
5. Pemain menjawab dan langsung tahu benar atau salah.
6. Dorong lagi untuk percobaan berikutnya. Data percobaannya bisa diunduh sebagai CSV.

## Tugas

Mulai dengan membaca struktur proyek, semua file yang dipakai `/belajar/kinetics` termasuk adegan 3D-nya, dan `CLAUDE.md` atau `AGENTS.md` kalau ada. Jelaskan rencananya, lalu **tunggu persetujuan sebelum mengedit**. Setelah disetujui, buat branch `data-asli`.

1. Jalankan `pnpm add mqtt`. Pindahkan dua file itu ke folder komponen yang sesuai, misalnya `components/kit/`.
2. Tambahkan pilihan mode "Simulasi" dan "Data asli" di dekat slider. Bawaannya "Simulasi".
3. Jadikan panjang lintasan sebuah state: 20 di mode simulasi, `h.jarak` di mode data asli. Ganti semua angka 20 yang berarti panjang rel di rumus.
4. Saat `onData` dipanggil, pakai `h.v1`, `h.a`, dan `h.jarak`, lalu putar animasinya. Jangan batasi nilainya dengan batas slider.
5. Panjang rel 3D di layar tetap. Di mode data asli, posisi kereta = `(posisi / jarak) * panjang rel di adegan`.
6. Perlambat animasi data asli supaya berlangsung sekitar 2,5 detik, karena gerakan aslinya terlalu singkat untuk dilihat. Tampilkan keterangan "diperlambat N×". Angka fisikanya tetap yang asli.
7. Di mode data asli, sembunyikan slider dan bagian "Hitungannya", dan jangan tampilkan nilai percepatan di tempat lain. Kalau tidak, jawabannya bocor.
8. Saat kembali ke "Simulasi", kembalikan nilai awalnya: 3 m/s, 1,5 m/s², dan 20 meter.
9. Sesuaikan tampilan `DataAsli.tsx` dengan gaya PhysioVerse yang sudah ada. Harus rapi di HP dan bisa dipakai dengan keyboard. Label "Data contoh" harus tetap terlihat.
10. Isi prop `url` dari `process.env.NEXT_PUBLIC_MQTT_URL`. Kalau kosong, biarkan memakai bawaan komponen. Tambahkan nama variabelnya ke `.env.example` kalau file itu ada.
11. Kalau proyek punya Content-Security-Policy, izinkan `wss://broker.hivemq.com:8884` di `connect-src`.

## Jebakan yang perlu dihindari

- **Akar bilangan negatif.** Rumus v = √(v₀² + 2as) menjadi NaN kalau `a` negatif dan `s` masih 20. Jarak harus ikut `h.jarak`.
- **Pembagian dengan nol** saat `a` = 0. Waktu tempuhnya menjadi s / v₀.
- **Kereta tidak pernah sampai ujung.** Untuk data asli, hentikan animasi berdasarkan `h.selang`.
- **Dorongan baru datang saat animasi masih berjalan.** Mulai ulang dengan data yang baru.
- **MQTT berjalan di browser saja**, jangan di server component.

## Batasan

- Jangan ubah misi, ruang, halaman lain, atau perilaku mode simulasi.
- Jangan tambah library selain `mqtt`.
- Jangan simpan sandi atau kunci di kode. Semua yang berawalan `NEXT_PUBLIC_` bisa dilihat siapa saja.
- Jangan commit, push, merge, atau deploy tanpa izin.

Broker publik HiveMQ hanya untuk uji coba, karena siapa pun bisa membaca dan mengirim data ke sana. Tim akan menggantinya sebelum lomba, di kode ESP32 dan di web.

## Dianggap selesai kalau

1. Lint, tes yang sudah ada, dan `pnpm build` lolos.
2. Mode simulasi dengan nilai bawaan tetap menghasilkan 8,31 m/s dan 3,54 s.
3. "Pakai data contoh" menampilkan v₁ = 0,740 m/s, v₂ = 0,650 m/s, t = 0,259 s, dan keretanya sampai ujung rel.
4. Jawaban -0,35 benar, dan 0,35 salah.
5. Kembali ke "Simulasi" menghasilkan 8,31 m/s lagi.
6. Tidak ada error di konsol browser.

Terakhir, laporkan file yang berubah, hasil tiap pengecekan, dan bagian yang belum bisa dites. Sambungan ke alat sungguhan memang belum bisa dites sampai ESP32-nya siap.
