# Modul Tiket — Catatan Perubahan Endpoint

Sesi: 2026-12-16 s.d. 2026-12-17 · Status: belum commit

## Perubahan endpoint dari awal branch tiket

### Endpoint yang berubah (response/request format berubah)

| Endpoint | Perubahan |
|---|---|
| `GET /events` | Response: `ticketPrice` dihapus, `ticketClasses[]` ditambahkan (include `location`, `benefits`, `price`, `capacity`, `image`, `soldCount` per kelas) |
| `GET /events/:slug` | Same pattern |
| `GET /admin/events` | Same pattern |
| `GET /admin/events/:id` | Same pattern |
| `POST /admin/events` | Request: field `ticketPrice` tidak diterima lagi. Response: `ticketPrice` tidak ada, `ticketClasses: []` ada |
| `PATCH /admin/events/:id` | Request: field `ticketPrice` tidak diterima lagi. Response: same pattern |
| `DELETE /admin/events/:id` | Behavior: sekarang cascade — semua `EventClass` + `Ticket` untuk event ini ikut terhapus otomatis |

### Endpoint baru

| Endpoint | Role | Fungsi |
|---|---|---|
| `GET /events/:id/classes` | Publik | Daftar kelas tiket untuk event |
| `POST /events/admin/:eventId/classes` | ADMIN | Buat kelas (menerima multipart: `image` file, atau JSON: `benefits[]`, `location`, `image` URL) |
| `PATCH /events/admin/classes/:classId` | ADMIN | Update kelas (partial, support multipart image) — cukup `classId`, tidak perlu `eventId` |
| `DELETE /events/admin/classes/:classId` | ADMIN | Hapus kelas + cascade expire tiketnya — cukup `classId` |
| `POST /tickets` | USER+ | Beli tiket. `quantity` N → response berisi **array N tiket**, masing-masing 1 kode unik |
| `GET /tickets` | USER+ | Daftar tiket sendiri |
| `GET /tickets/:id` | Owner/ADMIN | Detail satu tiket |
| `GET /tickets/admin` | ADMIN | Daftar semua tiket (global), filter: `status`, `eventClassId`, `userId`, `code` + paginasi |
| `POST /tickets/verify` | ADMIN | Scan kode masuk event |

### Tidak berubah

Semua endpoint lain: `auth`, `users`, `services`, `company`, `testimonials`, `faq`, `contact`, `upload`, `health` — semuanya tetap sama.

## Schema (Prisma)

Field baru di `EventClass`:

| Field | Tipe | Keterangan |
|---|---|---|
| `location` | `String?` | Lokasi/venue spesifik per kelas |
| `benefits` | `Json` (array string) | Daftar benefit, default `[]` |
| `image` | `String?` | URL upload gambar (via multipart atau string URL) |

Field dihapus:
- `Event.ticketPrice` — di-drop dari schema + DB
- `Ticket.quantity` — di-drop dari schema + DB. Data lama (quantity > 1) di-split jadi tiket individual sebelum drop. Sekarang 1 kode = 1 tiket.

## Alur modul

```
Admin buat event
        │
        ▼
Admin buat kelas tiket (EventClass) per event
   - tiap kelas punya: nama, harga, kapasitas, lokasi, benefit, gambar
   - nama unik per event
        │
        ▼
Event status = UPCOMING
        │
        ▼
User (terdaftar) beli tiket
   POST /tickets { eventClassId, quantity }
   - sistem cek: event bukan DRAFT/PAST/CANCELLED
   - sistem cek: quantity ≤ sisa kapasitas
   - snapshot harga: unitPrice = harga kelas saat beli
   - N kode unik di-generate (1 kode per tiket, quantity selalu 1 per tiket)
   - soldCount kelas di-increment N
   - response: array N objek tiket
        │
        ▼
User melihat tiketnya
   GET /tickets → daftar (filter: eventClassId, status)
   GET /tickets/:id → detail
        │
        ▼
Hari-H event: staff scan kode
   POST /tickets/verify { code }
   - hanya event UPCOMING/ONGOING
   - ACTIVE → CHECKED_IN (catat checkedInAt + checkedInBy)
   - sudah CHECKED_IN → alreadyCheckedIn: true
   - EXPIRED → 400
        │
        ▼
Event CANCELLED
   - semua ticket ACTIVE otomatis jadi EXPIRED (trigger di EventService.update)
   - pembelian & scan diblokir
   Catatan: PAST tidak trigger expiry — hanya CANCELLED yang trigger
```

## Catatan teknis

- **Migration**: `db push` + manual mark ke `_prisma_migrations` (Prisma 6 non-interactive
  tidak bisa handle drop kolom dengan data). Migration file manual sudah dibuat.
- **8 migration total**: init → add_landing_models → company_services_relation →
  drop_company_services_relation → add_ticket_module → drop_event_ticket_price →
  add_event_class_benefits_location_image → drop_ticket_quantity
- **DB test**: `tiket_test` masih ada, hapus dengan `DROP DATABASE tiket_test;`
- **Multipart**: class image di-upload dengan field name `image` (bukan `imageFile`)
- **`unitPrice` vs `total` per tiket**: saat ini selalu sama (1 tiket = 1 lembar).
  `total` dipertahankan sebagai snapshot harga transaksi — berguna kalau nanti
  ada fitur diskon/paket di mana `total < unitPrice`.
- **Double scan `POST /tickets/verify`**: saat tiket sudah `CHECKED_IN`, response
  kini menyertakan `checkedInBy` (objek user staff: id, name, email, role) dan
  `checkedInAt` (timestamp pertama scan) — staff bisa lihat siapa dan kapan
  tiket tersebut sudah di-scan sebelumnya.
