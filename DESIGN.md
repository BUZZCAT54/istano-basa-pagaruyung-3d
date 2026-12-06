# DESIGN & TECHNICAL SPEC: Istano Basa Pagaruyung 3D

## 1. Arah Visual & Atmosfer
Menggabungkan estetika *editorial dark cinematic* (HUD presisi, tipografi besar berjarak rapat, kaca gelap transparan) dengan palet budaya **Marawa Minangkabau** (Hitam, Merah Marun, Kuning Emas).
- **Atmosfer Pencahayaan:** Senja menuju malam (*blue-hour twilight*). Langit bergradasi dari biru malam pekat (`#09111E`) ke semburat jingga hangat di cakrawala (`#D4743B`), menciptakan kontras tinggi dengan sorotan lampu arsitektural hangat (`2700K` / `#FF9E44`) di kolong atap gonjong, dinding ukiran, dan halaman Rangkiang.
- **Aturan Desain Ketat (Anti-Slop):**
  - **DILARANG** menggunakan emoji di seluruh UI, tombol, maupun teks kartu.
  - **DILARANG** menggunakan warna neon ungu/cyan generik atau gradien pelangi.
  - Pertahankan *negative space*: elemen HUD maksimal menutupi 15–20% area *viewport* saat mode eksplorasi agar visual 3D mendominasi.

## 2. Sistem Warna (Design Tokens)
- **Canvas Background:** `#070A10`
- **Glass HUD Surface (Top Bar & Secondary Button):** `rgba(11, 15, 23, 0.65)` dengan `backdrop-filter: blur(14px)` dan border `1px solid rgba(255, 255, 255, 0.14)`
- **Accent Primer — Merah Marawa (CTA Konfirmasi):** `#B81D2E` (hover `#D62438`, teks `#FFFFFF`)
- **Accent Sekunder — Emas Gonjong (Highlight Mesh & Border Kartu):** `#E2B857` (glow `rgba(226, 184, 87, 0.45)`)
- **Card Surface — Tema Istano Utama (`MAHLIGAI DUSK`):** Gradasi diagonal gelap merah marun-arang (`rgba(42, 13, 18, 0.88)` ke `rgba(12, 14, 20, 0.92)`) dengan border tipis `1px solid rgba(226, 184, 87, 0.55)`.
- **Card Surface — Tema Laman Rangkiang (`LAMAN ADAT`):** Gradasi diagonal gelap biru-batu (`rgba(13, 26, 38, 0.88)` ke `rgba(10, 14, 20, 0.92)`) dengan border tipis `1px solid rgba(226, 184, 87, 0.55)`.
- **Text Primary:** `#F5F4EF`
- **Text Muted / Metadata HUD:** `#8F98A8`

## 3. Tipografi
- **Hero Display (`PILIH SUDUT PANDANG`, `PILIH RANGKIANG`, `MAHLIGAI DUSK`):** `Oswald` atau `Barlow Condensed` Bold/ExtraBold, ALL CAPS, `line-height: 0.92`, `letter-spacing: -0.01em`.
- **UI Label & Sub-judul:** `Plus Jakarta Sans` Medium/SemiBold (`letter-spacing: 0.06em` untuk sub-judul uppercase).
- **HUD Status Bar & Kode Pass (`— LANTAI 02 · ANJUANG PERANGINAN`, `PGR-2026-0411`):** `JetBrains Mono`, 11px–12px, ALL CAPS, `letter-spacing: 0.14em`.

## 4. Tata Letak HUD (Layout Specification)
- **Top Bar (Full-width inset, `top: 16px`, `left/right: 16px`):**
  - Container kaca gelap tipis berbingkai garis halus.
  - Kiri: Emblem Marawa/Istano + teks tumpuk `ISTANO BASA` / `PAGARUYUNG`.
  - Kanan: Tombol back (`<`) untuk kembali ke stage sebelumnya + tombol menu (`≡`).
  - Di bawah kanan Top Bar: Ikon indikator `ORBIT` melingkar tipis.
- **Left Hero Block (`left: 4%`, vertikal tengah-bawah):**
  - Hanya tampil pada Stage 1 (`AERIAL`) dan Stage 2 (`ZONE_ISTANO` / `ZONE_RANGKIANG`).
  - Hilang (*fade-out* halus) saat masuk Stage 3 (`POV`) dan Stage 4 (`CARD_PREVIEW`).
- **Bottom Status Bar (`bottom: 20px`, `left: 24px`):**
  - Ikon kamera minimalis + teks monospace dengan awalan em-dash (`— NAMA ZONA · NAMA SPOT`).
  - Skala penggaris tipis (*ruler ticks*) opsional di sisi kiri bawah sebagai aksen arsitektural.
- **Floating Pass Modal (Stage 4):**
  - Terpusat di tengah layar (`max-width: 680px`, `border-radius: 14px`).
  - Dua tombol berbentuk *pill* (`border-radius: 9999px`) sejajar horizontal tepat di bawah kartu dengan jarak `24px`.

## 5. Arsitektur Teknis (Tech Stack)
- **Framework:** React 19 + Vite + TypeScript
- **3D Engine:** Three.js + `@react-three/fiber` + `@react-three/drei`
- **Post-Processing:** `@react-three/postprocessing` (efek `Bloom` selektif dengan `luminanceThreshold={1.1}` khusus untuk lampu lentera dan *golden wireframe highlight*).
- **Animasi Kamera:** `gsap` untuk transisi `camera.position` dan `OrbitControls.target` (durasi `1.5s`, easing `power3.inOut`). Tambahkan *subtle mouse parallax* (±2.5 derajat) saat berada di mode `POV`.
- **Styling & UI Motion:** Tailwind CSS v4 + `framer-motion` (transisi *fade/scale* pada kartu melayang dan *blur backdrop*).
- **QR Code:** `qrcode.react` (`QRCodeSVG` dengan *quiet zone* putih bersih di kanan bawah kartu).
- **State Management:** `zustand` dengan state machine:
  `stage: 'AERIAL' | 'ZONE_ISTANO' | 'ZONE_RANGKIANG' | 'POV' | 'CARD_PREVIEW' | 'PASS_CONFIRMED'`

## 6. Pipeline Aset 3D (Blender Lokal -> Colab Bake -> Web)
- **Kompresi:** `.glb` terkompresi Draco + tekstur WebP (`gltf-transform`), target ukuran total `< 15 MB` dan `< 120k triangles`.
- **Pencahayaan:** Menggunakan *Baked Lightmaps* (Cycles via Google Colab) agar pendar lampu hangat di kayu ukiran dan atap gonjong tampak realistis tanpa membebani GPU browser.
- **Efek Highlight Stage 2:** Gunakan `<Edges>` dari `@react-three/drei` (warna `#E2B857`, `toneMapped={false}`) pada *mesh* yang di-*hover* agar menghasilkan garis tepi emas menyala persis seperti `stage-2-rangkiang.jpg`.
- **Kontrak Penamaan Mesh di Blender:**
  - Zona: `HIT_ZONE_ISTANO`, `HIT_ZONE_RANGKIANG`
  - Spot Istano: `SPOT_LANTAI_1`, `SPOT_LANTAI_2`, `SPOT_LANTAI_3`
  - Spot Laman: `SPOT_RANGKIANG_SITINJAU`, `SPOT_RANGKIANG_SIBAYAU`, `SPOT_RANGKIANG_SITANGGUANG`, `SPOT_TABUAH`

## 7. Struktur Folder Proyek
```text
docs/
└── references/               # Simpan 4 gambar ekspektasi (stage-1 s/d stage-4)
public/
└── models/
    └── pagaruyung_baked.glb  # Model 3D final (opsional saat fase blockout)
src/
├── components/
│   ├── canvas/
│   │   ├── Experience.tsx         # Canvas, Sky/Twilight, Lighting, Bloom
│   │   ├── CameraRig.tsx          # GSAP fly-to controller + POV parallax
│   │   ├── PagaruyungBlockout.tsx # Geometri 3D awal + Golden Edges highlight
│   │   └── PagaruyungModel.tsx    # Loader .glb (Draco) siap pakai
│   └── ui/
│       ├── TopBar.tsx             # Glass header, emblem Marawa, back & menu
│       ├── HeroHeadline.tsx       # Teks besar kiri layar (Stage 1 & 2)
│       ├── BottomHud.tsx          # Status bar monospace (— LANTAI 02 · ...)
│       └── PassModal.tsx          # Floating card Mahligai Dusk + SVG + QR
├── data/
│   └── spots.ts                   # Koordinat kamera, lookAt, label, & tema kartu
├── store/
│   └── useTourStore.ts            # Zustand state machine
└── App.tsx
```