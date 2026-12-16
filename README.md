# BAPENDA DELI SERDANG — Smart Assistant

Aplikasi web full-stack **Smart Assistant** berbasis **Next.js App Router + Google Gemini API + File-Based Knowledge Base (JSON & Markdown)** untuk mendukung tugas kedinasan ASN serta menyediakan layanan informasi publik Badan Pendapatan Daerah Kabupaten Deli Serdang.

> **Tanpa Database Eksternal:** Aplikasi ini tidak menggunakan Supabase, Firebase, MongoDB, PostgreSQL, SQLite, atau Pinecone. Seluruh pengetahuan disimpan dalam folder `knowledge-base/` dan dikompilasi secara lokal menjadi `src/generated/kb-index.json` melalui Git workflow.

---

## 1. Arsitektur Aplikasi

Aplikasi dipisahkan menjadi 4 komponen utama:

1. **Chat Engine (`lib/retrieval/rag-engine.ts`, `app/api/chat/route.ts`, `components/chat/`)**
   - Validasi input pertanyaan & batas riwayat percakapan (maksimal 6 giliran terakhir).
   - Penegakan mode akses (`PUBLIC` vs `INTERNAL`) di server.
   - Menghasilkan embedding pertanyaan (`RETRIEVAL_QUERY`) menggunakan `gemini-embedding-001` (768 dimensi).
   - Mengambil maksimal **5 chunk** paling relevan lalu mengirimkannya ke Gemini beserta instruksi anti-halusinasi dan anti-prompt-injection.

2. **Knowledge Engine (`lib/kb/`, `lib/retrieval/similarity.ts`, `lib/access-control/`)**
   - Memuat index JSON `src/generated/kb-index.json` di sisi server.
   - Menghitung **cosine similarity** (TypeScript murni) + lexical overlap untuk akurasi nomor peraturan/pasal.
   - Memfilter dokumen berdasarkan status (`Published` saja) dan hak akses (`PUBLIC` tidak pernah menerima dokumen `INTERNAL`).

3. **Knowledge Management (`app/knowledge-base/`, `app/api/kb/`)**
   - Dashboard inventaris dokumen (`app/knowledge-base/page.tsx`) dengan pencarian, filter kategori/mode, versi, jumlah chunk, dan waktu pembaruan.
   - Halaman detail dokumen (`app/knowledge-base/[id]/page.tsx`) beserta daftar chunk dan metadata lengkap.
   - Halaman status pemrosesan (`app/knowledge-base/status/page.tsx`) khusus ASN/Admin terautentikasi.

4. **Gemini Engine (`lib/gemini/`)**
   - `client.ts`: Konfigurasi SDK `@google/genai` dan normalisasi error API tanpa membocorkan rahasia.
   - `embedding.ts`: Pembuatan embedding `gemini-embedding-001` (`outputDimensionality: 768`) + L2 normalization.
   - `chat.ts` & `system-prompt.ts`: Generasi jawaban terikat sumber resmi (`temperature: 0.15`), membedakan **Fakta Dokumen** dan **Catatan Tambahan**, serta memperlakukan `<document_context>` sebagai data tidak tepercaya.

---

## 2. Struktur Folder

```text
bapenda-smart-assistant/
├── app/
│   ├── api/
│   │   ├── auth/          # login, logout, session (HMAC HttpOnly cookie)
│   │   ├── chat/          # POST /api/chat (RAG Engine)
│   │   ├── health/        # GET /api/health
│   │   └── kb/            # GET documents, documents/[id], status
│   ├── knowledge-base/
│   │   ├── page.tsx       # Dashboard Knowledge Base
│   │   ├── [id]/page.tsx  # Detail dokumen & chunks
│   │   └── status/page.tsx# Status pemrosesan pipeline (ASN/Admin)
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx           # Halaman utama Chatbot
├── components/
│   ├── auth/              # AuthContext & LoginModal
│   ├── chat/              # ChatInterface & safe MarkdownText
│   ├── kb/                # KnowledgeDashboard & AuthGateCard
│   └── layout/            # AppShell & navigasi
├── knowledge-base/
│   ├── manifest.json      # Daftar & metadata resmi seluruh dokumen
│   ├── internal/          # sop/, regulasi/, administrasi/, template/
│   └── public/            # pelayanan/, regulasi/, faq/
├── lib/
│   ├── access-control/    # auth.ts, policy.ts, rate-limit.ts
│   ├── chunking/          # chunker.ts (~700 token, overlap ~100 token)
│   ├── gemini/            # client.ts, embedding.ts, chat.ts, system-prompt.ts
│   ├── kb/                # loader.ts, manifest.ts, validator.ts
│   ├── parsers/           # PDF, DOCX, XLSX, TXT, Markdown, cleaner, OCR offline
│   └── retrieval/         # similarity.ts, rag-engine.ts
├── scripts/
│   ├── extract-documents.ts
│   ├── build-knowledge-base.ts
│   └── validate-knowledge-base.ts
├── src/generated/
│   ├── kb-index.json      # Generated vector index (dibundel saat deploy)
│   └── kb-build-report.json
├── types/                 # TypeScript interfaces (auth, chat, kb)
├── .env.example
├── .vercelignore
├── next.config.ts
├── package.json
└── vercel.json
```

---

## 3. Panduan Instalasi Lokal

### Prasyarat
- **Node.js** >= 20.x (direkomendasikan 22.x)
- **npm** >= 10.x
- **Google Gemini API Key** dari Google AI Studio

### Langkah Instalasi

1. Masuk ke direktori proyek dan instal dependensi:
   ```bash
   cd bapenda-smart-assistant
   npm install
   ```

2. Salin `.env.example` menjadi `.env.local` dan lengkapi nilainya:
   ```bash
   cp .env.example .env.local
   ```
   Isi variabel berikut di `.env.local`:
   - `GEMINI_API_KEY`: API key Google Gemini (jangan gunakan prefix `NEXT_PUBLIC_`).
   - `AUTH_SECRET`: string acak minimal 32 karakter untuk menandatangani cookie sesi.
   - `ADMIN_USERNAME` & `ADMIN_PASSWORD`: kredensial Administrator Knowledge Base.
   - `ASN_USERNAME` & `ASN_PASSWORD`: kredensial ASN untuk mengakses mode `INTERNAL`.

3. Validasi manifest Knowledge Base:
   ```bash
   npm run kb:validate
   ```

4. Bangun index embedding menggunakan `gemini-embedding-001` (768 dimensi):
   ```bash
   npm run kb:build
   ```
   > **Catatan Pengembangan Offline:** Jika Anda ingin menguji struktur aplikasi sebelum memiliki `GEMINI_API_KEY`, tersedia perintah `npm run kb:build:dev` yang membuat vektor hash lokal (`local-hash-dev-fallback`). Untuk produksi dan kualitas pencarian semantik penuh, wajib jalankan `npm run kb:build` dengan `GEMINI_API_KEY` aktif.

5. Jalankan verifikasi tipe, lint, dan build:
   ```bash
   npm run typecheck
   npm run lint
   npm run build
   ```

6. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000`.

---

## 4. Panduan Pengelolaan Dokumen (Knowledge Base)

Pembaruan dokumen dilakukan secara lokal melalui **Git repository** (tidak ada fitur upload runtime karena tidak memakai storage/database eksternal):

1. **Tambahkan atau perbarui file sumber** ke folder yang sesuai:
   - `knowledge-base/public/{pelayanan,regulasi,faq}/` untuk dokumen publik.
   - `knowledge-base/internal/{sop,regulasi,administrasi,template}/` untuk dokumen khusus ASN.
   - Format yang didukung: `.md`, `.txt`, `.pdf`, `.docx`, `.xlsx`.
   - **PDF Hasil Scan (OCR Offline):** Sediakan gambar halaman pada folder `<namafile>.pdf.ocr-pages/*.png` atau pastikan utility `pdftoppm` terpasang, lalu jalankan:
     ```bash
     npm run kb:extract -- --ocr
     ```

2. **Daftarkan atau perbarui metadata pada `knowledge-base/manifest.json`:**
   - Field wajib: `documentId`, `title`, `category`, `accessMode` (`PUBLIC` | `INTERNAL`), `documentNumber`, `version`, `effectiveDate` (`YYYY-MM-DD`), `status` (`Published` | `Draft` | `Archived`), `workUnit`, `format`, `sourcePath`.
   - Hanya dokumen dengan `"status": "Published"` yang akan diindeks ke `src/generated/kb-index.json`.

3. **Bangun ulang dan validasi index secara lokal:**
   ```bash
   npm run kb:build
   npm run kb:validate:strict
   ```

4. **Commit perubahan ke Git dan deploy ulang** ke Vercel.

---

## 5. Panduan Deployment ke Vercel

1. Pastikan `src/generated/kb-index.json` sudah dibangun menggunakan `npm run kb:build` (dengan `GEMINI_API_KEY`) dan di-commit ke Git repository.
2. Hubungkan repository ke proyek **Vercel** (Framework Preset: **Next.js**).
3. Konfigurasikan **Environment Variables** di Vercel Dashboard (Project Settings → Environment Variables):
   - `GEMINI_API_KEY`
   - `GEMINI_CHAT_MODEL` (opsional, default `gemini-2.5-flash`)
   - `GEMINI_EMBEDDING_MODEL` (opsional, default `gemini-embedding-001`)
   - `GEMINI_EMBEDDING_DIMENSIONS` (`768`)
   - `AUTH_SECRET` (wajib minimal 16 karakter, disarankan 32+ karakter acak)
   - `ADMIN_USERNAME`, `ADMIN_PASSWORD`
   - `ASN_USERNAME`, `ASN_PASSWORD`
   - `DEPLOY_PUBLIC_ONLY` (`false` untuk portal gabungan Public + ASN, atau `true` untuk deployment publik murni agar chunk `INTERNAL` diblokir total di server).
4. `.vercelignore` sudah mengecualikan `knowledge-base/internal/`, `scripts/`, dan `.env*.local` sehingga file mentah internal tidak ikut terunggah saat deployment Vercel.
5. `next.config.ts` mengonfigurasi `outputFileTracingIncludes` untuk memastikan `src/generated/**` terbawa oleh serverless functions.
6. Lakukan deploy (`vercel --prod` atau push ke branch utama).

---

## 6. Catatan Keamanan & Keterbatasan Teknis

- **Rate Limiter Per-Instance:** Karena tidak menggunakan Redis atau database eksternal, sliding-window rate limiter (`lib/access-control/rate-limit.ts`) berjalan di memori per instance Node.js serverless.
- **Autentikasi Berbasis Environment Variable:** Akun ASN dan Admin dikelola melalui environment variable (`ASN_USERNAME`/`PASSWORD`, `ADMIN_USERNAME`/`PASSWORD`) dengan sesi cookie `HttpOnly` bertanda tangan HMAC-SHA256.
- **PDF Scan OCR:** OCR offline menggunakan `tesseract.js` membutuhkan gambar halaman (`.ocr-pages/*.png`) atau `pdftoppm` (Poppler) pada mesin lokal saat menjalankan `npm run kb:extract -- --ocr` / `npm run kb:build -- --ocr`.
