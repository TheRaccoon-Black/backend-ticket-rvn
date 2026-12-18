# Setup Guide — RVN Management Backend

## Prerequisites

- Node.js 18+
- MySQL 8.x
- Laragon atau setup lokal

## 1. Database

Buat database:

```sql
CREATE DATABASE tiket;
```

Buat `.env` di `backend/`:

```env
DATABASE_URL="mysql://root:@localhost:3306/tiket"
JWT_SECRET="ubah-ke-secret-acak-panjang"
JWT_EXPIRES_IN="7d"
PORT=3000
```

## 2. Install Dependencies

```bash
cd backend
npm install
```

## 3. Migrate Database

```bash
npx prisma migrate dev
```

Untuk production:

```bash
npx prisma migrate deploy
```

## 4. Create First Admin

Seed script membuat admin pertama. Email dan password bisa di-override via env:

```bash
# Default: admin@gmail.com / adminadmin123
node seed.js

# Custom:
ADMIN_EMAIL="boss@rvmgmt.com" ADMIN_PASSWORD="rahasia123" node seed.js
```

Atau via npm script:

```bash
npm run seed
```

## 5. Start Server

```bash
npm run dev
# atau
npm start
```

Server jalan di `http://localhost:3000`

## 6. Verify

```bash
curl http://localhost:3000/api/health
```

## Struktur Proyek

```
backend/
├── prisma/schema.prisma
├── src/
│   ├── config/
│   │   ├── database.js      # Prisma client
│   │   └── index.js        # env vars
│   ├── controllers/        # HTTP handlers
│   ├── middleware/         # auth, validate, error
│   ├── models/             # Prisma CRUD wrappers
│   ├── routes/             # Express routers
│   ├── services/           # Business logic
│   └── utils/              # Helpers
├── seed.js                 # Seed admin
└── package.json
```

## NPM Scripts

| Script | Keterangan |
|--------|------------|
| `npm run dev` | Jalankan dengan nodemon (auto-reload) |
| `npm start` | Jalankan server production |
| `npm run seed` | Buat admin pertama |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Jalankan migrasi dev |
| `npm run prisma:deploy` | Jalankan migrasi prod |
| `npm run prisma:studio` | Buka Prisma Studio |
