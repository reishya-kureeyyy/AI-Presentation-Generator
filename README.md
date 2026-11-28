# Produk AI · Slides — AI Presentation Generator

Tulis topik (atau tempel catatan), lalu AI menyusun presentasi lengkap: judul, poin, angka, timeline, foto, dan catatan pembicara.
Hasilnya bisa diedit langsung di slide, diganti ke salah satu dari 15 tema, lalu diunduh sebagai **PDF** atau **PowerPoint (.pptx)**.

## Fitur
- **Alur 3 langkah** seperti CV Generator:
  1. **Prompt.** Tulis topik atau tempel teks/catatan, lalu atur jumlah slide (5–20), bahasa (Indonesia/Inggris), gaya, dan audiens.
  2. **Kerangka.** AI membuat kerangka yang bisa kamu ubah dulu: judul, jenis slide, dan poin. Slide bisa diurutkan ulang, dihapus, atau ditambah.
  3. **Tema.** Pilih dari 15 tema, lalu AI menulis isi lengkap tiap slide.
- **12 jenis slide:** judul, agenda, pembatas bagian, poin, teks, dua kolom, kartu, angka/statistik, timeline, kutipan, gambar, dan penutup.
- **Editor interaktif:**
  - Klik teks di slide untuk mengedit langsung. **Enter** menambah poin baru, **Backspace** pada poin kosong menghapusnya.
  - Ubah jenis slide tanpa kehilangan isi.
  - Duplikat, sembunyikan, urutkan, atau hapus slide.
  - **Urungkan** sampai 30 langkah.
  - Semua perubahan tersimpan otomatis.
- **AI per slide:**
  - "Lebih singkat", "Tambah contoh nyata", "Ubah jadi kartu", atau perintah bebas.
  - Bisa juga **membuat slide baru dengan AI** dari satu kalimat.
- **Gambar:**
  - Foto otomatis dari **Unsplash** atau **Pexels** (gratis, nama fotografer dicantumkan).
  - Bisa juga cari foto sendiri, unggah dari komputer (dikompres otomatis), atau pakai ilustrasi abstrak bawaan.
- **15 tema** yang bisa diganti kapan saja, plus tema default per akun.
- **Ekspor:**
  - **PDF** lewat dialog cetak, 16:9 dengan satu slide per halaman.
  - **PPTX** dengan teks yang tetap bisa diedit dan catatan pembicara ikut masuk.
- **Mode presentasi** layar penuh dengan tombol panah dan catatan pembicara (tombol **N**).
- **Link publik** `/p/<slug>` untuk membagikan presentasi.
- **Dashboard admin** `/admin`:
  - Trafik, pengguna, presentasi, dan log aktivitas.
  - Pengaturan: nyalakan/matikan AI, kuota harian, pendaftaran, pengumuman.
- **Tetap jalan tanpa AI:** kalau API key belum diisi atau AI error, kerangka dan slide dibuat dengan template otomatis.

## Tech stack (dan alasannya)
| Bagian | Pilihan | Alasan |
|---|---|---|
| Frontend | HTML + CSS + JavaScript (ES modules), **tanpa build** | Sama dengan CV Generator & Portofolio yang sudah jalan. Upload ke GitHub langsung jadi, tanpa `npm run build` yang bisa gagal. |
| Backend | **Vercel Serverless Functions** (Node 20, folder `api/`) | Gratis di paket Hobby, deploy otomatis dari GitHub. |
| Database | **Neon Postgres** (integrasi Vercel) | Gratis 0,5 GB, tabel dibuat otomatis saat pertama dipakai. |
| AI | **Google Gemini** (`gemini-2.5-flash`, default) **atau OpenAI** (`gpt-5-mini`) | Gemini punya kuota gratis. OpenAI bisa dipakai cukup dengan mengisi `OPENAI_API_KEY`. |
| Foto | **Unsplash API** (atau Pexels) | Gratis dan legal dipakai. Unsplash: 50 permintaan/jam (mode demo), 5.000/jam setelah disetujui. |
| Ekspor PPT | **PptxGenJS** (disertakan di `public/assets/vendor`) | Menghasilkan .pptx asli langsung di browser, tanpa beban server. |

> **Kenapa bukan Next.js + Tailwind?** Hasil akhirnya sama-sama bisa di-deploy ke Vercel. Stack ini dipilih supaya serupa dengan dua project kamu sebelumnya: satu cara pasang, satu gaya kode, dan tanpa langkah build. Jika nanti tim bertambah dan butuh komponen React, bagian `api/` dan `lib/` bisa dipindahkan ke Next.js (Route Handlers) hampir tanpa perubahan.

---

## Cara pasang (GitHub → Vercel), langkah demi langkah

> Kamu perlu akun **GitHub**, **Vercel** (masuk pakai GitHub), dan minimal satu API key AI (Gemini disarankan karena gratis).
> Waktu yang dibutuhkan sekitar 15–20 menit.

### Langkah 1: Siapkan API key

**A. Gemini (disarankan, gratis)**
1. Buka https://aistudio.google.com/apikey lalu masuk dengan akun Google.
2. Klik **Create API key**, pilih atau buat project, lalu salin kuncinya (diawali `AIza…`).

**B. OpenAI (opsional, berbayar)**
1. Buka https://platform.openai.com/api-keys, klik **Create new secret key**, lalu salin (diawali `sk-…`).
2. Isi saldo di **Settings → Billing**. Tanpa saldo, permintaan akan ditolak.

**C. Unsplash (disarankan, untuk foto otomatis, gratis)**
1. Daftar/masuk di https://unsplash.com/join, lalu buka https://unsplash.com/oauth/applications.
2. Klik **New Application**, centang semua persetujuan pedoman API, lalu isi nama (misalnya `Produk AI Slides`) dan deskripsi singkat.
3. Di halaman aplikasi, salin **Access Key**. *Secret Key* tidak dipakai.
4. Aplikasi baru berstatus **Demo** (50 pencarian/jam, cukup untuk mulai). Hasil pencarian disimpan sementara di server supaya hemat kuota.
   Setelah situs ramai, klik **Apply for Production** di halaman aplikasi Unsplash (gratis, naik ke 5.000/jam). Unsplash akan memeriksa bahwa nama fotografer dan Unsplash dicantumkan; aplikasi ini sudah melakukannya.

> **Pexels:** pendaftaran API key baru di Pexels sedang ditutup. Kalau kamu sudah punya kuncinya, isi `PEXELS_API_KEY` dan aplikasi tetap mendukungnya.

> Simpan semua kunci di tempat aman. **Jangan** taruh kunci di dalam file kode atau di GitHub, cukup di Environment Variables Vercel.

### Langkah 2: Buat repo di GitHub
1. Buka https://github.com/new.
2. **Repository name:** `ai-presentation` (bebas).
3. Pilih **Private**, **jangan** centang "Add a README", lalu klik **Create repository**.

### Langkah 3: Upload file project
1. Ekstrak zip project ini. Hasilnya folder `produkai-slides`.
2. Di halaman repo, klik tautan **uploading an existing file**.
3. Blok **semua isi** folder (Ctrl+A), lalu seret ke kotak upload.
   Yang diupload adalah *isinya* (`api`, `lib`, `public`, `package.json`, `vercel.json`, …), bukan foldernya.
4. Klik **Commit changes**.
5. Pastikan folder `api`, `lib`, dan `public` terlihat di halaman repo.

> Pakai Git? `git init && git add . && git commit -m "init" && git branch -M main && git remote add origin https://github.com/<akun>/ai-presentation.git && git push -u origin main`

### Langkah 4: Import ke Vercel
1. Buka https://vercel.com/new, cari repo `ai-presentation`, lalu klik **Import**.
2. **Framework Preset:** `Other`. Biarkan Build Command dan Output Directory kosong.
3. Klik **Deploy**. Versi pertama memang belum bisa login karena database dan variabel belum diisi.

### Langkah 5: Buat database (Neon Postgres)
1. Di project Vercel, buka **Storage → Create Database → Neon → Continue**.
2. **Region:** Singapore (`aws-ap-southeast-1`). **Plan:** Free.
3. Saat **Connect**, centang **Production, Preview, Development**. Kosongkan kolom *Environment Variables Prefix*.
4. `DATABASE_URL` terisi otomatis. Tabel dibuat otomatis saat situs pertama kali dipakai.

> Pakai database **terpisah** dari CV Generator dan Portofolio supaya kuota gratisnya tidak terbagi.

### Langkah 6: Isi Environment Variables
Buka **Settings → Environment Variables**. Untuk **setiap** variabel, centang **Production** dan **Preview**, lalu **Save**.

| Nama | Isi | Wajib |
|---|---|---|
| `DATABASE_URL` | Terisi otomatis dari langkah 5 | ✅ |
| `AUTH_SECRET` | String acak minimal 32 karakter. Ketik bebas 40+ huruf/angka, atau jalankan `openssl rand -base64 48` | ✅ |
| `ADMIN_EMAILS` | Gmail admin, misalnya `kamu@gmail.com` (pisahkan dengan koma bila lebih dari satu) | ✅ |
| `GEMINI_API_KEY` | Kunci dari langkah 1A | salah satu AI |
| `OPENAI_API_KEY` | Kunci dari langkah 1B | salah satu AI |
| `AI_PROVIDER` | `gemini` atau `openai`. Hanya perlu diisi kalau **kedua** kunci diisi dan ingin memaksa salah satunya | opsional |
| `GEMINI_MODEL` | Default `gemini-2.5-flash` | opsional |
| `OPENAI_MODEL` | Default `gpt-5-mini` (bisa diganti `gpt-5`, `gpt-4.1-mini`, dll.) | opsional |
| `UNSPLASH_ACCESS_KEY` | Access Key dari langkah 1C. Tanpa kunci foto, slide memakai ilustrasi dan pengguna tetap bisa unggah foto sendiri | disarankan |
| `PEXELS_API_KEY` | Hanya jika kamu sudah punya kunci Pexels (alternatif Unsplash) | opsional |
| `PHOTO_PROVIDER` | `unsplash` atau `pexels`. Hanya perlu diisi kalau **kedua** kunci foto diisi | opsional |
| `AI_DAILY_LIMIT` | Batas permintaan AI per akun per hari, misalnya `30` (bisa diubah dari admin) | opsional |

> ⚠️ **Jangan mengganti `AUTH_SECRET`** setelah situs dipakai, karena semua pengguna akan ter-logout.
> Variabel yang hanya dicentang *Production* tidak berlaku di link *Preview*, sehingga login di Preview akan gagal.
> Kalau `GEMINI_API_KEY` dan `OPENAI_API_KEY` sama-sama kosong, aplikasi tetap jalan dalam **mode template** (tanpa AI).

### Langkah 7: Deploy ulang
Buka **Deployments**, klik **⋯** pada deployment teratas, lalu **Redeploy**. Tunggu sampai statusnya **Ready**.
Setiap kali mengubah Environment Variables, lakukan Redeploy lagi.

### Langkah 8: Coba
1. Buka alamat situs, lalu **Daftar** memakai Gmail yang ada di `ADMIN_EMAILS`.
2. Tulis topik, misalnya *"Strategi pemasaran digital untuk UMKM kuliner"*, lalu klik **Buat Kerangka**.
3. Periksa kerangka, pilih tema, lalu klik **Buat Presentasi**.
4. Di editor:
   1. Klik teks untuk mengubahnya.
   2. Coba **Tulis ulang dengan AI**, ganti tema, dan tambah slide.
   3. Unduh **PDF** dan **PPT**.
5. Klik **Bagikan**, nyalakan link publik, lalu buka `/p/...` di HP.
6. Buka **Admin → Pengaturan** dan pastikan tertulis model AI aktif serta Foto otomatis ✓ Unsplash.

### Langkah 9 (opsional): Domain sendiri, misalnya `slides.produkai.my.id`
1. Di Vercel, buka **Settings → Domains**, ketik `slides.produkai.my.id`, lalu **Add**.
2. Di pengelola DNS, tambahkan **CNAME** `slides` → `cname.vercel-dns.com`.
3. Tunggu sampai statusnya **Valid**. HTTPS aktif otomatis.

### Memperbarui situs nanti
Setiap perubahan di branch `main` (upload ulang file atau *merge pull request*) otomatis di-deploy Vercel dalam 1–2 menit.

---

## Menjalankan di komputer sendiri (opsional)
```bash
npm install
cp .env.example .env   # isi DATABASE_URL, AUTH_SECRET, dan minimal satu API key AI
npm run dev            # http://localhost:3000
```

## Struktur
```
api/                         (11 serverless function — batas paket Hobby: 12)
  auth/                      login, register, logout, me
  documents/                 daftar, buat, ubah, hapus presentasi (+ link publik)
  generate.js                AI: kerangka, isi slide, tulis ulang slide (Gemini/OpenAI, cadangan: template)
  images.js                  cari foto Unsplash/Pexels + proxy gambar untuk ekspor PPT
  public.js                  data presentasi publik untuk /p/<slug>
  site.js                    catat kunjungan + pengaturan publik (pengumuman)
  admin.js                   API dashboard admin
lib/                         db (skema otomatis), auth, http, ai (prompt & normalisasi), settings, themes (validasi data)
public/
  index.html                 beranda + galeri 15 tema
  create.html  (/buat)       wizard: prompt → kerangka → tema
  editor.html                editor slide interaktif
  app.html                   "Presentasi Saya"
  view.html    (/p/<slug>)   tampilan publik
  admin.html                 dashboard admin
  assets/js/themes.js        15 tema + 12 jenis slide + render (dipakai editor, PDF, publik, admin)
  assets/js/pptx.js          pembuat PowerPoint (geometri sama dengan slide web)
  assets/css/slides.css      gaya slide & tema
```

## Batasan yang perlu diketahui
- Maksimal **40 slide** dan **±3,8 MB** per presentasi. Foto Unsplash/Pexels hanya disimpan sebagai link sehingga tidak memakan kuota, sedangkan foto unggahan disimpan di database (dikompres otomatis).
- AI membutuhkan 10–40 detik untuk membuat seluruh slide. Batas waktu function sudah diatur 60 detik di `vercel.json`.
- Kuota gratis Gemini dan Unsplash (50 pencarian/jam saat Demo) terbatas. Kuota per akun bisa diatur dari **Admin → Pengaturan** atau per pengguna.
- Font di PPT memakai font tema. Di Google Slides tampilannya identik. Di PowerPoint, pasang font temanya dari Google Fonts (gratis) supaya identik.
- PDF dibuat lewat dialog cetak browser. Pilih **Simpan sebagai PDF** dan aktifkan **Grafis latar belakang** bila ada.

## Keamanan & privasi
- Password di-hash (bcrypt). Sesi memakai cookie HttpOnly. Ada perlindungan CSRF dan pembatasan percobaan login.
- API key hanya ada di server (Environment Variables) dan tidak pernah dikirim ke browser.
- Data dibersihkan server: jenis slide divalidasi, dan gambar hanya diterima dari `images.unsplash.com`, `images.pexels.com`, atau unggahan `data:image/*`.
- Hanya teks topik/catatan yang dikirim ke AI. Foto unggahan tidak dikirim.
- Presentasi hanya bisa dilihat pemiliknya, kecuali pemilik menyalakan link publik. Halaman publik diberi `noindex`.

## Masalah umum
| Gejala | Solusi |
|---|---|
| Tidak bisa login / error 500 | Cek `DATABASE_URL` & `AUTH_SECRET`, lalu Redeploy. |
| Login di link Preview gagal | Variabel belum dicentang untuk **Preview**. |
| Selalu "mode template" | API key AI belum diisi atau salah, saldo OpenAI habis, atau AI dimatikan di **Admin → Pengaturan**. Lihat **Admin → Aktivitas** untuk pesan error-nya. |
| Foto tidak muncul otomatis | `UNSPLASH_ACCESS_KEY` belum diisi (lalu Redeploy), atau kuota per jam habis. Tunggu sejam, ajukan **Production** di Unsplash, atau unggah foto sendiri. |
| PPT gagal diunduh | Muat ulang halaman. Pastikan browser tidak memblokir unduhan. |
| Menu Admin tidak muncul | Cek `ADMIN_EMAILS` (huruf kecil), Redeploy, lalu keluar dan masuk lagi. |
