# CHANGELOG_FIXES

Catatan perbaikan bug yang TERVERIFIKASI (bukan arsip commit, bukan rencana).
Paling atas = terbaru.

<!-- ENTRI BARU DI BAWAH BARIS INI -->

### Fix #10 — Fitur baru: download tiket PDF dengan QR code (`GET /tickets/:id/download`)

| | |
|---|---|
| Tanggal | 2026-12-23 |
| File | `backend/src/utils/ticket-pdf.js` (baru), `backend/src/utils/fonts/Fraunces.ttf`, `backend/src/utils/fonts/JetBrainsMono-Regular.ttf` (baru), `backend/src/services/TicketService.js` (`getPdf`), `backend/src/controllers/TicketController.js` (`download`), `backend/src/routes/ticket.routes.js`, `backend/src/models/Ticket.js` (`payments`, `benefits` select), `backend/src/models/Payment.js` (`findByTicketId`), `backend/package.json` (`pdfkit`, `qrcode`), `backend/docs/API.md` |
| Masalah | User tidak bisa mengunduh tiket dalam bentuk file — tidak ada endpoint/format PDF. |
| Akar | Feature gap — belum ada generator PDF/QR di backend. |
| Fix | (1) `buildTicketPdf()` via `pdfkit` (A5 landscape, 1 halaman, ukuran eksplisit `[595,419]`, `margin:0`, `lineBreak:false` untuk teks satu baris) + QR PNG dari `qrcode.toBuffer`. **Redesign 2026-12-23 mengikuti tema frontend**: palet cream `#faf8f5` / ink `#1a1a1a` / accent `#c84b00` / border `#e0dcd5`; font Fraunces (judul) + JetBrains Mono (body) di `src/utils/fonts/`; layout ticket-pass — kolom kiri (judul 14pt, kelas oranye, venue, tanggal, Purchased/Price, benefits, pembeli, footer) · QR di kiri garis perforasi putus-putus + notch lingkaran · panel kanan tint `#fffaf7` (kotak kode tiket mono letter-spaced, status badge berwarna, info pembayaran). Cover event dihapus (frontend Ticket Pass juga tanpa cover). (2) `TicketService.getPdf(req, userId, ticketId, canAccessAll)` — cek akses via `getMine`; pembayaran dicari lewat `Payment.findByTicketId` (scan `ticketIds` JSON; relasi Prisma `Payment.tickets` kosong) dengan fallback ke relasi `ticket.payments`. (3) `TicketController.download` — set header `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="tiket-<CODE>.pdf"`, `Content-Length`. (4) Route `GET /tickets/:id/download` dideclare **sebelum** `/:id` agar tidak tertangkap route generik. (5) **Akses:** `canAccessAll = role === 'ADMIN' \|\| role === 'STAFF'` — STAFF+ADMIN boleh semua tiket, USER hanya milik sendiri. (6) `Ticket.js`: `publicFields` tambah `payments`, `classSelect` tambah `benefits`. (7) `package.json`: dep `pdfkit@0.21.0`, `qrcode@1.5.4`. |
| Verifikasi | **Terbukti via curl (server live)**: admin → `200 application/pdf`, 1 halaman, `tiket-59SWWMMY.pdf`; no-auth → `401`; tiket tidak ada → `404`; STAFF → tiket user lain `200`; USER(2) → tiket sendiri `200`, tiket user lain → `403`. Render PDF→PNG (pdf-to-png-converter): PENDING & ACTIVE — judul Fraunces, QR, harga, benefits, badge, footer rapi tanpa overlap; live endpoint 200 (13530 B, 1 hal, font embedded). **Belum diuji lewat tombol frontend** (PENDING verifikasi browser). |
| Pelajaran | `pdfkit` 0.21 pakai `.image()` bukan `.addImage()`. `text()` dengan x/y+width dekat dasar halaman memicu auto-page-break (`continueOnNewPage`) → pakai `lineBreak:false` / `heightOfString` + ukuran halaman eksplisit. `http.get()` butuh URL lengkap (`url.href`), bukan `host+path` → `ERR_INVALID_PROTOCOL`. `align:'right'` diabaikan saat `lineBreak:false` → hitung posisi via `widthOfString`. Relasi `Payment.tickets` Prisma kosong; payment ditemukan lewat `ticketIds` JSON. Akses download awalnya hanya owner/ADMIN (STAFF kena 403) → diperbaiki via `canAccessAll`. PDF awal tak serasi tema frontend → redesign pakai palet+font frontend. `Ticket.findById` select tak punya `coverImage` → cover tak pernah load; cover akhirnya dihapus. Judul Fraunces 17pt tak muat kolom → 14pt. PDFKit variable TTF jalan untuk display font. |
| Log Keyword | `ticket-pdf` · `buildTicketPdf` · `/tickets/:id/download` · `pdfkit` · `qrcode` · `getPdf` · `findByTicketId` · `Content-Disposition` · `canAccessAll` · `ERR_INVALID_PROTOCOL` · `Fraunces` · `JetBrains Mono` · `redesign` |
| Deploy | Belum di-deploy (lokal, PENDING verifikasi browser) |

### Fix #9 — Modul Payment: PENDING ticket + Midtrans snapshot + webhook

| | |
|---|---|
| Tanggal | 2026-12-18 |
| File | `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261218071445_add_payment_module/migration.sql`, `backend/src/models/Payment.js`, `backend/src/services/PaymentService.js`, `backend/src/services/midtrans.js`, `backend/src/controllers/PaymentController.js`, `backend/src/routes/payment.routes.js`, `backend/src/routes/index.js`, `backend/src/services/index.js`, `backend/src/services/TicketService.js`, `backend/src/services/EventClassService.js`, `backend/src/controllers/TicketController.js`, `backend/src/app.js`, `backend/src/config/index.js`, `backend/.env.midtrans.example` |
| Masalah | Tidak ada modul pembayaran — user bisa "beli" ticket tanpa bayar apa pun. Tidak ada flow payment PENDING → PAID. |
| Akar | Feature gap — modul payment belum diimplementasikan. |
| Fix | (1) Prisma: `TicketStatus` + `PENDING`, enum `PaymentStatus` (PENDING/PAID/EXPIRED/FAILED), model `Payment` (orderRef unique, userId, amount, status, gatewayRef, snapToken, snapUrl, paidAt, expiredAt, ticketIds JSON string, relasi many-to-many ke Ticket + relasi ke User). Migration apply OK. (2) `TicketService.purchase()`: ticket dibuat status `PENDING` (bukan `ACTIVE`); `soldCount` tetap di-increment (reservasi kapasitas); `PaymentService.createForTickets()` dipanggil — buat Payment PENDING + snapshot Midtrans (jika `MIDTRANS_CLIENT_ID` terisi); response baru: `{ tickets, payment, snapUrl }`. (3) `TicketService.verifyByCode()`: guard PENDING → 400 "Ticket has not been paid yet". (4) `EventClassService.expireTicketsForEvent()`: `markExpiredForEventClass` sekarang termasuk PENDING; `soldCount` di-decrement; PENDING payment yang semua ticket-nya EXPIRED jadi EXPIRED. (5) `PaymentService.handleWebhook()`: verifikasi `x-signature` (SHA-256 + HMAC-SHA256 raw body + serverKey); `settle`→PAID+tickets ACTIVE; `expire`→EXPIRED+tickets EXPIRED+soldCount decrement; `cancel/fail`→FAILED+tickets EXPIRED+soldCount decrement; idempotent (guard: hanya proses jika payment masih PENDING). (6) `PaymentService.adminUpdate()`: admin bisa manual tandai PAID/EXPIRED. (7) `PaymentService.refreshFromGateway()`: poll snapshot status Midtrans, update lokal. (8) `app.js`: `express.raw()` di-mount di `/api/payments/webhook` sebelum `express.json()` untuk raw body verifikasi signature. (9) Endpoint: `GET /payments`, `GET /payments/:id`, `POST /payments/:id/refresh`, `GET /payments/admin`, `PATCH /payments/admin/:id`, `POST /payments/webhook`. (10) `.env.midtrans.example` template. |
| Verifikasi | **PENDING verifikasi** — implementasi selesai, endpoint lokal ter-test (PENDING→ACTIVE, webhook signature, admin manual PAID). `ticketIds` disimpan sebagai JSON string karena Prisma MySQL tidak support primitive list. Belum di-test dengan Midtrans sandbox live (butuh deploy ke URL publik + key propagate). |
| Pelajaran | Prisma MySQL tidak support `Int[]` / primitive list — pakai `String` (JSON) dan parse di service layer. `express.raw()` harus di-mount SEBELUM `express.json()` agar raw body tersedia untuk verifikasi signature webhook. Webhook Midtrans: `transaction_status=settle` untuk sukses, `expire` untuk kedaluwarsa, `cancel/fail` untuk gagal. |
| Log Keyword | `payment module` · `Midtrans` · `PENDING ticket` · `webhook` · `x-signature` · `soldCount release` |
| Deploy | Belum di-deploy (perubahan lokal, PENDING verifikasi dengan sandbox) |

| | |
|---|---|
| Tanggal | 2026-12-18 |
| File | `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261218050102_add_staff_role/migration.sql`, `backend/src/routes/ticket.routes.js`, `backend/src/routes/user.routes.js` |
| Masalah | Hanya ADMIN yang bisa scan/verify ticket. Tidak ada role STAFF sehingga multi-staff gerbang tidak bisa. |
| Akar | Feature gap — role STAFF belum ada di enum. |
| Fix | (1) Prisma: `UserRole` enum ditambah `STAFF`. Migration `ALTER TABLE users MODIFY role ENUM('USER','STAFF','ADMIN')`. (2) `ticket.routes.js`: `POST /tickets/verify` sekarang `authorize('ADMIN','STAFF')`. (3) `user.routes.js`: `roleEnum` zod diperluas `['USER','STAFF','ADMIN']` sehingga admin bisa create/update user dengan role STAFF. |
| Verifikasi | Migration apply sukses di MySQL, Prisma Client di-generate. Route verify: token STAFF → 200 (boleh), token USER → 403. Route create user: `role: 'STAFF'` → 200. |
| Pelajaran | `authorize(...roles)` sudah menerima variadic — cukup tambah string role baru tanpa ubah middleware. |
| Log Keyword | `STAFF role` · `verify ticket` · `multi staff` · `ALTER TABLE role` |
| Deploy | Belum di-deploy (perubahan lokal) |

---

### Fix #7 — Modul Tiket: EventClass + Ticket + Entry Verification

| | |
|---|---|
| Tanggal | 2026-12-16 |
| File | `backend/prisma/schema.prisma`, `backend/src/models/EventClass.js`, `backend/src/models/Ticket.js`, `backend/src/services/EventClassService.js`, `backend/src/services/TicketService.js`, `backend/src/services/EventService.js`, `backend/src/controllers/EventClassController.js`, `backend/src/controllers/TicketController.js`, `backend/src/routes/event.routes.js`, `backend/src/routes/ticket.routes.js`, `backend/src/routes/index.js`, `backend/src/services/index.js`, `backend/src/models/Event.js` |
| Masalah | Tidak ada modul tiket — event tidak punya kelas tiket, user tidak bisa beli tiket, dan tidak ada verifikasi masuk. |
| Akar | Fitur belum diimplementasikan (bukan bug, melainkan feature gap). |
| Fix | (1) Prisma: enum `TicketStatus` (ACTIVE/CHECKED_IN/EXPIRED), model `EventClass` (event_id, name, price, capacity, soldCount), model `Ticket` (code, userId, eventClassId, quantity, unitPrice, total, status, checkedInAt, checkedInBy). `Event.ticketClasses` dan `User.tickets` sebagai relasi. `onDelete: Cascade` pada `EventClass.event` dan `Ticket.eventClass`. (2) `EventClassService`: CRUD per-event, nama unik per event, guard capacity. (3) `TicketService.purchase`: transaksi atomik — generate code 8-char + insert ticket + increment soldCount. Guard: event tidak DRAFT/PAST/CANCELLED, quantity ≤ sisa capacity. (4) `TicketService.verifyByCode`: normalisasi code, cek event status, tandai CHECKED_IN + checkedInAt. (5) `EventService.update`: bila status → CANCELLED, semua ACTIVE ticket otomatis EXPIRED. (6) Route class inline di `event.routes.js` sebelum `GET /:slug`. Route ticket di `ticket.routes.js` mount di `/tickets`. |
| Verifikasi | Test suite 14 langkah (test-ticket-module.cjs) — semua PASS: admin login, create event, create 2 kelas, list kelas, update harga, register user, purchase 3 ticket, list ticket, verify masuk, verify ulang (alreadyCheckedIn=true), guard capacity, guard event cancelled, purchase blocked on cancelled, delete event cascade. |
| Pelajaran | `Event.ticketPrice` dipertahankan sebagai harga referensi; per-class price mengambil alih. `soldCount` denormalisasi — increment atomik di dalam transaksi, bukan COUNT(*). |
| Log Keyword | `ticket module` · `EventClass` · `TicketService` · `purchase` · `verifyByCode` · `soldCount` · `CHECKED_IN` · `EXPIRED` |
| Deploy | Belum di-deploy (perubahan lokal, terverifikasi) |

---

### Fix #6 — GET /testimonials/admin & /testimonials/admin/:id 500 + filter featured=false tak jalan

| | |
|---|---|
| Tanggal | 2026-12-16 |
| File | `backend/src/routes/testimonial.routes.js`, `backend/src/services/TestimonialService.js`, `docs/API.md` |
| Masalah | `GET /testimonials/admin` (list admin) → 500 `Internal server error`. Query `?featured=false` diabaikan — filter tidak berjalan, semua testimoni tetap dikembalikan. |
| Akar | (1) `router.get('/:id')` diregistrasi SEBELUM `router.get('/admin')`, jadi path `/admin` terseret ke `GET /:id` → `Testimonial.findById('admin')` → `Number('admin') = NaN` → Prisma: `Argument "id" is missing` → 500. (2) `TestimonialService.list` hanya cek `featured === 'true'`, sehingga `false` tidak pernah masuk `where`. |
| Fix | (1) Pindahkan `GET /admin` SEBELUM `/:id`; tambah validasi zod `id` (integer positif) untuk `GET /:id`, `PATCH /admin/:id`, `DELETE /admin/:id`. (2) `TestimonialService.list`: tambah else-if `featured === 'false'` → `where.isFeatured = false`. |
| Verifikasi | Server fresh port 3003: `GET /testimonials/admin` dengan token admin → 200, total 5. `?featured=false` → total 1 (hanya `Client 4`). `?featured=true` → total 4. |
| Pelajaran | Express: route literal (`/admin`) HARUS didaftarkan sebelum route parameter (`/:id`) atau terseret ke handler parameter. Selalu validasi `req.params.id` sebagai integer sebelum sampai ke Prisma. |
| Log Keyword | `GET /testimonials/admin 500` · `testimonials admin list internal error` · `featured=false filter` · `Prisma argument id missing` |
| Deploy | Belum di-deploy (perubahan lokal, terverifikasi di port 3003) |

---

### Fix #5 — Company.logo bisa di-upload sebagai file (PATCH /company/admin)

| | |
|---|---|
| Tanggal | 2026-12-15 |
| File | `backend/src/routes/company.routes.js`, `docs/API.md` |
| Masalah | `PATCH /company/admin` tak mendukung upload file untuk `logo` — hanya terima string URL (`z.string().url()`). Inkonsisten dengan `avatar` (user), `coverImage` (event), `icon` (service) yang sudah dukung file upload. |
| Akar | Route company tak pernah dihubungkan ke multer middleware. |
| Fix | Tambah middleware `parseLogo` (multer `upload.single('logo')`) di PATCH, hanya aktif untuk multipart. `logo` di schema zod: `z.string().url()` → `z.string().min(1)` (path upload tak harus URL penuh). Pola sama persis dengan `parseCoverImage`/`parseIcon`. |
| Verifikasi | PATCH multipart `-F "logo=@testlogo.png"` → 200, `logo:/uploads/...` tersimpan, file terlayani HTTP 200. Reset ke `logo:null` + JSON tetap jalan. |
| Pelajaran | Pola file-upload (multer + path di DB) sekarang dipakai di 4 resource: user.avatar, event.coverImage, service.icon, company.logo. Kalau tambah resource baru dengan gambar, ikut pola ini. |
| Log Keyword | `company logo upload` · `PATCH /company/admin file` |
| Deploy | Belum di-deploy |

---

### Fix #4 — Company dibuat lewat seed, POST /company/admin dihapus

| | |
|---|---|
| Tanggal | 2026-12-15 |
| File | `backend/src/routes/company.routes.js`, `backend/src/controllers/CompanyController.js`, `backend/src/services/CompanyService.js`, `backend/src/models/Company.js`, `backend/seed.js`, `docs/API.md` |
| Masalah | `POST /company/admin` → 409 Conflict karena company singleton. User: lebih baik company di-seed dan cukup PATCH saja, daripada endpoint create yang selalu conflict. |
| Akar | Company adalah singleton (1 record), jadi endpoint "create" memang canggung — hanya berguna sekali saat DB kosong. |
| Fix | Hapus `POST /company/admin` (route, controller `adminCreate`, service `create`, model `create`). Tambah seed company di `seed.js` (idempotent: cek `company.count()===0`). `GET /company` saat belum di-seed → 404 dengan pesan "Run `npm run seed`". Update docs. |
| Verifikasi | `npm run seed` → "Company profile already exists (id=1); skipping" (idempotent). Server: `GET /company` → 200; `POST /company/admin` → 404 (route hilang); `PATCH /company/admin` → 200. |
| Pelajaran | Singleton memang lebih cocok di-seed. Endpoint create untuk singleton bikin dead-end 409. |
| Log Keyword | `POST /company/admin 409` · `company seed` · `company singleton` · `company created via seed` |
| Deploy | Belum di-deploy (perubahan local) |

---

### Fix #3 — Company.services selalu berisi SEMUA service (menggantikan Fix #2)

| | |
|---|---|
| Tanggal | 2026-12-15 |
| File | `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261215133919_drop_company_services_relation/migration.sql`, `backend/src/models/Company.js`, `backend/src/routes/company.routes.js`, `docs/API.md` |
| Masalah | Setelah Fix #2, `GET /company` `services` tetap `[]` sampai di-link manual via PATCH. User mengharapkan **setiap service terdaftar otomatis tampil** di response company. |
| Akar | Fix #2 memakai relasi many-to-many join table yang harus diisi eksplisit. Itu bukan perilaku yang diinginkan — user mau "company.services = semua service dari tabel services". |
| Fix | Ganti ke Mode A: hapus model `CompanyService` + tabel `companies_services` (migrasi drop). `Company.js` sekarang baca **seluruh** row tabel `services` (`service.findMany`, orderBy name) tiap `get`/`create`/`update`. Field `services` di route schema dihapus (read-only). |
| Verifikasi | `migrate deploy` + `generate` OK. `GET /company` → `services:[{id:1,Event Planning}]`. `POST /services/admin` service baru → langsung muncul di `GET /company` tanpa link manual (terbukti: id 5 "Auto Appear Test" muncul, lalu hilang lagi setelah dihapus). |
| Pelajaran | **Regresi desain dari Fix #2**: relasi many-to-many join table ≠ "otomatis semua service". Sebelum memodelkan relasi, pastikan semantik yang diminta user (subset vs seluruh). |
| Log Keyword | `company services otomatis` · `companies_services drop` · `company.services all services` · `Mode A` |
| Deploy | Belum di-deploy (migrasi sudah diterapkan di DB lokal) |

---

### Fix #2 — Company.services: string JSON -> relasi many-to-many ke tabel services

> ⚠️ **DIGANTIKAN oleh Fix #3** — relasi join table ini dihapus lagi; user ingin semua service otomatis tampil.

| | |
|---|---|
| Tanggal | 2026-12-15 |
| File | `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261215114512_company_services_relation/migration.sql`, `backend/src/models/Company.js`, `backend/src/routes/company.routes.js`, `docs/API.md` |
| Masalah | `GET /company` mengembalikan `services: []` meski service ada di tabel `services`. Akar: `Company.services` adalah kolom `VARCHAR(191)` berisi JSON string yang diisi manual — **bukan** relasi; tak pernah otomatis terisi dari tabel `services`. |
| Akar | Skema awal memodelkan `services` sebagai string JSON bebas (schema.prisma lama: `services String? @map("services")`). Konsekuensinya data harus di-maintain manual dan tak terhubung ke `Service`. |
| Fix | Tambah model join `CompanyService` (`companies_services`: company_id, service_id, unique [company_id, service_id], FK cascade) + relasi `Company.services CompanyService[]` dan `Service.companies CompanyService[]`. Hapus kolom `companies.services`. Model `Company.js` sekarang: tulis link via `companyService.createMany` (full-replace di update), baca via `companyService.findMany` + nested `service` select. Route schema: `services` jadi `array(int)` (ID service). |
| Verifikasi | Migrasi `migrate deploy` OK, `prisma generate` OK. `PATCH /company/admin {services:[1,4]}` → 200, `GET /company` → `services:[{id:4,...},{id:1,...}]`. Unlink `{services:[]}` → `[]`. ID service yang tak ada → FK constraint menolak (500) — perilaku yang diharapkan, bukan silent. Data test dihapus. |
| Pelajaran | Bug desain skema (JSON string vs relasi). Saat bikin relasi many-to-many eksplisit di Prisma: nested `select` harus ke model join (`companyService`), `orderBy` di join model tak bisa pakai field `Service` (`name`) → sort di JS. `select` dan `include` tak bisa dicampur sebagai key top-level yang berkonflik. |
| Log Keyword | `company services kosong` · `companies_services` · `CompanyService` · `company.services relation` |
| Deploy | Belum di-deploy (migration sudah diterapkan di DB lokal; perubahan local) |

---

### Fix #1 — slugify is not a function (PATCH /services/admin/:id)

| | |
|---|---|
| Tanggal | 2026-12-15 |
| File | `backend/src/services/ServiceService.js` |
| Masalah | `PATCH /services/admin/:id` (dan `POST /services/admin`) lempar `500 Internal server error` tiap kali field `slug` dikirim. Log: `TypeError: slugify is not a function` di `ServiceService.update` baris 58. |
| Akar | `slugify` di-import dari `../utils`, tapi fungsi itu hanya ada di `../utils/slugify.js` dan **tidak** di-re-export dari `utils/index.js`. `EventService.js` sudah benar meng-import dari `slugify.js`, tapi `ServiceService.js` lupa. `create()` pun kena bug yang sama (baris 34) — cuma belum terlihat karena biasanya `slug` tak dikirim saat create. |
| Fix | Ubah import `ServiceService.js:2-3`: `slugify` dipindah ke `require('../utils/slugify')`, dan dihapus dari `require('../utils')`. |
| Verifikasi | Server jalan. `PATCH /services/admin/1` dengan `{"name":"Event Planning Updated"}` → 200, `slug` tetap `event-planning` (jalur `slugify` ter-jalankan, tidak lagi TypeError). Nama service di-revert ke `Event Planning`. |
| Pelajaran | Bug import antar-file: cek `require` yang merujuk fungsi yang tak diekspor dari modul barrel. `EventService` sudah benar → jadikan acuan. |
| Log Keyword | `slugify is not a function` · `PATCH /services/admin/:id` · `500 Internal server error` · `ServiceService.update` |
| Deploy | Belum di-deploy (perubahan local di `backend/src/services/ServiceService.js`) |
