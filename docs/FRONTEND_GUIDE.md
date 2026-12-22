# Panduan API untuk Frontend — Tiket

Base URL (dev): `http://localhost:3000/api`
Base URL (prod): sesuai deploy (perlu update `environment.prod.ts`)

## Konvensi Umum

### Response Format

```json
// Sukses
{ "success": true, "data": { ... }, "meta": { ... } }   // meta hanya saat paginasi

// Gagal
{ "success": false, "error": { "message": "...", "details": [...] } }
```

### Auth Header

Semua endpoint yang butuh auth: `Authorization: Bearer <token>`

### Token

- **Access token**: `login` mengembalikan `token` (JWT access, 7 hari)
- **Refresh token**: `login` mengembalikan `refreshToken` (30 hari, untuk `POST /auth/refresh`)
- Simpan keduanya di `localStorage` (`tiket_token`, `tiket_user`)

### Paginasi (query params untuk semua list endpoint)

| Param | Tipe | Default | Keterangan |
|---|---|---|---|
| `page` | int | 1 | Nomor halaman |
| `per_page` | int | 10 | Item per halaman (max 100) |

Response `meta` saat paginasi:
```json
{ "meta": { "page": 1, "per_page": 10, "total": 56, "total_pages": 6, "has_next": true, "has_prev": false } }
```

### Status Enum

| Model | Nilai |
|---|---|
| `UserRole` | `USER`, `STAFF`, `ADMIN` |
| `UserStatus` | `ACTIVE`, `DEACTIVATED` |
| `EventStatus` | `DRAFT`, `UPCOMING`, `ONGOING`, `PAST`, `CANCELLED` |
| `TicketStatus` | `PENDING`, `ACTIVE`, `CHECKED_IN`, `EXPIRED` |
| `PaymentStatus` | `PENDING`, `PAID`, `EXPIRED`, `FAILED` |

---

## Halaman Frontend → API yang Digunakan

### 1. Landing Page (`features/landing`)

**Membuat data:** `GET /events`

```
GET /api/events?per_page=10&page=1&status=UPCOMING&featured=true
Authorization: Bearer <token>
```

Response `data.events[]` berisi: `id, title, slug, description, coverImage, venue, eventDate, status, isFeatured, service, ticketClasses[]`

**Untuk display: company + services (landing section)**

```
GET /api/company          → data.company { name, tagline, about, logo, ... services[] }
GET /api/services         → data.services[] { id, name, slug, description, icon }
GET /api/testimonials?featured=true&per_page=6
GET /api/faq              → data.faqs[] (semua, diurutkan per kategori + sortOrder)
```

> Catatan: `GET /events` di public (tanpa auth) mengembalikan event non-DRAFT.

---

### 2. Event Detail (`pages/detail`)

**Fetch event + ticket classes:**

```
GET /api/events/:slug
Authorization: Bearer <token>
```

Response `data.event`:
```json
{
  "id": 1,
  "title": "...",
  "slug": "...",
  "description": "...",
  "coverImage": "/uploads/...",
  "venue": "...",
  "eventDate": "2026-01-15T18:00:00Z",
  "status": "UPCOMING",
  "isFeatured": true,
  "service": { "id": 1, "name": "...", "slug": "...", "description": "...", "icon": "..." },
  "ticketClasses": [
    {
      "id": 1,
      "name": "VIP",
      "location": "...",
      "benefits": ["..."],
      "price": 250000,
      "capacity": 100,
      "image": null,
      "soldCount": 23
    }
  ]
}
```

**Alternatif untuk list classes (tanpa load event penuh):**

```
GET /api/events/:eventId/classes
```

> `:eventId` di sini adalah **numeric id**, bukan slug.

**Beli ticket (lihat halaman Buy di bawah)**

---

### 3. Login (`features/auth/login`)

```
POST /api/auth/login
Content-Type: application/json

{ "email": "user@mail.com", "password": "password123" }
```

Response `data`:
```json
{
  "user": { "id": 1, "name": "...", "email": "...", "role": "USER", "status": "ACTIVE", "avatar": null, "createdAt": "...", "updatedAt": "..." },
  "token": "eyJhbGciOi...",
  "refreshToken": "eyJhbGciOi..."
}
```

Simpan `user` di `tiket_user` dan `token` di `tiket_token` di `localStorage`.

**Error cases:**
- `401` → email/password salah atau akun non-ACTIVE
- `403` → status `DEACTIVATED`

---

### 4. Register (`features/auth/register`)

```
POST /api/auth/register
Content-Type: application/json

{ "name": "John", "email": "john@mail.com", "password": "password123" }
```

Response `201` → `data.user` (tanpa token — user perlu login setelah register).

**Error cases:**
- `409` → email sudah terdaftar
- `422` → validasi (name < 2 char, password < 8 char)

Setelah register sukses → redirect ke login.

---

### 5. Auth Guard (cek sesi saat app load)

```
GET /api/auth/me
Authorization: Bearer <token>
```

Response `data.user` — sama seperti `user` di response login.

**Flow di AuthGuard frontend:**
1. Ambil `tiket_token` dari localStorage
2. Jika ada → panggil `GET /auth/me`
3. Jika `401` → token expired → panggil `POST /auth/refresh` dengan `refreshToken`
4. Jika refresh gagal → logout, redirect ke `/login`
5. Jika `403` → akun DEACTIVATED → tampilkan pesan, logout

---

### 6. Logout

```
POST /api/auth/logout
Authorization: Bearer <token>
Content-Type: application/json

{ "refreshToken": "eyJhbGciOi..." }
```

Response `data`: `{ "loggedOut": true }`

**Di frontend:** hapus `tiket_token` dan `tiket_user` dari localStorage, redirect ke `/`.

---

### 7. Refresh Token (dipanggil otomatis oleh interceptor saat access token expired)

```
POST /api/auth/refresh
Content-Type: application/json

{ "refreshToken": "eyJhbGciOi..." }
```

Response `data`:
```json
{ "token": "eyJhbGciOi... (baru)", "refreshToken": "eyJhbGciOi... (baru)" }
```

Simpan token baru di localStorage sebelum melanjutkan request.

---

### 8. Profile — User View/Edit (`features/profile`)

**Fetch user sendiri:**
```
GET /api/users/:id
Authorization: Bearer <token>   (id = user sendiri, atau ADMIN boleh akses siapa pun)
```

**Edit profil (user non-admin — hanya field yang boleh diubah):**
```
PATCH /api/users/:id
Authorization: Bearer <token>
Content-Type: application/json

{ "name": "Nama Baru", "email": "new@mail.com", "password": "passwordBaru123", "avatar": "/uploads/..." }
```

> **Catatan penting:** Untuk user non-admin, field `role` dan `status` akan dihapus oleh backend secara otomatis. Jangan kirim field ini dari frontend untuk user biasa.

**Upload avatar (opsional, atau kirim langsung file di PATCH):**
```
POST /api/upload/avatar
Authorization: Bearer <token>
Content-Type: multipart/form-data
form field: avatar = <file>
```

Response `201` → `data`: `{ "avatar": "/uploads/...", "filename": "abc123.jpg", "size": 12345 }`

Gunakan `data.avatar` sebagai nilai untuk `PATCH /users/:id` field `avatar`.

---

### 9. My Tickets — List (`features/tickets`)

```
GET /api/tickets?per_page=10&page=1&status=ACTIVE
Authorization: Bearer <token>
```

Query params opsional: `status` (`ACTIVE|CHECKED_IN|EXPIRED`), `eventClassId`

Response `data.tickets[]`:
```json
{
  "id": 1,
  "code": "AB12CD34",
  "unitPrice": 250000,
  "total": 500000,
  "status": "PENDING",
  "checkedInAt": null,
  "checkedInBy": null,
  "createdAt": "...",
  "user": { "id": 1, "name": "...", "email": "...", "avatar": null },
  "eventClass": {
    "id": 1,
    "name": "VIP",
    "price": 250000,
    "capacity": 100,
    "soldCount": 23,
    "event": { "id": 1, "title": "...", "slug": "...", "status": "UPCOMING", "eventDate": "...", "venue": "..." }
  }
}
```

> **Catatan:** `PENDING` tidak muncul di filter `status` karena enum query hanya `ACTIVE|CHECKED_IN|EXPIRED`. Ticket PENDING tetap muncul saat tidak filter status. Untuk menampilkan "belum dibayar" di UI, cek `status === 'PENDING'` dari data response.

---

### 10. My Tickets — Detail

```
GET /api/tickets/:id
Authorization: Bearer <token>
```

Admin boleh akses ticket siapa pun; user biasa hanya ticket miliknya.

---

### 11. Buy Ticket (event detail / landing)

```
POST /api/tickets
Authorization: Bearer <token>
Content-Type: application/json

{ "eventClassId": 1, "quantity": 2 }
```

Constraint: `quantity` max 10 per request.

Response `201` → `data`:
```json
{
  "tickets": [ { "id": 1, "code": "AB12CD34", "status": "PENDING", ... }, ... ],
  "payment": {
    "id": 1,
    "orderRef": "a1b2c3d4...",
    "amount": 500000,
    "status": "PENDING",
    "snapUrl": "https://snap.sandbox.midtrans.net/token123...",
    "snapToken": "token123...",
    "expiredAt": "2026-12-21T12:30:00Z",
    "ticketIds": [1, 2],
    "user": { "id": 1, "name": "..." },
    "tickets": [{ "id": 1, "code": "...", "status": "PENDING" }]
  },
  "snapUrl": "https://snap.sandbox.midtrans.net/token123..."
}
```

**Alur pembayaran di frontend:**

1. `POST /tickets` → dapat `tickets` + `payment` + `snapUrl`
2. Jika `snapUrl` ada → redirect ke `snapUrl` (user bayar di halaman Midtrans)
3. Jika `snapUrl` null (gateway belum configured) → tampilkan info "belum bisa bayar online, hubungi admin"
4. Setelah user kembali dari snap → panggil `POST /payments/:id/refresh` untuk cek status
5. Status ticket berubah dari `PENDING` → `ACTIVE` setelah payment `PAID`

**Error cases:**
- `400` → capacity exceeded, event DRAFT/PAST/CANCELLED
- `404` → eventClass tidak ditemukan
- `409` → gagal generate ticket code (retry)

---

### 12. Payments — History (`features/payments`)

**List payment user sendiri:**
```
GET /api/payments?per_page=10&page=1&status=PENDING
Authorization: Bearer <token>
```

Query params opsional: `status` (`PENDING|PAID|EXPIRED|FAILED`)

Response `data.payments[]`:
```json
{
  "id": 1,
  "orderRef": "a1b2c3d4...",
  "amount": 500000,
  "status": "PENDING",
  "snapUrl": "https://snap.sandbox.midtrans.net/...",
  "snapToken": "token123",
  "paidAt": null,
  "expiredAt": "2026-12-21T12:30:00Z",
  "ticketIds": [1, 2],
  "user": { "id": 1, "name": "..." },
  "tickets": [{ "id": 1, "code": "...", "status": "PENDING", "eventClass": { "name": "VIP", "event": { "title": "..." } } }]
}
```

**Detail payment:**
```
GET /api/payments/:id
Authorization: Bearer <token>
```

Admin boleh akses payment siapa pun.

**Refresh status dari gateway (poll setelah user kembali dari snap):**
```
POST /api/payments/:id/refresh
Authorization: Bearer <token>
```

Response `data.payment`:
- Jika status berubah → `refreshed: true` + status baru
- Jika masih PENDING → `refreshed: false` + `rawStatus` (status Midtrans mentah)
- Jika gateway belum configured → `400` "Gateway not configured — use PATCH /payments/admin/:id to mark manually"

**Alur "Pay Now" di UI:**
1. Tampilkan tombol untuk payment `PENDING` yang masih `snapUrl` ada dan `expiredAt > now`
2. Klik → buka `payment.snapUrl` di tab baru / redirect
3. User kembali → panggil `POST /payments/:id/refresh`
4. Update status di UI berdasarkan response

---

### 13. Staff QR Scan (`features/admin` / `features/events`)

**Scan ticket code:**
```
POST /api/tickets/verify
Authorization: Bearer <token>   (STAFF atau ADMIN)
Content-Type: application/json

{ "code": "AB12CD34" }
```

Response `data`:
```json
// Kasus berhasil (CHECKED_IN baru)
{
  "ticket": { "code": "AB12CD34", "status": "CHECKED_IN", "checkedInAt": "...", ... },
  "alreadyCheckedIn": false,
  "event": { "id": 1, "title": "...", "status": "UPCOMING", ... },
  "eventClass": { "id": 1, "name": "VIP", ... }
}

// Kasus sudah CHECKED_IN
{
  "ticket": { ... },
  "alreadyCheckedIn": true,
  "checkedInAt": "...",
  "checkedInBy": { "id": 5, "name": "Staff Name", ... },
  "event": { ... },
  "eventClass": { ... }
}
```

**Error cases:**
- `400` → ticket PENDING (belum dibayar), EXPIRED, atau event bukan UPCOMING/ONGOING
- `404` → code tidak ditemukan

> **UI hint:** Untuk QR scan, gunakan camera library (jsQR / html5-qrcode). Scan → dapat string code → panggil `POST /tickets/verify` → tampilkan hasil (sukses / sudah di-scan / belum bayar / expired).

---

### 14. Admin Dashboard — Overview

**Count per kategori (dapat dihitung dari API list + meta):**

```
GET /api/events/admin?per_page=1&page=1   → total event
GET /api/tickets/admin?per_page=1&page=1  → total ticket
GET /api/payments/admin?per_page=1&page=1 → total payment
GET /api/users?per_page=1&page=1          → total user
```

---

### 15. Admin — Event CRUD (`features/admin`)

**List (termasuk DRAFT):**
```
GET /api/events/admin?per_page=20&page=1&status=UPCOMING
Authorization: Bearer <token>   (ADMIN)
```

Query params: `status`, `featured` (`true|false`), `service` (slug service), `search` (judul/venue)

**Detail:**
```
GET /api/events/admin/:id
Authorization: Bearer <token>   (ADMIN)
```

**Create:**
```
POST /api/events/admin
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{
  "title": "Concert X",
  "description": "...",
  "venue": "Jakarta",
  "eventDate": "2027-01-15T18:00:00Z",
  "status": "UPCOMING",
  "isFeatured": true,
  "serviceId": 1,
  "slug": "concert-x"   // opsional, auto-generate dari title jika tidak diisi
}
```

Atau `multipart/form-data` untuk upload cover image (field `coverImage`).

Response `201` → `data.event`

**Update:**
```
PATCH /api/events/admin/:id
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "status": "CANCELLED", "title": "Concert X 2", ... }  // sembarang subset
```

> **Penting:** Mengubah status ke `CANCELLED` akan otomatis:
> - Expire semua ticket `ACTIVE`/`PENDING` untuk event tersebut
> - Release kapasitas (decrement `soldCount`)
> - Expire payment PENDING yang terkait

**Delete:**
```
DELETE /api/events/admin/:id
Authorization: Bearer <token>   (ADMIN)
```

> **Catatan:** Delete event tidak cascade ticket — Prisma schema `onDelete: Cascade` di `EventClass.eventId` akan hapus classes, dan ticket cascade dari class. Pastikan data benar sebelum delete.

---

### 16. Admin — Event Class CRUD

**List classes untuk event:**
```
GET /api/events/:eventId/classes
Authorization: Bearer <token>
```

> `:eventId` = numeric id event.

**Create class:**
```
POST /api/events/admin/:eventId/classes
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{
  "name": "VIP",
  "price": 500000,
  "capacity": 50,
  "benefits": ["Seat depan", "Meet & greet"],
  "location": "Area A",
  "image": "/uploads/class.jpg"  // atau upload file via multipart (field: image)
}
```

Constraint: `name` harus unik per event (409 jika duplikat).

**Update class:**
```
PATCH /api/events/admin/classes/:classId
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "price": 600000, "capacity": 60 }  // sembarang subset
```

**Delete class:**
```
DELETE /api/events/admin/classes/:classId
Authorization: Bearer <token>   (ADMIN)
```

> **Penting:** Delete class otomatis meng-expire semua ticket untuk class tersebut dan release kapasitas.

---

### 17. Admin — Ticket List

```
GET /api/tickets/admin?per_page=20&page=1&status=ACTIVE&code=AB12
Authorization: Bearer <token>   (ADMIN)
```

Query params: `status`, `eventClassId`, `userId`, `code` (partial match, case-insensitive)

Response `data.tickets[]` sama seperti `GET /tickets` untuk user.

---

### 18. Admin — Payment List & Manual Mark

**List semua payment:**
```
GET /api/payments/admin?per_page=20&page=1&status=PENDING&userId=1&orderRef=abc123
Authorization: Bearer <token>   (ADMIN)
```

Query params: `status`, `userId`, `orderRef`

**Manual mark PAID/EXPIRED (fallback jika gateway belum configured atau webhook gagal):**
```
PATCH /api/payments/admin/:id
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "status": "PAID" }   // atau "EXPIRED"
```

> Hanya boleh untuk payment `PENDING`. Sudah `PAID`/`EXPIRED` → `409` conflict.
> Saat `PAID` → ticket otomatis jadi `ACTIVE`.
> Saat `EXPIRED` → ticket jadi `EXPIRED` + kapasitas di-release.

---

### 19. Admin — User Management

**List:**
```
GET /api/users?per_page=20&page=1&role=USER&status=ACTIVE&search=john
Authorization: Bearer <token>   (ADMIN)
```

Query params: `role` (`USER|STAFF|ADMIN`), `status` (`ACTIVE|DEACTIVATED`), `search` (name/email)

**Create user:**
```
POST /api/users
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "name": "New User", "email": "new@mail.com", "password": "password123", "role": "STAFF" }
```

Atau `multipart/form-data` untuk upload avatar (field: `avatar`).

**Update user:**
```
PATCH /api/users/:id
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "role": "STAFF", "status": "DEACTIVATED", "name": "..." }
```

> **Constraint backend:** Admin tidak boleh demote/deactivate akunnya sendiri.

**Delete user:**
```
DELETE /api/users/:id
Authorization: Bearer <token>   (ADMIN)
```

> **Constraint:** User dengan role `ADMIN` tidak bisa dihapus.

---

### 20. Admin — Contact Messages

**List:**
```
GET /api/contact?per_page=20&page=1&is_read=false
Authorization: Bearer <token>   (ADMIN)
```

Query params: `is_read` (`true|false`)

**Mark as read:**
```
PATCH /api/contact/admin/:id
Authorization: Bearer <token>   (ADMIN)
```

**Delete:**
```
DELETE /api/contact/admin/:id
Authorization: Bearer <token>   (ADMIN)
```

---

### 21. Admin — FAQ CRUD

**List (public, tanpa auth):**
```
GET /api/faq
```

**Detail:**
```
GET /api/faq/:id
```

**Create:**
```
POST /api/faq/admin
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "question": "...", "answer": "...", "category": "TICKETING", "sortOrder": 1 }
```

`category` enum: `TICKETING|EVENTS|ACCOUNTS|PAYMENT|GENERAL` (default `GENERAL`)

**Update:**
```
PATCH /api/faq/admin/:id
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "question": "...", "sortOrder": 5 }
```

**Delete:**
```
DELETE /api/faq/admin/:id
Authorization: Bearer <token>   (ADMIN)
```

---

### 22. Admin — Services CRUD

**List (public):**
```
GET /api/services?per_page=20&page=1&search=tiket
```

Query params: `search` (filter nama)

**Create:**
```
POST /api/services/admin
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "name": "Konser", "slug": "konser", "description": "...", "icon": "/uploads/icon.png" }
```

Atau `multipart/form-data` untuk upload icon (field: `icon`).

**Update:**
```
PATCH /api/services/admin/:id
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "name": "Konser Musik", "description": "..." }
```

**Delete:**
```
DELETE /api/services/admin/:id
Authorization: Bearer <token>   (ADMIN)
```

> **Constraint:** Service yang masih punya event terkait → `409` conflict, tidak bisa dihapus.

---

### 23. Admin — Testimonials CRUD

**List (public):**
```
GET /api/testimonials?per_page=10&page=1&featured=true
```

Query params: `featured` (`true|false`)

**Detail:**
```
GET /api/testimonials/:id
```

**Create:**
```
POST /api/testimonials/admin
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "name": "John", "role": "Organizer", "content": "...", "rating": 5, "isFeatured": true, "avatar": "/uploads/..." }
```

Atau `multipart/form-data` untuk upload avatar (field: `avatar`).

**Update:**
```
PATCH /api/testimonials/admin/:id
Authorization: Bearer <token>   (ADMIN)
```

**Delete:**
```
DELETE /api/testimonials/admin/:id
Authorization: Bearer <token>   (ADMIN)
```

---

### 24. Company Profile (public read, admin write)

**Get (public, tanpa auth):**
```
GET /api/company
```

Response `data.company`: `{ id, name, tagline, about, logo, address, phone, email, website, socialLinks: {...}, mission, vision, services: [{id, name, slug, description, icon}] }`

> `services` selalu berisi semua service di database — bukan relation tersimpan.

**Update (admin):**
```
PATCH /api/company/admin
Authorization: Bearer <token>   (ADMIN)
Content-Type: application/json

{ "name": "Tiket Co", "about": "...", "socialLinks": { "instagram": "@...", "twitter": "@..." } }
```

Atau `multipart/form-data` untuk upload logo (field: `logo`).

> Company tidak bisa di-create via API — hanya di-seed dengan `npm run seed`.

---

### 25. Health Check

```
GET /api/health        → { "status": "ok", "timestamp": "..." }
GET /api/health/db     → { "db": "connected" }   (503 jika DB down)
```

---

## Alur Pembayaran Lengkap (End-to-End)

```
User                    Frontend                    Backend                    Midtrans
 │                        │                            │                            │
 │ 1. Pilih ticket class  │                            │                            │
 │ 2. Klik "Beli"         │                            │                            │
 │────────────────────────>│ POST /api/tickets          │                            │
 │                        │ { eventClassId, quantity } │                            │
 │                        │─────────────────────────────>│                            │
 │                        │                            │ 1. Cek capacity            │
 │                        │                            │ 2. Create ticket PENDING   │
 │                        │                            │ 3. Increment soldCount     │
 │                        │                            │ 4. Create payment PENDING  │
 │                        │                            │ 5. Buat snapshot           │
 │                        │                            │───────────────────────────>│
 │                        │                            │  { order_id, amount }      │
 │                        │                            │<───────────────────────────│
 │                        │                            │  snapUrl, snapToken        │
 │                        │<───────────────────────────│                            │
 │                        │ 201 { tickets, payment,   │                            │
 │                        │       snapUrl }            │                            │
 │ 3. Redirect ke snapUrl │                            │                            │
 │────────────────────────>│ open snapUrl (tab baru)    │                            │
 │ 4. Bayar (QRIS/GoPay)  │                            │                            │
 │────────────────────────────────────────────────────────────────────────────────>│
 │                        │                            │  Webhook dari Midtrans     │
 │                        │                            │<───────────────────────────│
 │                        │                            │ POST /api/payments/webhook│
 │                        │                            �� 1. Verifikasi signature   │
 │                        │                            │ 2. settle → PAID+ACTIVE    │
 │                        │                            │    expire → EXPIRED        │
 │                        │                            │    fail → FAILED           │
 │ 5. Kembali ke halaman  │                            │                            │
 │────────────────────────>│ POST /payments/:id/refresh│                            │
 │                        │─────────────────────────────>│                          │
 │                        │<─────────────────────────────│                          │
 │ 6. Status: ACTIVE      │                            │                            │
```

**Penting di frontend:**
- Setelah kembali dari snap, selalu panggil `POST /payments/:id/refresh`
- Jika `refreshed: false` dan `status` masih `PENDING` → tampilkan "Payment masih diproses, coba lagi"
- Jika `snapUrl` null di response purchase → tampilkan "Belum bisa bayar online, hubungi admin"
- Timer: `expiredAt` dari payment — jika sudah lewat, ticket otomatis EXPIRED (via webhook atau refresh)

---

## Daftar Lengkap Endpoint (Quick Reference)

### Auth
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| POST | `/auth/register` | — | Register akun baru |
| POST | `/auth/login` | — | Login, kembalikan token + refreshToken |
| POST | `/auth/refresh` | — | Refresh access token |
| GET | `/auth/me` | ✅ | Data user saat ini |
| POST | `/auth/logout` | ✅ | Revoke refresh token |

### Users
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/users` | ADMIN | List + filter + pagination |
| POST | `/users` | ADMIN | Create user |
| GET | `/users/:id` | ✅ | Admin: semua; User: sendiri |
| PATCH | `/users/:id` | ✅ | Admin: semua field; User: name/email/password/avatar |
| DELETE | `/users/:id` | ADMIN | Hapus (bukan ADMIN role, bukan diri sendiri) |

### Events
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/events` | ✅ | Public list (non-DRAFT) + filter |
| GET | `/events/:slug` | ✅ | Detail event public |
| GET | `/events/:eventId/classes` | ✅ | List ticket class untuk event |
| GET | `/events/admin` | ADMIN | List semua (termasuk DRAFT) |
| POST | `/events/admin` | ADMIN | Create event |
| GET | `/events/admin/:id` | ADMIN | Detail admin |
| PATCH | `/events/admin/:id` | ADMIN | Update event |
| DELETE | `/events/admin/:id` | ADMIN | Delete event |
| POST | `/events/admin/:eventId/classes` | ADMIN | Create ticket class |
| PATCH | `/events/admin/classes/:classId` | ADMIN | Update ticket class |
| DELETE | `/events/admin/classes/:classId` | ADMIN | Delete ticket class |

### Tickets
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| POST | `/tickets` | ✅ | Beli ticket (create PENDING + payment) |
| GET | `/tickets` | ✅ | List ticket user sendiri |
| GET | `/tickets/:id` | ✅ | Detail (owner atau admin) |
| POST | `/tickets/verify` | STAFF/ADMIN | Scan/verifikasi code untuk check-in |
| GET | `/tickets/admin` | ADMIN | List semua ticket + filter |

### Payments
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/payments` | ✅ | List payment user sendiri |
| GET | `/payments/:id` | ✅ | Detail (owner atau admin) |
| POST | `/payments/:id/refresh` | ✅ | Query status dari Midtrans |
| POST | `/payments/webhook` | — | Midtrans webhook (server-to-server) |
| GET | `/payments/admin` | ADMIN | List semua payment |
| PATCH | `/payments/admin/:id` | ADMIN | Manual mark PAID/EXPIRED |

### Services
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/services` | — | List public |
| GET | `/services/admin` | ADMIN | List admin |
| POST | `/services/admin` | ADMIN | Create service |
| PATCH | `/services/admin/:id` | ADMIN | Update service |
| DELETE | `/services/admin/:id` | ADMIN | Delete (409 jika ada event) |

### Company
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/company` | — | Get company profile (public) |
| GET | `/company/admin` | ADMIN | Get company (admin) |
| PATCH | `/company/admin` | ADMIN | Update company profile |

### Testimonials
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/testimonials` | — | List public |
| GET | `/testimonials/:id` | — | Detail public |
| POST | `/testimonials/admin` | ADMIN | Create |
| PATCH | `/testimonials/admin/:id` | ADMIN | Update |
| DELETE | `/testimonials/admin/:id` | ADMIN | Delete |

### FAQ
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/faq` | — | List semua (diurutkan kategori+sortOrder) |
| GET | `/faq/:id` | — | Detail |
| POST | `/faq/admin` | ADMIN | Create |
| PATCH | `/faq/admin/:id` | ADMIN | Update |
| DELETE | `/faq/admin/:id` | ADMIN | Delete |

### Contact
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| POST | `/contact` | — | Submit pesan (public) |
| GET | `/contact/admin` | ADMIN | List + filter is_read |
| PATCH | `/contact/admin/:id` | ADMIN | Mark as read |
| DELETE | `/contact/admin/:id` | ADMIN | Delete |

### Upload
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| POST | `/upload/avatar` | ✅ | Upload avatar file → `{ avatar: "/uploads/..." }` |

### Health
| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/health` | — | Liveness check |
| GET | `/health/db` | — | DB connectivity check |

---

## Catatan Penting untuk Frontend

1. **Ticket PENDING tidak bisa di-filter via query `status`** — enum query hanya `ACTIVE|CHECKED_IN|EXPIRED`. Untuk menampilkan "belum dibayar" di UI, filter dari client side: `tickets.filter(t => t.status === 'PENDING')`.

2. **`ticketIds` di payment response selalu array** (bukan string JSON) — backend sudah parse sebelum kirim.

3. **Multipart form-data** — endpoint admin yang support file upload (`POST/PATCH /events/admin`, `/services/admin`, `/testimonials/admin`, `/users`, `/company/admin`) menerima `multipart/form-data`. Nama field file: sesuai nama field (misal `coverImage`, `image`, `avatar`, `icon`, `logo`).

4. **Slug event** — route public pakai slug (`GET /events/:slug`), route admin pakai id (`GET /events/admin/:id`). Jangan campur.

5. **Rate limit** — `100 request / 15 menit` per IP. Jika `429` → tampilkan pesan "Terlalu banyak request, coba lagi nanti".

6. **`GET /events` tanpa auth** — endpoint ini di-register di route aggregator, tapi `authenticate` middleware tidak di-apply di route public. Frontend tetap bisa panggil tanpa token.

7. **`POST /tickets/verify`** — khusus role `STAFF` dan `ADMIN`. Role `USER` tidak bisa scan.

8. **Midtrans snapUrl bisa null** — jika `MIDTRANS_CLIENT_ID` belum terisi di env, atau gateway error. Selalu handle `snapUrl: null` di UI.
