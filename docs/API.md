# Tiket API — Reference

Base URL: `http://localhost:3000/api`

## Response Format

Semua endpoint mengembalikan bentuk yang konsisten:

```json
// Sukses
{
  "success": true,
  "data": { ... },
  "meta": { ... }   // optional, untuk paginasi
}

// Gagal
{
  "success": false,
  "error": {
    "message": "Error description",
    "details": [ ... ]  // optional, untuk validasi
  }
}
```

## Authentication

Semua endpoint yang butuh auth menggunakan **JWT Bearer Token**:

```
Authorization: Bearer <access_token>
```

- **Access token** — berlaku 7 hari (konfigurasi `JWT_EXPIRES_IN`)
- **Refresh token** — berlaku 30 hari
- Setelah token expired, gunakan `POST /auth/refresh` untuk mendapatkan access token baru

### Role Levels

| Role | Access |
|------|--------|
| `USER` | Resource milik sendiri |
| `STAFF` | Verify ticket (scan di gerbang event) |
| `ADMIN` | Semua resource + admin panel |

---

## Alur Modul Tiket + Payment

```
Admin membuat event
        │
        ▼
Admin membuat kelas tiket (EventClass) per event
   - tiap kelas punya: nama, harga, kapasitas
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
   - ticket code 8-huruf di-generate (khusus, bebas karakter ambigu)
   - soldCount kelas di-increment (reservasi kapasitas)
   - tiket dibuat status PENDING (bukan ACTIVE — belum dibayar)
   - Payment PENDING dibuat + snapshot Midtrans (snapUrl)
   - Response: { tickets, payment, snapUrl }
        │
        ▼
User bayar via Midtrans snap page
   - Redirect ke snapUrl (atau user buka manual)
   - VA / QRIS / kartu / e-wallet
        │
        ▼
Webhook Midtrans masuk (POST /payments/webhook)
   - Verifikasi x-signature (SHA-256 + HMAC)
   - settle → payment PAID + semua ticket → ACTIVE
   - expire  → payment EXPIRED + ticket → EXPIRED + soldCount release
   - fail    → payment FAILED + ticket → EXPIRED + soldCount release
        │
        ▼
User melihat tiketnya
   GET /tickets → daftar tiketnya (filter: eventClassId, status)
   GET /tickets/:id → detail satu tiket (owner atau ADMIN)
   GET /tickets/:id/download → unduh tiket PDF + QR code (STAFF/ADMIN semua, USER milik sendiri)
   GET /payments → history pembayaran (filter: status)
        │
        ▼
Hari-H event: staff/admin scan kode di gerbang
   POST /tickets/verify { code }
   - hanya untuk event status UPCOMING / ONGOING
   - hanya ticket ACTIVE yang bisa di-scan
   - ticket PENDING → 400 "belum dibayar"
   - sudah CHECKED_IN → response alreadyCheckedIn: true
   - EXPIRED → 400
        │
        ▼
Event CANCELLED / PAST
   - semua ticket ACTIVE + PENDING otomatis jadi EXPIRED
   - semua payment PENDING terkait jadi EXPIRED
   - soldCount di-release (decrement)
   - pembelian & scan diblokir
```

Catatan penting:
- Harga tiket diambil dari `EventClass.price` (per kelas, per event).
- Kapasitas dihitung via `EventClass.soldCount` (counter denormalisasi),
  di-increment saat PENDING, di-decrement saat EXPIRED/FAILED.
- Tiap user bisa beli maksimum **10 tiket per transaksi** (limite hard di
  skema Zod). Untuk jumlah lebih besar, admin perlu menambah kapasitas kelas.
- Tiap pembelian menghasilkan **N tiket individual**, masing-masing punya
  `code` unik dan `quantity: 1` (tidak ada lagi kolom `quantity` di DB).
- `unitPrice` dan `total` per tiket: saat ini selalu sama (1 tiket = 1 lembar).
  `total` dipertahankan sebagai snapshot harga transaksi — berguna kalau nanti
  ada fitur diskon/paket di mana `total < unitPrice`.
- **Payment**: 1 Payment = 1 transaksi (bisa cover N ticket dari 1 purchase).
  Status Payment: `PENDING` → `PAID` | `EXPIRED` | `FAILED`.
  Webhook Midtrans (sandbox): `settle`→PAID, `expire`→EXPIRED, `cancel/fail`→FAILED.
- Jika `MIDTRANS_CLIENT_ID` belum terisi di `.env`, ticket tetap dibuat
  PENDING tanpa snapshot — admin harus manual tandai PAID via
  `PATCH /payments/admin/:id`.

---

## Health

### `GET /health`

Cek apakah API berjalan.

**Response `200`**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "timestamp": "2026-12-14T01:46:18.239Z"
  }
}
```

---

### `GET /health/db`

Cek koneksi database.

**Response `200`**
```json
{
  "success": true,
  "data": { "db": "connected" }
}
```

**Response `503`**
```json
{
  "success": false,
  "error": { "message": "Database connection failed" }
}
```

---

## Auth

### `POST /auth/register`

Daftar user baru.

**Request Body**
```json
{
  "name": "Budi Santoso",
  "email": "budi@example.com",
  "password": "rahasia123"
}
```

| Field | Tipe | Wajib | Validasi |
|-------|------|-------|----------|
| `name` | string | Ya | 2–100 karakter |
| `email` | string | Ya | Format email valid |
| `password` | string | Ya | 8–72 karakter |

**Response `201`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "name": "Budi Santoso",
      "email": "budi@example.com",
      "role": "USER",
      "status": "ACTIVE",
      "avatar": null,
      "createdAt": "2026-12-14T01:50:15.714Z",
      "updatedAt": "2026-12-14T01:50:15.714Z"
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid (field kosong, password < 8, dll) |
| `409` | Email sudah terdaftar |

---

### `POST /auth/login`

Login dan dapatkan access + refresh token.

**Request Body**
```json
{
  "email": "budi@example.com",
  "password": "rahasia123"
}
```

| Field | Tipe | Wajib |
|-------|------|-------|
| `email` | string | Ya |
| `password` | string | Ya |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "name": "Budi Santoso",
      "email": "budi@example.com",
      "role": "USER",
      "status": "ACTIVE",
      "avatar": null,
      "createdAt": "2026-12-14T01:50:15.714Z",
      "updatedAt": "2026-12-14T01:50:15.714Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid |
| `401` | Email atau password salah |
| `403` | Akun dalam status `DEACTIVATED` |

---

### `POST /auth/refresh`

Dapatkan access token baru dari refresh token.

**Request Body**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

| Field | Tipe | Wajib |
|-------|------|-------|
| `refreshToken` | string | Ya |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid |
| `401` | Refresh token expired atau tidak valid |
| `403` | Akun dalam status `DEACTIVATED` |

---

### `GET /auth/me`

Dapatkan profil user yang sedang login.

**Headers**
```
Authorization: Bearer <access_token>
```

**Response `200`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "name": "Budi Santoso",
      "email": "budi@example.com",
      "role": "USER",
      "status": "ACTIVE",
      "avatar": null,
      "createdAt": "2026-12-14T01:50:15.714Z",
      "updatedAt": "2026-12-14T01:50:15.714Z"
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang, expired, atau tidak valid |
| `403` | Akun dalam status `DEACTIVATED` |

---

### `POST /auth/logout`

Logout — revoke refresh token. Client tetap harus hapus access token di sisi browser.

**Headers**
```
Authorization: Bearer <access_token>
```

**Request Body**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response `200`**
```json
{
  "success": true,
  "data": { "loggedOut": true }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid |
| `401` | Access token tidak valid / refresh token tidak valid atau expired |

> Refresh token yang di-revoke disimpan di in-memory blacklist server. Jika server restart, blacklist reset — refresh token lama tetap bisa digunakan sampai expired (30 hari). Untuk multi-instance, ganti ke Redis.

---

## Users

### `GET /users`

Daftar semua user. **Hanya `ADMIN`.**

**Query Parameters**

| Parameter | Tipe | Default | Keterangan |
|-----------|------|---------|------------|
| `role` | `USER` / `STAFF` / `ADMIN` | — | Filter berdasarkan role |
| `status` | `ACTIVE` / `DEACTIVATED` | — | Filter berdasarkan status |
| `search` | string | — | Cari nama atau email (case-insensitive) |
| `page` | int | `1` | Halaman |
| `per_page` | int | `10` | Item per halaman (maks 100) |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "users": [
      {
        "id": 1,
        "name": "Super Admin",
        "email": "admin@test.com",
        "role": "ADMIN",
        "status": "ACTIVE",
        "avatar": null,
        "createdAt": "2026-12-14T02:17:28.961Z",
        "updatedAt": "2026-12-14T02:17:28.961Z"
      }
    ]
  },
  "meta": {
    "page": 1,
    "perPage": 10,
    "total": 2,
    "totalPages": 1,
    "hasNext": false,
    "hasPrev": false
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `400` | Query parameter tidak valid |

---

### `GET /users/:id`

Dapatkan detail satu user. `ADMIN` bisa akses siapa pun; `USER` hanya akses profil sendiri.

**Path Parameters**

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `id` | int | ID user |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "name": "Super Admin",
      "email": "admin@test.com",
      "role": "ADMIN",
      "status": "ACTIVE",
      "avatar": null,
      "createdAt": "2026-12-14T02:17:28.961Z",
      "updatedAt": "2026-12-14T02:17:28.961Z"
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | `USER` mencoba akses user lain |
| `404` | User tidak ditemukan |
| `400` | `id` tidak valid |

---

### `POST /users`

Buat user baru. **Hanya `ADMIN`.**

Menerima dua format:
- **`multipart/form-data`** — untuk upload file avatar langsung
- **`application/json`** — tanpa file (avatar kosong atau URL string)

**Request (multipart/form-data)**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | Ya | 2–100 karakter |
| `email` | string | Ya | Format email valid |
| `password` | string | Ya | 8–72 karakter |
| `role` | `USER` / `STAFF` / `ADMIN` | No | Default: `USER` |
| `avatar` | file (image) | No | PNG, JPEG, WebP — maks 2MB |

**Request (JSON)**

```json
{
  "name": "New Member",
  "email": "newmember@test.com",
  "password": "password123",
  "role": "USER"
}
```

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | Ya | 2–100 karakter |
| `email` | string | Ya | Format email valid |
| `password` | string | Ya | 8–72 karakter |
| `role` | `USER` / `STAFF` / `ADMIN` | No | Default: `USER` |
| `avatar` | string (URL) | No | URL string (jangan pakai untuk upload file) |

**Response `201`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 3,
      "name": "New Member",
      "email": "newmember@test.com",
      "role": "USER",
      "status": "ACTIVE",
      "avatar": "/uploads/1702570000000-abc123def.png",
      "createdAt": "2026-12-14T02:30:00.000Z",
      "updatedAt": "2026-12-14T02:30:00.000Z"
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / file bukan image / file > 2MB |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `409` | Email sudah terdaftar |

---

### `PATCH /users/:id`

Update user. `ADMIN` bisa update siapa pun (termasuk role & status); `USER` hanya update profil sendiri (name, email, password, avatar).

Menerima dua format:
- **`multipart/form-data`** — untuk upload file avatar langsung
- **`application/json`** — tanpa file (avatar string URL atau `null` untuk hapus)

**Request (multipart/form-data)**

Semua field optional, minimal satu harus dikirim:

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | No | 2–100 karakter |
| `email` | string | No | Email baru harus unique |
| `password` | string | No | 8–72 karakter, di-hash |
| `role` | `USER` / `STAFF` / `ADMIN` | No | Admin only |
| `status` | `ACTIVE` / `DEACTIVATED` | No | Admin only |
| `avatar` | file (image) | No | PNG, JPEG, WebP — maks 2MB |

**Request (JSON)**

```json
{
  "name": "New Name",
  "email": "newemail@test.com",
  "password": "newpassword123",
  "role": "STAFF",
  "status": "DEACTIVATED",
  "avatar": "https://example.com/avatar.png"
}
```

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | No | 2–100 karakter |
| `email` | string | No | Email baru harus unique |
| `password` | string | No | 8–72 karakter, di-hash |
| `role` | `USER` / `STAFF` / `ADMIN` | No | Admin only |
| `status` | `ACTIVE` / `DEACTIVATED` | No | Admin only |
| `avatar` | string (URL) / `null` | No | URL valid, atau `null` untuk hapus avatar |

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | No | 2–100 karakter |
| `email` | string | No | Email baru harus unique |
| `password` | string | No | 8–72 karakter, di-hash |
| `role` | `USER` / `STAFF` / `ADMIN` | No | **Admin only** |
| `status` | `ACTIVE` / `DEACTIVATED` | No | **Admin only** |
| `avatar` | string (URL) / null | No | `null` untuk hapus |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 3,
      "name": "New Name",
      "email": "newemail@test.com",
      "role": "USER",
      "status": "ACTIVE",
      "avatar": null,
      "createdAt": "2026-12-14T02:30:00.000Z",
      "updatedAt": "2026-12-14T02:35:00.000Z"
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body kosong / tidak valid / admin mencoba ubah role sendiri |
| `401` | Token hilang / tidak valid |
| `403` | `USER` mencoba update user lain |
| `404` | User tidak ditemukan |
| `409` | Email sudah digunakan user lain |

---

### `DELETE /users/:id`

Hapus user. **Hanya `ADMIN`**, tidak boleh hapus akun sendiri.

**Response `200`**
```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": 3
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Admin mencoba hapus akun sendiri / user adalah `ADMIN` |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | User tidak ditemukan |

---

## Events

### `GET /events`

Daftar event yang bisa diakses publik. Event `DRAFT` tersembunyi.

**Query Parameters**

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `status` | `UPCOMING` / `ONGOING` / `PAST` / `CANCELLED` | Filter status (tanpa DRAFT untuk publik) |
| `featured` | `true` | Hanya event featured |
| `service` | string (slug service) | Filter berdasarkan service |
| `search` | string | Cari di title atau venue |
| `page` | int | Default 1 |
| `per_page` | int | Default 10, maks 100 |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "events": [
      {
        "id": 1,
        "title": "Festival Musik 2026",
        "slug": "festival-musik-2026",
        "description": "Festival musik tahunan terbesar",
        "coverImage": "https://...jpg",
        "venue": "Taman Kota",
        "eventDate": "2026-06-15T00:00:00Z",
        "status": "UPCOMING",
        "isFeatured": true,
        "serviceId": 1,
        "service": {
          "id": 1,
          "name": "Event Planning",
          "slug": "event-planning",
          "description": "Layanan perencanaan event"
        },
        "ticketClasses": [
          { "id": 1, "name": "VIP", "location": "Stage A", "benefits": ["Front row"], "price": 500000, "capacity": 100, "image": null, "soldCount": 42 },
          { "id": 2, "name": "Regular", "location": null, "benefits": [], "price": 200000, "capacity": 500, "image": null, "soldCount": 230 }
        ],
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  },
  "meta": { "page": 1, "perPage": 10, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Query parameter tidak valid |

---

### `GET /events/:slug`

Detail satu event berdasarkan slug.

**Response `200`**
```json
{
  "success": true,
  "data": {
    "event": {
      "id": 1,
      "title": "Festival Musik 2026",
      "slug": "festival-musik-2026",
      "description": "...",
      "coverImage": "https://...",
      "venue": "Taman Kota",
      "eventDate": "2026-06-15T00:00:00Z",
      "status": "UPCOMING",
      "isFeatured": true,
      "serviceId": 1,
      "service": { "id": 1, "name": "Event Planning", "slug": "event-planning" },
      "ticketClasses": [
        { "id": 1, "name": "VIP", "location": "Stage A", "benefits": ["Front row"], "price": 500000, "capacity": 100, "image": null, "soldCount": 42 },
        { "id": 2, "name": "Regular", "location": null, "benefits": [], "price": 200000, "capacity": 500, "image": null, "soldCount": 230 }
      ]
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `404` | Event tidak ditemukan atau status `DRAFT` |

---

### `GET /admin/events`

Daftar semua event termasuk `DRAFT`. Hanya `ADMIN`.

**Query Parameters**

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `status` | `DRAFT` / `UPCOMING` / `ONGOING` / `PAST` / `CANCELLED` | Filter status |
| `search` | string | Cari di title atau venue |
| `service` | string (slug service) | Filter berdasarkan service |
| `page` | int | Default 1 |
| `per_page` | int | Default 10, maks 100 |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "events": [
      {
        "id": 1,
        "title": "Festival Musik 2026",
        "slug": "festival-musik-2026",
        "description": "Festival musik tahunan terbesar",
        "coverImage": "https://...jpg",
        "venue": "Taman Kota",
        "eventDate": "2026-06-15T00:00:00Z",
        "status": "UPCOMING",
        "isFeatured": true,
        "serviceId": 1,
        "service": {
          "id": 1,
          "name": "Event Planning",
          "slug": "event-planning",
          "description": "Layanan perencanaan event"
        },
        "ticketClasses": [
          { "id": 1, "name": "VIP", "location": "Stage A", "benefits": ["Front row"], "price": 500000, "capacity": 100, "image": null, "soldCount": 42 },
          { "id": 2, "name": "Regular", "location": null, "benefits": [], "price": 200000, "capacity": 500, "image": null, "soldCount": 230 }
        ],
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  },
  "meta": { "page": 1, "perPage": 10, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Query parameter tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |

---

### `POST /admin/events`

Buat event baru. Hanya `ADMIN`.

Menerima dua format:
- **`multipart/form-data`** — untuk upload file cover image langsung
- **`application/json`** — tanpa file (cover image kosong atau string)

**Request (JSON)**

```json
{
  "title": "Festival Musik 2026",
  "slug": "festival-musik-2026",
  "description": "Festival musik tahunan terbesar",
  "coverImage": "https://example.com/cover.jpg",
  "venue": "Taman Kota",
  "eventDate": "2026-06-15T00:00:00Z",

  "status": "UPCOMING",
  "isFeatured": true,
  "serviceId": 1
}
```

| Field | Tipe | Wajib | Validasi |
|-------|------|-------|----------|
| `title` | string | Ya | 2–200 karakter |
| `slug` | string | No | 2��220 karakter. Otomatis digenerate dari `title` jika tidak dikirim |
| `description` | string | Ya | Min 1 karakter |
| `coverImage` | string (URL) / file (image) | No | URL string (JSON) atau file image PNG/JPEG/WebP maks 2MB (multipart) |
| `venue` | string | Ya | Min 1 karakter |
| `eventDate` | string (datetime) | Ya | Format ISO 8601 (e.g. `"2026-06-15T00:00:00Z"`) |

| `status` | `DRAFT` / `UPCOMING` / `ONGOING` / `PAST` / `CANCELLED` | No | Default: `DRAFT` |
| `isFeatured` | boolean | No | Default: `false` |
| `serviceId` | int | No | ID service yang valid |

> Jika `slug` tidak dikirim, otomatis digenerate dari `title`. Jika slug sudah ada, ditambahkan suffix `-2`, `-3`, dst.

**Response `201`**

```json
{
  "success": true,
  "data": {
    "event": {
      "id": 2,
      "title": "Festival Musik 2026",
      "slug": "festival-musik-2026",
      "description": "...",
      "coverImage": "https://...",
      "venue": "Taman Kota",
      "eventDate": "2026-06-15T00:00:00Z",

      "status": "UPCOMING",
      "isFeatured": true,
      "serviceId": 1,
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `409` | Slug sudah ada dan tidak bisa di-generate |

---

### `GET /admin/events/:id`

Detail satu event berdasarkan ID. Hanya `ADMIN`.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "event": {
      "id": 1,
      "title": "Festival Musik 2026",
      "slug": "festival-musik-2026",
      "description": "...",
      "coverImage": "https://...",
      "venue": "Taman Kota",
      "eventDate": "2026-06-15T00:00:00Z",
      "status": "UPCOMING",
      "isFeatured": true,
      "serviceId": 1,
      "service": { "id": 1, "name": "Event Planning", "slug": "event-planning" },
      "ticketClasses": [
        { "id": 1, "name": "VIP", "location": "Stage A", "benefits": ["Front row"], "price": 500000, "capacity": 100, "image": null, "soldCount": 42 },
        { "id": 2, "name": "Regular", "location": null, "benefits": [], "price": 200000, "capacity": 500, "image": null, "soldCount": 230 }
      ],
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Event tidak ditemukan |

---

### `PATCH /admin/events/:id`

Update event. Hanya `ADMIN`. Semua field optional, minimal satu harus dikirim.

Menerima dua format:
- **`multipart/form-data`** — untuk upload file cover image baru
- **`application/json`** — tanpa file (cover image string URL atau `null` untuk hapus)

**Request (JSON)**

```json
{
  "title": "Festival Musik 2027",
  "venue": "Taman Kota 2",
  "eventDate": "2027-06-15T00:00:00Z",

  "status": "PAST"
}
```

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `title` | string | No | 2–200 karakter |
| `slug` | string | No | 2–220 karakter |
| `description` | string | No | Min 1 karakter |
| `coverImage` | string (URL) / file (image) | No | URL valid, `null` untuk hapus, atau file image PNG/JPEG/WebP maks 2MB (multipart) |
| `venue` | string | No | Min 1 karakter |
| `eventDate` | string (datetime) | No | Format ISO 8601 |

| `status` | `DRAFT` / `UPCOMING` / `ONGOING` / `PAST` / `CANCELLED` | No | — |
| `isFeatured` | boolean | No | — |
| `serviceId` | int | No | ID service, atau `null` untuk unlink |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "event": {
      "id": 1,
      "title": "Festival Musik 2027",
      "slug": "festival-musik-2026",
      "description": "...",
      "coverImage": "https://...",
      "venue": "Taman Kota 2",
      "eventDate": "2027-06-15T00:00:00Z",

      "status": "PAST",
      "isFeatured": false,
      "serviceId": 1,
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / minimal satu field harus dikirim |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Event tidak ditemukan |

---

### `DELETE /admin/events/:id`

Hapus event. Hanya `ADMIN`.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": 1
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Event tidak ditemukan |

---

## Event Classes

Kelas tiket per event (misal: "VIP", "Regular", "Student"). Tiap kelas punya
harga, kapasitas, lokasi, benefit, dan gambar. Harga per pembelian diambil
dari `EventClass.price`.

### `GET /events/:id/classes`

Daftar kelas tiket untuk satu event. Publik. Event berstatus `DRAFT` tidak
dipaparkan (404).

**Response `200`**
```json
{
  "success": true,
  "data": {
    "classes": [
      {
        "id": 1,
        "eventId": 5,
        "name": "VIP",
        "description": "Akses prioritas + merchandise",
        "location": "Stage A, Row 1",
        "benefits": ["Front row", "Meet & greet", "Exclusive merchandise"],
        "price": 500000,
        "capacity": 100,
        "image": "/uploads/vip-class.jpg",
        "soldCount": 42,
        "event": { "id": 5, "title": "Concert X", "slug": "concert-x", "status": "UPCOMING", "eventDate": "..." },
        "createdAt": "...",
        "updatedAt": "..."
      },
      {
        "id": 2,
        "eventId": 5,
        "name": "Regular",
        "description": null,
        "location": null,
        "benefits": [],
        "price": 200000,
        "capacity": 500,
        "image": null,
        "soldCount": 230,
        "event": { "id": 5, "title": "Concert X", "slug": "concert-x", "status": "UPCOMING", "eventDate": "..." },
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `404` | Event tidak ditemukan / status DRAFT |

---

### `POST /events/admin/:id/classes`

Buat kelas tiket baru untuk event. Hanya `ADMIN`.

Menerima dua format:
- **`multipart/form-data`** — untuk upload file gambar kelas
- **`application/json`** — tanpa file (image berupa string URL atau kosong)

**Request Body (JSON)**

| Field | Tipe | Wajib | Validasi |
|-------|------|-------|----------|
| `name` | string | Ya | 2–100 karakter, unik per event |
| `description` | string | No | Maks 500 karakter |
| `location` | string | No | Maks 200 karakter. Lokasi/venue spesifik untuk kelas ini |
| `benefits` | string[] | No | Array string, maks 200 karakter per item |
| `price` | int | No | Default 0 |
| `capacity` | int/null | No | `null` = tak terbatas |
| `image` | string (URL) / file (image) | No | URL string (JSON) atau file PNG/JPEG/WebP maks 2MB (multipart) |

**Response `201`**
```json
{
  "success": true,
  "data": {
    "eventClass": {
      "id": 3,
      "eventId": 5,
      "name": "Student",
      "description": null,
      "location": "Zona C",
      "benefits": ["Deket panggung"],
      "price": 100000,
      "capacity": 200,
      "image": "/uploads/class-3.jpg",
      "soldCount": 0,
      "event": { "id": 5, "title": "Concert X", "slug": "concert-x", "status": "UPCOMING", "eventDate": "..." },
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / capacity negatif / file tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Event tidak ditemukan |
| `409` | Nama kelas sudah ada di event ini |

---

### `PATCH /events/admin/classes/:classId`

Update kelas tiket. Hanya `ADMIN`. Field yang dikirim saja yang berubah.

Menerima dua format:
- **`multipart/form-data`** — untuk upload file gambar kelas baru
- **`application/json`** — tanpa file (image berupa string URL atau `null` untuk hapus)

**Request Body (JSON)**

| Field | Tipe | Validasi |
|-------|------|----------|
| `name` | string | 2–100 karakter, unik per event |
| `description` | string | Maks 500 karakter |
| `location` | string | Maks 200 karakter |
| `benefits` | string[] | Array string, maks 200 karakter per item |
| `price` | int | Non-negatif |
| `capacity` | int/null | `null` = tak terbatas |
| `image` | string (URL) / file (image) / null | URL, file, atau `null` untuk hapus |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "eventClass": {
      "id": 3,
      "eventId": 5,
      "name": "Student",
      "description": null,
      "location": "Zona C, Row 5",
      "benefits": ["Deket panggung", "Free parking"],
      "price": 120000,
      "capacity": 200,
      "image": "/uploads/class-3-new.jpg",
      "soldCount": 15,
      "event": { "id": 5, "title": "Concert X", "slug": "concert-x", "status": "UPCOMING", "eventDate": "..." },
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / tidak ada field yang diupdate / file tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Kelas tidak ditemukan |
| `409` | Nama kelas sudah ada di event terkait |

---

### `DELETE /events/admin/classes/:classId`

Hapus kelas tiket. Hanya `ADMIN`. All tickets untuk kelas ini ikut terhapus
(cascade via `onDelete: Cascade`).

**Response `200`**
```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": 3
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Kelas tidak ditemukan |

---

## Tickets

Tiket terbeli per user. Kode tiket (8 karakter alphanumeric) digunakan untuk
verifikasi masuk di event.

### `POST /tickets`

Beli tiket. Semua role terautentikasi (`USER`, `STAFF`, `ADMIN`).
Tiket dibuat status `PENDING` — user harus bayar dulu sebelum bisa di-scan.

**Request Body**

| Field | Tipe | Wajib | Validasi |
|-------|------|-------|----------|
| `eventClassId` | int | Ya | Harus ada di DB |
| `quantity` | int | Ya | 1–10 per transaksi |

**Guard otomatis:**
- Event berstatus `DRAFT`/`PAST`/`CANCELLED` → `400`
- `quantity` melebihi sisa kapasitas → `400`

> Setiap tiket di-generate sebagai **1 kode unik per lembar**.
> `quantity: 3` → response berisi **3 tiket**, masing-masing punya `code` berbeda.
> Semua tiket status `PENDING` sampai payment `PAID` via webhook Midtrans.

**Response `201`**
```json
{
  "success": true,
  "data": {
    "tickets": [
      {
        "id": 1,
        "code": "K78FEQEU",
        "unitPrice": 200000,
        "total": 200000,
        "status": "PENDING",
        "checkedInAt": null,
        "checkedInBy": null,
        "createdAt": "..."
      }
    ],
    "payment": {
      "id": 1,
      "orderRef": "a1b2c3d4e5f6...",
      "amount": 200000,
      "status": "PENDING",
      "snapUrl": "https://snap.sandbox.midtrans.net/abc123...",
      "expiredAt": "2026-12-18T06:30:00.000Z",
      "ticketIds": [1, 2, 3]
    },
    "snapUrl": "https://snap.sandbox.midtrans.net/abc123..."
  }
}
```

> `snapUrl` = URL Midtrans snapshot page (untuk redirect user ke payment page).
> Jika `MIDTRANS_CLIENT_ID` belum terisi di `.env`, `snapUrl` = `null` dan
> admin harus manual tandai PAID via `PATCH /payments/admin/:id`.

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / event tidak bisa dibeli / kapasitas penuh |
| `401` | Token hilang / tidak valid |
| `404` | Kelas event tidak ditemukan |
| `409` | Gagal generate kode unik (sangat jarang) |

---

### `GET /tickets`

Daftar tiket milik user yang sedang login.

**Query Parameters**

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `eventClassId` | int | Filter per kelas |
| `status` | `PENDING` / `ACTIVE` / `CHECKED_IN` / `EXPIRED` | Filter per status |
| `page` | int | Default 1 |
| `per_page` | int | Default 10, maks 100 |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "tickets": [
      {
        "id": 1,
        "code": "K78FEQEU",
        "unitPrice": 200000,
        "total": 200000,
        "status": "ACTIVE",
        "checkedInAt": null,
        "checkedInBy": null,
        "createdAt": "...",
        "user": { "id": 22, "name": "Ticket User", "email": "...", "avatar": null },
        "eventClass": {
          "id": 8,
          "name": "Regular",
          "price": 200000,
          "capacity": 50,
          "soldCount": 3,
          "event": { "id": 13, "title": "Concert X", "slug": "concert-x", "status": "UPCOMING", "eventDate": "...", "venue": "..." }
        }
      }
    ]
  },
  "meta": { "page": 1, "perPage": 10, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

---

### `GET /tickets/admin`

Daftar semua tiket (global). Hanya `ADMIN`. Berguna untuk dashboard admin.

**Query Parameters**

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `eventClassId` | int | Filter per kelas |
| `userId` | int | Filter per user |
| `status` | `ACTIVE` / `CHECKED_IN` / `EXPIRED` | Filter per status |
| `code` | string | Cari kode tiket (case-insensitive, tanpa dash) |
| `page` | int | Default 1 |
| `per_page` | int | Default 10, maks 100 |

**Response `200`**

Sama dengan `GET /tickets`, tapi tanpa filter user — semua tiket termasuk.

```json
{
  "success": true,
  "data": {
    "tickets": [
      {
        "id": 1,
        "code": "K78FEQEU",
        "unitPrice": 200000,
        "total": 200000,
        "status": "ACTIVE",
        "checkedInAt": null,
        "checkedInBy": null,
        "createdAt": "...",
        "user": { "id": 22, "name": "Ticket User", "email": "...", "avatar": null },
        "eventClass": {
          "id": 8,
          "name": "Regular",
          "price": 200000,
          "capacity": 50,
          "soldCount": 3,
          "event": { "id": 13, "title": "Concert X", "slug": "concert-x", "status": "UPCOMING", "eventDate": "...", "venue": "..." }
        }
      }
    ]
  },
  "meta": { "page": 1, "perPage": 10, "total": 5, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Query parameter tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |

---

### `GET /tickets/:id`

Detail satu tiket. Hanya pemilik atau `ADMIN`.

**Response `200`**

Sama dengan satu elemen `tickets` di `GET /tickets`.

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Bukan pemilik dan bukan `ADMIN` |
| `404` | Tiket tidak ditemukan |

---

### `GET /tickets/:id/download`

Unduh tiket dalam format **PDF** (A5 landscape, 1 halaman) lengkap dengan QR code — seperti e-ticket event.

**Akses:** `STAFF` dan `ADMIN` boleh mengunduh tiket siapa pun; `USER` hanya tiket miliknya sendiri. Wajib login.

**Path Params**

| Param | Tipe | Keterangan |
|-------|------|------------|
| `id` | integer | ID tiket |

**Response `200`** — bukan JSON, melainkan file PDF langsung:

```
Content-Type: application/pdf
Content-Disposition: attachment; filename="tiket-59SWWMMY.pdf"
Content-Length: 13530
```

Desain mengikuti tema frontend (Ticket Pass): latar cream, aksen oranye, font **Fraunces** (judul) + **JetBrains Mono** (isi). Kartu putih dengan garis perforasi putus-putus di antara kolom kiri dan panel kanan.

| Area | Isi |
|------|-----|
| Kolom kiri | Judul event (Fraunces), kelas tiket (oranye), venue, tanggal (`dd/mm/yyyy hh:mm`), `PURCHASED` (tanggal beli), `PRICE` (total), `BENEFITS` (bila ada), `PURCHASED BY` (nama + email pembeli), footer "Present this ticket at the gate · one code per entry" |
| Tengah (sebelah kiri perforasi) | QR code dari `ticket.code` + label `SCAN AT ENTRY` |
| Panel kanan (tint oranye muda) | `TICKET CODE` (kotak kode mono, letter-spaced), status badge berwarna (`PENDING` amber / `ACTIVE` green / `CHECKED_IN` blue / `EXPIRED` red), `PAYMENT` (orderRef, Midtrans, status, tanggal bayar bila ada, catatan bila masih PENDING) |

> Pembayaran terkait dicari lewat field `ticketIds` (JSON string) di tabel `payments` — relasi Prisma `Payment.tickets` kosong.
> QR dibuat dari `ticket.code` (8 karakter), sehingga kode yang sama dengan yang di-scan di gerbang.
> Font Fraunces & JetBrains Mono di-bundle di `backend/src/utils/fonts/`.

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | `USER` mencoba mengunduh tiket milik orang lain |
| `404` | Tiket tidak ditemukan |

---

### `POST /tickets/verify`

Staff/admin scan kode tiket di gerbang masuk event. Hanya `ADMIN` atau `STAFF`.

**Request Body**

| Field | Tipe | Wajib | Validasi |
|-------|------|-------|----------|
| `code` | string | Ya | 4–20 karakter. Format `XXXX-XXXX` (dengan dash) atau `XXXXXXXX` (tanpa dash) keduanya diterima. |

**Alur verifikasi:**
1. Kode dinormalisasi (uppercase, strip dash) lalu dicari di DB.
2. Event yang terkait dicek — hanya `UPCOMING` atau `ONGOING` yang membolehkan scan.
3. Jika tiket sudah `CHECKED_IN` → response tetap `200` dengan `alreadyCheckedIn: true`,
   `checkedInAt`, dan `checkedInBy` (objek user staff yang pertama kali scan).
4. Jika tiket `EXPIRED` → `400`.
5. Jika `ACTIVE` → diubah ke `CHECKED_IN`, `checkedInAt` dan `checkedInBy` diisi.

**Response `200` — scan baru (ticket `ACTIVE` → `CHECKED_IN`)**
```json
{
  "success": true,
  "data": {
    "ticket": {
      "id": 1,
      "code": "K78FEQEU",
      "unitPrice": 200000,
      "total": 200000,
      "status": "CHECKED_IN",
      "checkedInAt": "2026-12-16T06:48:15.120Z",
      "checkedInBy": 17,
      "createdAt": "...",
      "user": { "id": 22, "name": "Ticket User", "email": "...", "avatar": null },
      "eventClass": {
        "id": 8,
        "name": "Regular",
        "price": 200000,
        "capacity": 50,
        "soldCount": 3,
        "event": { "id": 13, "title": "Concert X", "slug": "concert-x", "status": "UPCOMING", "eventDate": "...", "venue": "..." }
      }
    },
    "alreadyCheckedIn": false,
    "event": { "id": 13, "title": "Concert X", "status": "UPCOMING", "eventDate": "..." },
    "eventClass": { "id": 8, "name": "Regular", "price": 200000, "capacity": 50, "soldCount": 3 }
  }
}
```

**Response `200` — double scan (ticket sudah `CHECKED_IN`)**

`checkedInBy` di response level data berisi **objek staff** (bukan hanya id),
`checkedInAt` menunjukkan kapan pertama kali di-scan.

```json
{
  "success": true,
  "data": {
    "ticket": {
      "id": 1,
      "code": "K78FEQEU",
      "unitPrice": 200000,
      "total": 200000,
      "status": "CHECKED_IN",
      "checkedInAt": "2026-12-16T06:48:15.120Z",
      "checkedInBy": 17,
      "createdAt": "...",
      "user": { "id": 22, "name": "Ticket User", "email": "...", "avatar": null },
      "eventClass": { "id": 8, "name": "Regular", "price": 200000, "capacity": 50, "soldCount": 3 }
    },
    "alreadyCheckedIn": true,
    "checkedInAt": "2026-12-16T06:48:15.120Z",
    "checkedInBy": {
      "id": 17,
      "name": "Staff A",
      "email": "staffa@rvmgmt.com",
      "role": "ADMIN",
      "status": "ACTIVE",
      "avatar": null,
      "createdAt": "...",
      "updatedAt": "..."
    },
    "event": { "id": 13, "title": "Concert X", "status": "UPCOMING", "eventDate": "..." },
    "eventClass": { "id": 8, "name": "Regular", "price": 200000, "capacity": 50, "soldCount": 3 }
  }
}
```

> Jika `checkedInBy` di ticket belum diisi (misal scan via script lama),
> `checkedInBy` di response = `null`.

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / event bukan UPCOMING-ONGOING / tiket PENDING (belum dibayar) / tiket EXPIRED |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` / `STAFF` |
| `404` | Kode tiket tidak ditemukan |

---

## Payments

Modul pembayaran via Midtrans (sandbox). Setiap `POST /tickets` otomatis
membuat 1 Payment record. Status Payment: `PENDING` → `PAID` | `EXPIRED` | `FAILED`.

### `GET /payments`

Daftar payment milik user yang sedang login. Semua role terautentikasi.

**Query Parameters**

| Parameter | Tipe | Default | Keterangan |
|-----------|------|---------|------------|
| `status` | `PENDING` / `PAID` / `EXPIRED` / `FAILED` | — | Filter status |
| `page` | int | `1` | Halaman |
| `per_page` | int | `10` | Item per halaman (maks 100) |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "payments": [
      {
        "id": 1,
        "orderRef": "a1b2c3d4e5f6...",
        "amount": 500000,
        "status": "PENDING",
        "snapUrl": "https://snap.sandbox.midtrans.net/abc123...",
        "paidAt": null,
        "expiredAt": "2026-12-18T06:30:00.000Z",
        "ticketIds": [101, 102, 103],
        "user": { "id": 2, "name": "Ticket User", "email": "...", "avatar": null },
        "tickets": [
          {
            "id": 101,
            "code": "K78FEQEU",
            "status": "PENDING",
            "unitPrice": 200000,
            "total": 200000,
            "eventClass": { "id": 8, "name": "Regular", "price": 200000, "event": { "title": "Concert X", "status": "UPCOMING" } }
          }
        ],
        "createdAt": "..."
      }
    ]
  },
  "meta": { "page": 1, "perPage": 10, "total": 1, "totalPages": 1 }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Query parameter tidak valid |
| `401` | Token hilang / tidak valid |

---

### `GET /payments/:id`

Detail satu payment. Owner atau `ADMIN`.

**Response `200`** — bentuk yang sama dengan satu elemen `payments` di `GET /payments`.

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Bukan owner dan bukan `ADMIN` |
| `404` | Payment tidak ditemukan |

---

### `POST /payments/:id/refresh`

Poll status payment ke Midtrans (untuk fallback jika webhook terlambat).
Owner atau `ADMIN`. Hanya bisa dipanggil saat payment masih `PENDING`.

**Response `200`**
```json
{
  "success": true,
  "data": {
    "payment": {
      "id": 1,
      "orderRef": "a1b2c3d4e5f6...",
      "amount": 500000,
      "status": "PAID",
      "paidAt": "2026-12-18T05:10:00.000Z",
      "ticketIds": [101, 102, 103],
      "refreshed": true
    }
  }
}
```

> `refreshed: false` berarti status belum berubah (masih `PENDING`).
> Jika `MIDTRANS_CLIENT_ID` belum terisi di `.env`, endpoint ini
> mengembalikan `400` — gunakan `PATCH /payments/admin/:id` sebagai gantinya.

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Gateway belum dikonfigurasi / payment bukan PENDING |
| `401` | Token hilang / tidak valid |
| `403` | Bukan owner dan bukan `ADMIN` |
| `404` | Payment tidak ditemukan |

---

### `GET /payments/admin`

Daftar semua payment. **Hanya `ADMIN`.**

**Query Parameters**

| Parameter | Tipe | Default | Keterangan |
|-----------|------|---------|------------|
| `status` | `PENDING` / `PAID` / `EXPIRED` / `FAILED` | — | Filter status |
| `userId` | int | — | Filter per user |
| `orderRef` | string | — | Cari by order reference |
| `page` | int | `1` | Halaman |
| `per_page` | int | `10` | Item per halaman (maks 100) |

**Response `200`** — sama dengan `GET /payments` tapi tanpa filter user.

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Query parameter tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |

---

### `PATCH /payments/admin/:id`

Admin manual tandai payment. **Hanya `ADMIN`.** Bisa untuk:
- Menandai `PAID` (edge case: webhook gagal tapi user sudah bayar)
- Menandai `EXPIRED` (edge case: webhook terlambat, PENDING sudah lama)

**Request Body**

| Field | Tipe | Validasi |
|-------|------|----------|
| `status` | `PAID` / `EXPIRED` | Hanya payment yang masih `PENDING` yang bisa di-update |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "payment": {
      "id": 1,
      "orderRef": "a1b2c3d4e5f6...",
      "amount": 500000,
      "status": "PAID",
      "paidAt": "2026-12-18T06:00:00.000Z",
      "ticketIds": [101, 102, 103]
    }
  }
}
```

> `status=PAID` → semua ticket terkait → `ACTIVE`.
> `status=EXPIRED` → semua ticket terkait → `EXPIRED`, `soldCount` di-release.

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Status tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Payment tidak ditemukan |
| `409` | Payment sudah bukan `PENDING` (sudah diproses) |

---

### `POST /payments/webhook`

Callback dari Midtrans server. **Publik (tanpa JWT auth)** — verifikasi
dilakukan via `x-signature` header (SHA-256 + HMAC-SHA256 raw body).

> Endpoint ini **tidak di-proteksi rate limiter** karena dipanggil
> oleh server Midtrans, bukan oleh user.

**Body (dari Midtrans)**
```json
{
  "order_id": "a1b2c3d4e5f6...",
  "transaction_status": "settle",
  "transaction_time": "2026-12-18T05:10:00.000Z",
  "payment_type": "gopay"
}
```

**Mapping `transaction_status` Midtrans → status lokal:**

| `transaction_status` | Payment.status | Aksi |
|----------------------|----------------|------|
| `settle` | `PAID` | tickets → `ACTIVE` |
| `expire` | `EXPIRED` | tickets → `EXPIRED`, `soldCount` decrement |
| `cancel` / `fail` | `FAILED` | tickets → `EXPIRED`, `soldCount` decrement |

**Response `200`**
```json
{ "success": true, "data": { "received": true } }
```

> Response selalu `200` (agar Midtrans tidak retry). Jika signature gagal → `401`.
> Jika payment sudah bukan `PENDING` → response tetap `200` dengan `idempotent: true`.

---

## Services

### `GET /services`

Daftar semua service (untuk dropdown filter event di landing page).

**Response `200`**
```json
{
  "success": true,
  "data": {
    "services": [
      {
        "id": 1,
        "name": "Event Planning",
        "slug": "event-planning",
        "description": "Layanan perencanaan event",
        "icon": "https://.../icon.png",
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  },
  "meta": { "page": 1, "perPage": 50, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

---

### `GET /admin/services`

Daftar semua service. Hanya `ADMIN`.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "services": [
      {
        "id": 1,
        "name": "Event Planning",
        "slug": "event-planning",
        "description": "Layanan perencanaan event",
        "icon": "https://.../icon.png",
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  },
  "meta": { "page": 1, "perPage": 50, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |

---

### `POST /admin/services`

Buat service baru. Hanya `ADMIN`.

Menerima dua format:
- **`multipart/form-data`** — untuk upload file icon langsung
- **`application/json`** — tanpa file (icon kosong atau string)

**Request (JSON)**

```json
{
  "name": "Event Planning",
  "slug": "event-planning",
  "description": "Layanan perencanaan event",
  "icon": "https://example.com/icon.png"
}
```

**Request (multipart/form-data)**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | Ya | Min 1 karakter |
| `slug` | string | No | Otomatis digenerate dari `name` jika tidak dikirim |
| `description` | string | No | — |
| `icon` | file (image) | No | PNG, JPEG, WebP — maks 2MB |

| Field | Tipe | Wajib | Validasi |
|-------|------|-------|----------|
| `name` | string | Ya | Min 1 karakter |
| `slug` | string | No | Otomatis digenerate dari `name` jika tidak dikirim |
| `description` | string | No | — |
| `icon` | string / file | No | URL string (JSON) atau file image PNG/JPEG/WebP maks 2MB (multipart) |

**Response `201`**

```json
{
  "success": true,
  "data": {
    "service": {
      "id": 1,
      "name": "Event Planning",
      "slug": "event-planning",
      "description": "Layanan perencanaan event",
      "icon": "https://.../icon.png",
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `409` | Slug sudah ada |

---

### `PATCH /admin/services/:id`

Update service. Hanya `ADMIN`. Semua field optional, minimal satu harus dikirim.

Menerima dua format:
- **`multipart/form-data`** — untuk upload file icon baru
- **`application/json`** — tanpa file (icon string URL atau `null` untuk hapus)

**Request (JSON)**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | No | Min 1 karakter |
| `slug` | string | No | Harus unique |
| `description` | string | No | — |
| `icon` | string (URL) / file | No | URL valid, `null` untuk hapus, atau file image PNG/JPEG/WebP maks 2MB (multipart) |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "service": {
      "id": 1,
      "name": "Event Planning v2",
      "slug": "event-planning",
      "description": "...",
      "icon": "https://.../new-icon.png",
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / minimal satu field harus dikirim |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Service tidak ditemukan |
| `409` | Slug sudah ada |

---

### `DELETE /admin/services/:id`

Hapus service. Hanya `ADMIN`.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": 1
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Service tidak ditemukan |
| `409` | Ada event yang masih terkait dengan service ini |

---

## Company

### `GET /company`

Profil perusahaan (singleton). 404 jika belum di-seed (`npm run seed`).

**Response `200`**
```json
{
  "success": true,
  "data": {
    "company": {
      "id": 1,
      "name": "RVN Management",
      "tagline": "Event Organizer & Digital Ticketing",
      "about": "RVN Management adalah event organizer terkemuka.",
      "logo": "/uploads/1234-abc1234.png",
      "address": "Jl. Sudirman No. 1, Jakarta",
      "phone": "+6281234567890",
      "email": "info@rvmgmt.com",
      "website": "https://rvmgmt.com",
      "socialLinks": {
        "facebook": "https://facebook.com/rvmgmt",
        "instagram": "https://instagram.com/rvmgmt"
      },
      "mission": "Membuat event yang berkesan",
      "vision": "Menjadi event organizer terbaik di Indonesia",
      "services": [
        { "id": 1, "name": "Event Planning", "slug": "event-planning", "description": null, "icon": null },
        { "id": 2, "name": "Digital Ticketing", "slug": "digital-ticketing", "description": null, "icon": null }
      ],
      "updatedAt": "..."
    }
  }
}
```

> `data.company.services` selalu berisi **seluruh** service terdaftar (diambil langsung dari tabel `services`, terurut by `name`). Tidak perlu link manual — setiap service baru yang dibuat via `POST /services/admin` otomatis tampil di sini. Untuk menghapus, hapus service-nya via `DELETE /services/admin/:id`.
>
> `logo` berisi path file upload (mis. `/uploads/...`) atau string URL, tergantung bagaimana di-set via `PATCH /admin/company`.

---

### `GET /admin/company`

Profil perusahaan (singleton). Hanya `ADMIN`. 404 jika belum di-seed.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "company": {
      "id": 1,
      "name": "RVN Management",
      "tagline": "Event Organizer & Digital Ticketing",
      "about": "RVN Management adalah event organizer terkemuka.",
      "logo": "/uploads/1234-abc1234.png",
      "address": "Jl. Sudirman No. 1, Jakarta",
      "phone": "+6281234567890",
      "email": "info@rvmgmt.com",
      "website": "https://rvmgmt.com",
      "socialLinks": {
        "facebook": "https://facebook.com/rvmgmt",
        "instagram": "https://instagram.com/rvmgmt"
      },
      "mission": "Membuat event yang berkesan",
      "vision": "Menjadi event organizer terbaik di Indonesia",
      "services": [
        { "id": 1, "name": "Event Planning", "slug": "event-planning", "description": null, "icon": null },
        { "id": 2, "name": "Digital Ticketing", "slug": "digital-ticketing", "description": null, "icon": null }
      ],
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Company profile belum dibuat |

---

### `PATCH /admin/company`

Update profil perusahaan. Hanya `ADMIN`. Semua field optional, minimal satu harus dikirim.

> Company profile adalah **singleton** yang dibuat lewat seed (`npm run seed`), bukan via API. Tidak ada `POST /admin/company`. Jika belum di-seed, semua endpoint company mengembalikan `404`. Gunakan `PATCH` ini untuk mengubah profilnya.

Menerima dua format:
- **`application/json`** — logo berupa string URL atau `null`
- **`multipart/form-data`** — logo berupa file (PNG, JPEG, WebP, maks 2MB)

**Request (JSON)**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | No | Min 1 karakter |
| `tagline` | string | No | — |
| `about` | string | No | — |
| `logo` | string (URL) | No | URL valid, atau `null` untuk hapus |
| `address` | string | No | — |
| `phone` | string | No | Maks 20 karakter |
| `email` | string | No | Format email valid |
| `website` | string (URL) | No | URL valid, atau `null` untuk hapus |
| `socialLinks` | object | No | `{ "platform": "url" }` |
| `mission` | string | No | — |
| `vision` | string | No | — |

**Request (multipart/form-data)**

Field yang sama, tapi `logo` bisa berupa **file** (bukan URL string):

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `logo` | file (image) | No | PNG, JPEG, WebP — maks 2MB |

> `services` tidak bisa diubah lewat endpoint ini — selalu berisi seluruh service yang terdaftar.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "company": {
      "id": 1,
      "name": "RVN Management",
      "tagline": "Tagline Baru",
      "about": "...",
      "logo": "/uploads/1234-abc1234.png",
      "address": "...",
      "phone": "...",
      "email": "...",
      "website": "...",
      "socialLinks": { "facebook": "..." },
      "mission": "...",
      "vision": "...",
      "services": [
        { "id": 1, "name": "Event Planning", "slug": "event-planning", "description": null, "icon": null }
      ],
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / minimal satu field harus dikirim |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Company profile belum dibuat |

---

## Testimonials

### `GET /testimonials`

Daftar testimoni klien.

**Query Parameters**

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `featured` | `true` / `false` | Filter testimoni featured / non-featured |
| `page` | int | Default 1 |
| `per_page` | int | Default 10 |

**Response `200`**
```json
{
  "success": true,
  "data": {
    "testimonials": [
      {
        "id": 1,
        "name": "Client A",
        "role": "CEO PT. Maju",
        "content": "Layanan event organizer yang profesional dan tepat waktu.",
        "avatar": "https://.../avatar.jpg",
        "rating": 5,
        "isFeatured": true,
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  },
  "meta": { "page": 1, "perPage": 10, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

---

### `GET /testimonials/:id`

Detail satu testimoni. 404 jika tidak ditemukan.

---

### `GET /admin/testimonials`

Daftar semua testimoni. Hanya `ADMIN`.

**Query Parameters**

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `featured` | `true` / `false` | Filter testimoni featured / non-featured |
| `page` | int | Default 1 |
| `per_page` | int | Default 10, maks 100 |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "testimonials": [
      {
        "id": 1,
        "name": "Client A",
        "role": "CEO PT. Maju",
        "content": "Layanan event organizer yang profesional.",
        "avatar": "https://.../avatar.jpg",
        "rating": 5,
        "isFeatured": true,
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  },
  "meta": { "page": 1, "perPage": 10, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Query parameter tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |

---

### `POST /admin/testimonials`

Buat testimoni baru. Hanya `ADMIN`.

Menerima dua format:
- **`multipart/form-data`** — untuk upload file avatar langsung
- **`application/json`** — tanpa file (avatar string URL)

**Request Body (JSON)**

```json
{
  "name": "Client A",
  "role": "CEO PT. Maju",
  "content": "Layanan event organizer yang profesional.",
  "avatar": "https://example.com/avatar.jpg",
  "rating": 5,
  "isFeatured": true
}
```

| Field | Tipe | Wajib | Validasi |
|-------|------|-------|----------|
| `name` | string | Ya | Min 2 karakter |
| `role` | string | No | Maks 200 karakter |
| `content` | string | Ya | Min 1 karakter |
| `avatar` | string | No | URL valid (JSON) atau path hasil upload file (multipart) |
| `rating` | int (1–5) | No | Default: 5 |
| `isFeatured` | boolean | No | Default: `false` |

**Request (multipart/form-data)**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | Ya | Min 2 karakter |
| `role` | string | No | Maks 200 karakter |
| `content` | string | Ya | Min 1 karakter |
| `avatar` | file (image) | No | PNG, JPEG, WebP — maks 2MB |
| `rating` | int (1–5) | No | Default: 5 |
| `isFeatured` | boolean | No | Default: `false` |

**Response `201`**

```json
{
  "success": true,
  "data": {
    "testimonial": {
      "id": 1,
      "name": "Client A",
      "role": "CEO PT. Maju",
      "content": "Layanan event organizer yang profesional.",
      "avatar": "https://...",
      "rating": 5,
      "isFeatured": true,
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |

---

### `PATCH /admin/testimonials/:id`

Update testimoni. Hanya `ADMIN`. Semua field optional, minimal satu harus dikirim.

Menerima dua format:
- **`multipart/form-data`** — untuk upload file avatar baru
- **`application/json`** — tanpa file (avatar string URL atau `null` untuk hapus)

**Request Body (JSON)**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | No | Min 2 karakter |
| `role` | string | No | Maks 200 karakter |
| `content` | string | No | Min 1 karakter |
| `avatar` | string / `null` | No | URL valid, `null` untuk hapus, atau path hasil upload file (multipart) |
| `rating` | int (1–5) | No | — |
| `isFeatured` | boolean | No | — |

**Request (multipart/form-data)**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `name` | string | No | Min 2 karakter |
| `role` | string | No | Maks 200 karakter |
| `content` | string | No | Min 1 karakter |
| `avatar` | file (image) | No | PNG, JPEG, WebP — maks 2MB |
| `rating` | int (1–5) | No | — |
| `isFeatured` | boolean | No | — |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "testimonial": {
      "id": 1,
      "name": "Client A",
      "role": "CEO PT. Maju",
      "content": "Update testimoni.",
      "avatar": "https://...",
      "rating": 5,
      "isFeatured": false,
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / minimal satu field harus dikirim |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Testimoni tidak ditemukan |

---

### `DELETE /admin/testimonials/:id`

Hapus testimoni. Hanya `ADMIN`.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": 1
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Testimoni tidak ditemukan |

---

## FAQ

### `GET /faq`

Daftar semua FAQ (tanpa paginasi, urut `category asc, sort_order asc`).

**Response `200`**
```json
{
  "success": true,
  "data": {
    "faqs": [
      {
        "id": 1,
        "question": "Bagaimana cara membeli tiket?",
        "answer": "Klik tombol beli, pilih jumlah tiket, lalu selesaikan pembayaran.",
        "category": "TICKETING",
        "sortOrder": 1,
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  }
}
```

---

### `GET /faq/:id`

Detail satu FAQ. 404 jika tidak ditemukan.

---

### `GET /admin/faq`

Daftar semua FAQ termasuk yang tersembunyi. Hanya `ADMIN`.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "faqs": [
      {
        "id": 1,
        "question": "Bagaimana cara membeli tiket?",
        "answer": "Klik tombol beli, pilih jumlah tiket, lalu selesaikan pembayaran.",
        "category": "TICKETING",
        "sortOrder": 1,
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |

---

### `POST /admin/faq`

Buat FAQ baru. Hanya `ADMIN`.

**Request Body**

```json
{
  "question": "Bagaimana cara membeli tiket?",
  "answer": "Klik tombol beli, pilih jumlah tiket, lalu selesaikan pembayaran.",
  "category": "TICKETING",
  "sortOrder": 1
}
```

| Field | Tipe | Wajib | Validasi |
|-------|------|-------|----------|
| `question` | string | Ya | Min 1 karakter |
| `answer` | string | Ya | Min 1 karakter |
| `category` | `TICKETING` / `EVENTS` / `ACCOUNTS` / `PAYMENT` / `GENERAL` | No | Default: `GENERAL` |
| `sortOrder` | int | No | Default: 0 |

**Response `201`**

```json
{
  "success": true,
  "data": {
    "faq": {
      "id": 1,
      "question": "Bagaimana cara membeli tiket?",
      "answer": "Klik tombol beli, pilih jumlah tiket, lalu selesaikan pembayaran.",
      "category": "TICKETING",
      "sortOrder": 1,
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |

---

### `PATCH /admin/faq/:id`

Update FAQ. Hanya `ADMIN`. Semua field optional, minimal satu harus dikirim.

**Request Body**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `question` | string | No | Min 1 karakter |
| `answer` | string | No | Min 1 karakter |
| `category` | `TICKETING` / `EVENTS` / `ACCOUNTS` / `PAYMENT` / `GENERAL` | No | — |
| `sortOrder` | int | No | — |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "faq": {
      "id": 1,
      "question": "Bagaimana cara membeli tiket?",
      "answer": "Jawaban diperbarui.",
      "category": "TICKETING",
      "sortOrder": 2,
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid / minimal satu field harus dikirim |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | FAQ tidak ditemukan |

---

### `DELETE /admin/faq/:id`

Hapus FAQ. Hanya `ADMIN`.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": 1
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | FAQ tidak ditemukan |

---

## Contact

### `POST /contact`

Submit form kontak (publik, tanpa auth).

**Request Body**
```json
{
  "name": "Pengguna",
  "email": "user@example.com",
  "phone": "+6281234567890",
  "subject": "Booking Event",
  "message": "Saya ingin booking event di bulan depan."
}
```

| Field | Tipe | Wajib | Validasi |
|-------|------|-------|----------|
| `name` | string | Ya | 2–200 karakter |
| `email` | string | Ya | Format email valid |
| `phone` | string | No | Maks 20 karakter |
| `subject` | string | No | Maks 200 karakter |
| `message` | string | Ya | Min 10 karakter |

**Response `201`**
```json
{
  "success": true,
  "data": {
    "message": "Pesan terkirim. Kami akan segera menghubungi Anda."
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Body tidak valid (zod validation) |
| `429` | Rate limit tercapai |

---

### `GET /admin/contact`

Daftar pesan kontak. Hanya `ADMIN`.

**Query Parameters**

| Parameter | Tipe | Keterangan |
|-----------|------|------------|
| `is_read` | `true` / `false` | Filter status baca |
| `page` | int | Default 1 |
| `per_page` | int | Default 10, maks 100 |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "messages": [
      {
        "id": 1,
        "name": "Pengguna",
        "email": "user@example.com",
        "phone": "+6281234567890",
        "subject": "Booking Event",
        "message": "Saya ingin booking event di bulan depan.",
        "isRead": false,
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  },
  "meta": { "page": 1, "perPage": 10, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | Query parameter tidak valid |
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |

---

### `PATCH /admin/contact/:id`

Tandai pesan sebagai sudah dibaca. Hanya `ADMIN`.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "message": {
      "id": 1,
      "name": "Pengguna",
      "email": "user@example.com",
      "phone": "+6281234567890",
      "subject": "Booking Event",
      "message": "Saya ingin booking event di bulan depan.",
      "isRead": true,
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Pesan tidak ditemukan |

---

### `DELETE /admin/contact/:id`

Hapus pesan kontak. Hanya `ADMIN`.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "deleted": true,
    "id": 1
  }
}
```

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `401` | Token hilang / tidak valid |
| `403` | Role bukan `ADMIN` |
| `404` | Pesan tidak ditemukan |

---

## Upload

### `POST /upload/avatar`

Upload file avatar (PNG, JPEG, WebP — maks 2MB). Auth: user yang sudah login.

**Request** — `multipart/form-data`

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `avatar` | file (binary) | Ya | Image: PNG, JPEG, WebP (maks 2MB) |

**Response `201`**
```json
{
  "success": true,
  "data": {
    "avatar": "/uploads/1702570000000-abc123def.png",
    "filename": "1702570000000-abc123def.png",
    "size": 245760
  }
}
```

Endpoint ini untuk upload file standalone. Untuk upload avatar langsung saat create/update user, gunakan `POST /users` atau `PATCH /users/:id` dengan format `multipart/form-data`.

**Error Responses**

| Kode | Kondisi |
|------|---------|
| `400` | File tidak ada, format tidak valid, atau file > 2MB |
| `401` | Tidak ada auth token |

---

## Error Reference

| Status Code | Kondisi Umum |
|-------------|-------------|
| `400` | Body tidak valid (zod validation failed) |
| `401` | Tidak ada token / token tidak valid / token expired |
| `403` | Role tidak cukup / akun di-deactivate |
| `404` | Route atau resource tidak ditemukan |
| `409` | Konflik (misal: email sudah terdaftar) |
| `429` | Terlalu banyak request (rate limit) |
| `500` | Internal server error |
| `503` | Database tidak tersedia |

### Rate Limiting

- **Window:** 15 menit
- **Maks request:** 100 per window
- Response `429`:
```json
{
  "success": false,
  "error": { "message": "Too many requests, please try again later" }
}
```
