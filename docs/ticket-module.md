# Modul Tiket — Catatan Sesi 2026-12-16/17
Status: BERJALAN · Service: backend · Diperbarui: 2026-12-17 04:00

## Sedang dikerjakan

Modul tiket selesai diimplementasi dan terverifikasi. Sesi ini:
- `GET /tickets/admin` ditambah (admin list semua tiket, filter: status, eventClassId, userId, code)
- `PATCH /events/admin/classes/:classId` dan `DELETE` — dihapus `:eventId` dari URL, cukup `:classId`
- **Kolom `quantity` di-drop dari tabel `tickets`** — sekarang 1 kode = 1 tiket
  - Data lama (4 tiket quantity=3) di-split jadi 6 tiket individual sebelum drop kolom
  - `POST /tickets` sekarang return `{ tickets: [...] }` (array), bukan `{ ticket: {...} }`

**DB `tiket_test` masih ada** — belum di-drop. Hapus manual bila tidak
dibutuhkan lagi: `DROP DATABASE tiket_test;`

## Status terakhir (apa yang sudah terbukti / sudah deploy)

Semua fitur sudah diuji manual:
- EventClass CRUD (create, list, update, delete) ✅
- Ticket purchase — N kode untuk N tiket (tested: quantity=3 → 3 tiket) ✅
- Ticket verify (scan kode per tiket) ✅
- `GET /tickets/admin` — list semua tiket dengan filter ✅
- `PATCH/DELETE /events/admin/classes/:classId` — path baru (tanpa `:eventId`) ✅
- Cascade: cancel event → ticket EXPIRED, delete event → class+ticket terhapus ✅
- Migration: `drop_ticket_quantity` applied ✅

## Keputusan penting

1. `Event.ticketPrice` dihapus total dari Prisma schema — migration manual
2. `benefits` disimpan sebagai JSON array di kolom `benefits JSON NOT NULL`
3. `image` per class — upload via `parseClassImage` (multipart), field name = `image`
4. Purchase: `quantity` maks 10 per transaksi, generate N kode berbeda (1 kode = 1 tiket)
5. Ticket code: 8 char dari set bebas ambiguitas `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`
6. `PATCH/DELETE /events/admin/classes/:classId` tanpa `:eventId` — cukup classId karena unique
7. Migration `drop_ticket_quantity` dibuat manual di `prisma/migrations/20261217000000_drop_ticket_quantity/`

## Langkah berikutnya

- [ ] Hapus DB test: `DROP DATABASE tiket_test;`
- [ ] Payment gateway (Phase B — deferred)
- [ ] Entry log table (Phase B — deferred, untuk riwayat scan)
- [ ] Frontend: admin UI untuk manage kelas tiket
- [ ] Frontend: user UI untuk beli & lihat tiket

## Jangan lakukan (jebakan yang sudah ditemukan)

- `prisma migrate dev` di Prisma 6 non-interactive (terminal/CI) tidak bisa
  handle migration yang drop kolom dengan data. Solusi: `db push` + manual
  insert ke `_prisma_migrations` + buat migration file manual.
- Jangan commit migration file tanpa cek `migrate status` dulu.
- `EventClass.image` field — multipart upload menggunakan `parseClassImage`
  di `event.routes.js`, field name = `image` (bukan `imageFile`).
- `quantity` sudah di-drop dari DB — Prisma client sudah di-regenerate.
  Kalau server masih jalan saat `prisma generate`, EPERM error — stop server dulu.
