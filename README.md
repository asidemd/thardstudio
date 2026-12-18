# Thard Studio — Marketing Website & Custom CMS

Full-stack marketing website and admin console for **Thard Studio** built with React, TypeScript, Tailwind CSS, Express, Drizzle ORM, Cloud SQL (PostgreSQL), and Firebase Auth.

## Environment Variables

Configure these variables in your environment (see `.env.example`):

- `SQL_HOST` — PostgreSQL host or Cloud SQL Unix socket path
- `SQL_USER` — PostgreSQL runtime user
- `SQL_PASSWORD` — PostgreSQL runtime password
- `SQL_DB_NAME` — PostgreSQL database name
- `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD` — Admin credentials used by `drizzle-kit` for schema migrations
- `ADMIN_PASSCODE` *(optional)* — Server-side passcode override for `/admin` login
- `APP_URL` — Public application origin used for `/sitemap.xml` and `/robots.txt`

## Database Migration & Seed Data

1. Push the Drizzle schema to PostgreSQL:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts --force
   ```
2. Initial Thard Studio content (site settings, hero, offer bar, 4 apps, how we work, services, FAQ, pricing plans, 4 blog posts, media assets, and sample messages) seeds automatically and idempotently on first request.

## Creating the First Admin User

1. Visit `/admin`.
2. If no password-based admin exists yet and `ADMIN_PASSCODE` is unset, an inline **First-run Admin Setup** form appears to claim your initial admin email and password (hashed with `scrypt`).
3. Alternatively, sign in with Google using the workspace owner account or any admin/editor user added under **Users & Roles**.

## Running & Deploying

- **Development**: `npm run dev` (Express + Vite middleware on port 3000)
- **Production Build**: `npm run build`
- **Production Start**: `npm run start`
