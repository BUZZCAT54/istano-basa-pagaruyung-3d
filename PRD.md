# PRD: Istano Basa Pagaruyung — 3D Interactive Visit & Digital Pass

## 1. Ringkasan Produk
Aplikasi web WebGL 3D interaktif untuk menjelajahi kompleks **Istano Basa Pagaruyung** (Tanah Datar, Sumatera Barat) pada suasana senja menuju malam (*twilight*). Pengguna dapat menelusuri arsitektur kompleks dari udara, memilih zona dan titik pandang (*heritage spot*), masuk ke sudut pandang orang pertama (*eye-level POV*), lalu menerbitkan **Digital Heritage Pass** berbasis QR Code.

## 2. Referensi Visual (Disimpan di `docs/references/`)
- `stage-1-aerial.jpg` — Tampilan udara kompleks Istano Basa Pagaruyung & Laman Rangkiang.
- `stage-2-rangkiang.jpg` — Mode pemilihan struktur dengan *golden wireframe highlight* pada Rangkiang.
- `stage-3-pov.jpg` — Sudut pandang orang pertama (*POV*) dari balkon ukiran Lantai 2 menghadap halaman & Bukit Barisan.
- `stage-4-pass.jpg` — Kartu melayang *Digital Heritage Pass* (`MAHLIGAI DUSK`) dengan siluet gonjong & QR Code.

## 3. Alur Pengguna (User Flow)

### Stage 1: Aerial Overview (Landing)
- **Tampilan 3D:** Kamera menampilkan keseluruhan kompleks Istano Basa Pagaruyung (bangunan utama 11 gonjong, deretan Rangkiang di halaman batu, dan siluet perbukitan di latar belakang) dengan pencahayaan hangat (*warm architectural uplighting*) pada suasana senja.
- **Elemen HUD:**
  - *Top Bar:* Emblem Marawa + teks `ISTANO BASA PAGARUYUNG` di kiri; tombol navigasi kembali (`<`), menu, dan indikator `ORBIT` di kanan atas.
  - *Hero Headline (Kiri):* Teks besar `PILIH SUDUT PANDANG` dengan sub-judul `ISTANO UTAMA & LAMAN RANGKIANG`.
  - *Bottom-Left Status Bar:* `— KOMPLEKS ISTANO BASA PAGARUYUNG`.
- **Interaksi:** Terdapat marker interaktif dan jalur garis orbit tipis pada halaman. Pengguna dapat mengklik 2 zona utama:
  1. `ISTANO UTAMA` (Bangunan 3 Lantai, 11 Gonjong)
  2. `LAMAN RANGKIANG` (Deretan Lumbung Adat & Tabuah Larangan)

### Stage 2A: Zona Istano Utama (Pemilihan Lantai / Spot)
- Kamera melakukan animasi *fly-to* mendekati fasad utama Istano.
- Hero headline berubah menjadi `PILIH LANTAI`.
- Pengguna memilih satu dari 3 titik pandang bertingkat:
  - `LANTAI 01 · RUANG SINGGASANA`
  - `LANTAI 02 · ANJUANG PERANGINAN`
  - `LANTAI 03 · MAHLIGAI PUNCAK`
- Saat kursor diarahkan (*hover*), area lantai terkait menyala dengan aksen emas dan *bottom status bar* menampilkan detail lokasinya.

### Stage 2B: Zona Laman & Rangkiang (Pemilihan Struktur)
- Kamera meluncur ke sudut pandang atas-miring menghadap halaman batu dan deretan Rangkiang.
- Hero headline berubah menjadi `PILIH RANGKIANG`.
- Terdapat 4 struktur interaktif:
  - `RANGKIANG SITINJAU LAUIK` (Lumbung adat & penerimaan tamu)
  - `RANGKIANG SIBAYAU-BAYAU` (Lumbung kebutuhan sehari-hari)
  - `RANGKIANG SITANGGUANG LAPA` (Lumbung cadangan paceklik)
  - `TABUAH LARANGAN` (Bedug besar penanda peristiwa adat)
- Saat di-*hover* atau dipilih, struktur menyala dengan **golden wireframe outline glow** di sekeliling *mesh* bangunan.
- *Bottom status bar* diperbarui secara dinamis, contoh: `— LAMAN RANGKIANG · RANGKIANG SITINJAU LAUIK`.

### Stage 3: Sudut Pandang POV (Immersive Inspection)
- Saat spot diklik, kamera menukik mulus masuk ke sudut pandang setinggi mata (*eye-level POV*):
  - **POV Istano Utama:** Berada di balkon/jendela kayu berukir (contoh: `LANTAI 02 · ANJUANG PERANGINAN · SISI BARAT`), membingkai pemandangan halaman Rangkiang yang berpendar hangat serta siluet Bukit Barisan dan langit senja jingga-biru.
  - **POV Laman Rangkiang:** Berada di halaman batu tepat di samping Rangkiang terpilih, menghadap megahnya 11 atap gonjong Istano di latar belakang.
- *Hero headline* menghilang agar layar penuh untuk eksplorasi visual; tersisa *Top Bar* minimalis dan *Bottom Status Bar*.
- Tersedia tombol/aksi untuk membuka **Preview Pass** (atau otomatis muncul setelah inspeksi singkat).

### Stage 4: Floating Card & Digital Heritage Pass
- Latar belakang 3D (POV aktif) menjadi *blur* lembut dan sedikit meredup.
- Muncul kartu horizontal melayang di tengah layar dengan batas garis emas tipis:
  - **Sisi Kiri Kartu:** Ilustrasi vektor garis (*wireframe SVG*) siluet arsitektur Istano Basa Pagaruyung (atau Rangkiang sesuai zona).
  - **Sisi Kanan Kartu:** Nama paket/tema (contoh: `MAHLIGAI DUSK` untuk Istano Utama, `LAMAN ADAT` untuk Rangkiang), nama spot (`LANTAI 02 · ANJUANG PERANGINAN`), kode pass unik (`PGR-2026-XXXX`), dan **QR Code** yang di-generate di sisi klien.
- **Tombol Aksi di Bawah Kartu (2 Pill Buttons):**
  - Kiri (Sekunder / Glass): `PILIH SPOT LAIN` (mengembalikan kamera ke pemilihan zona/aerial).
  - Kanan (Primer / Merah Marawa): `KONFIRMASI PASS ->` (mengonfirmasi pass & menampilkan opsi simpan/unduh gambar tiket).

## 4. Batasan & Ruang Lingkup (V1)
- Tidak menggunakan autentikasi pengguna atau *payment gateway* backend.
- Kontrol kamera 100% berbasis *state machine* + animasi GSAP (tanpa kontrol jalan bebas WASD; hanya *subtle mouse parallax* saat di mode POV).
- Wajib berjalan mulus (target 60 FPS) dengan *blockout geometry* sebagai fase prototipe sebelum aset `.glb` final hasil *baking* Cycles dimasukkan.