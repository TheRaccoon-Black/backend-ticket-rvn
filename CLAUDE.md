# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

`tiket` — a Node.js + Express + MySQL API for a ticketing/booking system.
Root: `C:\laragon\www\tiket\backend`
Database: MySQL (`tiket` db, MySQL 8 via Laragon)

## Commands

```bash
# Use Laragon's Node.js (v26.13.0)
NODE=/c/laragon/bin/nodejs/nodejs/node.exe

# Run the server
$NODE src/server.js                          # production
$NODE node_modules/nodemon/bin/nodemon.js src/server.js  # dev (auto-reload)

# Run migrations
$NODE src/migrate.js up       # apply pending migrations
$NODE src/migrate.js down     # rollback last migration
$NODE src/migrate.js status   # show migration status

# Install dependencies
/c/laragon/bin/nodejs/nodejs/node_modules/npm/bin/npm-cli.js install
```

## Architecture

**MVC with service layer:**

```
src/
├── app.js           # Express app setup (middleware, routes, error handler)
├── server.js        # Entry point, graceful shutdown
├── migrate.js       # SQL migration runner (reads migrations/*.sql)
├── config/
│   ├── index.js     # Environment config (dotenv + all settings)
│   └── database.js  # MySQL pool (mysql2/promise)
├── models/
│   ├── BaseModel.js # Generic CRUD (table name → findAll, create, update, delete, count)
│   └── User.js      # Domain-specific queries (findByEmail, findById, create, update)
├── services/
│   ├── index.js     # Service exports
│   └── AuthService.js # Auth logic (register, login, verify, refresh)
├── controllers/
│   └── AuthController.js # HTTP handlers (thin, delegates to services)
├── routes/
│   ├── index.js     # Route aggregator
│   ├── auth.routes.js
│   └── health.routes.js
├── middleware/
│   ├── auth.js      # authenticate (JWT) + authorize (role)
│   ├── validate.js  # Zod schema validation (body/query)
│   ├── errorHandler.js # 404 + global error handler
│   └── index.js
└── utils/
    ├── ApiError.js   # Typed HTTP errors (badRequest, unauthorized, ...)
    ├── asyncHandler.js # Wrap async routes → next(err)
    ├── response.js   # ok(res, data) / fail(res, code, msg)
    ├── pagination.js # parsePagination(query) / paginateMeta
    ├── logger.js     # Level-based console logger
    └── index.js
migrations/
├── up_001_create_users.sql
└── down_001_create_users.sql
```

**Request flow:**
`Route → Validate (zod) → Authenticate (JWT) → Controller → Service → Model → DB → Response`

## Conventions

- **CommonJS** (`require`/`module.exports`) — no ESM
- **mysql2/promise** pool in `config/database.js`, never use raw `mysql.createPool` elsewhere
- **Zod** for request validation; schemas live in the route file next to the routes
- **ApiError** for all HTTP errors; never call `res.status()` directly in services
- **asyncHandler** wraps all controller methods; services throw `ApiError` instances
- Response shape: `{ success: true, data: ... }` on success, `{ success: false, error: { message, details? } }` on failure
- Migrations: `up_NNN_description.sql` / `down_NNN_description.sql` in `migrations/`
- `.env` file in root; never commit it (already in `.gitignore`)
