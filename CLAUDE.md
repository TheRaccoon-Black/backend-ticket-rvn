# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

`tiket` — a Node.js + Express + MySQL API for a ticketing/booking system.
Root: `C:\laragon\www\tiket\backend`
ORM: Prisma (`@prisma/client`)
Database: MySQL (`tiket` db, MySQL 8 via Laragon)

## Commands

```bash
# Use Laragon's Node.js
NODE=/c/laragon/bin/nodejs/nodejs/node.exe
PRISMA=/c/laragon/bin/nodejs/nodejs/node.exe node_modules/prisma/build/index.js

# Run the server
$NODE src/server.js                              # production
$NODE node_modules/nodemon/bin/nodemon.js src/server.js  # dev (auto-reload)

# Prisma
node_modules/.bin/prisma generate       # regenerate client (to node_modules)
node_modules/.bin/prisma migrate dev    # dev migration (creates + applies)
node_modules/.bin/prisma migrate deploy # production migration (applies only)
node_modules/.bin/prisma studio         # DB browser

# IMPORTANT: run `prisma generate` after:
#   - first `npm install`
#   - any `schema.prisma` change
#   - CI builds

# Install dependencies
/c/laragon/bin/nodejs/nodejs/node_modules/npm/bin/npm-cli.js install
```

## Architecture

**MVC with service layer + Prisma ORM:**

```
src/
├── app.js           # Express app setup (middleware, routes, error handler)
├── server.js        # Entry point, Prisma connect, graceful shutdown
├── config/
│   ├── index.js     # Environment config (dotenv + all settings)
│   └── database.js  # PrismaClient singleton (prisma, connect, disconnect) — import from '@prisma/client'
├── models/
│   └── User.js      # Domain queries via Prisma (findByEmail, findById, create, update)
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
prisma/
├── schema.prisma    # Models, enums, datasource
└── migrations/      # Auto-generated SQL migrations
# Prisma Client generated to: node_modules/.prisma/client (default, not committed)
```

**Request flow:**
`Route → Validate (zod) → Authenticate (JWT) → Controller → Service → Model → Prisma → DB → Response`

## Conventions

- **CommonJS** (`require`/`module.exports`) — no ESM
- **Prisma** via `config/database.js` — use `prisma.<model>.<method>()` through model wrappers, never import PrismaClient directly in routes/services
- **Models** wrap Prisma calls with domain-specific queries (e.g. `User.findByEmail()`) — keep raw Prisma queries in the model layer only
- **Zod** for request validation; schemas live in the route file next to the routes
- **ApiError** for all HTTP errors; never call `res.status()` directly in services
- **asyncHandler** wraps all controller methods; services throw `ApiError` instances
- Response shape: `{ success: true, data: ... }` on success, `{ success: false, error: { message, details? } }` on failure
- DB column names use `snake_case` via Prisma `@map`; JS/TS uses `camelCase`
- Enums: `UserRole { USER ADMIN }`, `UserStatus { ACTIVE DEACTIVATED }` in schema.prisma
- **Windows gotcha:** Prisma generate can fail with `EPERM rename query_engine...tmp` if the Node server is still running and has the DLL open. Stop the server before running `prisma generate` or `prisma migrate dev`.
