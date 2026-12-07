# AgriPulse OS — Multi-Tenant Farm Management Web App

Built with **Next.js 16 (Cache Components & Partial Prerendering)**, **Shadcn UI & Tailwind CSS**, **Turso (`@libsql/client`) + Drizzle ORM**, **Better Auth (with Organization Plugin)**, and **Cloudflare R2 Object Storage**.

---

## Architectural Highlights

1. **Better Auth Identity Foundation (`user`, `session`, `account`, `verification`)**
   - Configured in `src/lib/auth.ts` and exposed at `/api/auth/[...all]`.
2. **Multi-Tenancy via Better Auth Organization Plugin (`organization`, `member`, `invitation`)**
   - Each `organization` represents a **Farm / Legal Entity** (`currency`, `timezone`, `legalEntityName`).
   - Each `member` record acts as the **RBAC bridge** (`owner`, `admin`, `manager`, `agronomist`, `member`) with granular JSON permissions.
3. **Decoupled System Identity vs. Physical Farm Labor (`farm_workers`)**
   - Physical field laborers, seasonal harvesters, external spray contractors, and attending veterinarians are tracked in `farm_workers` without requiring email addresses or Better Auth user seats.
4. **Crops vs. Livestock Lifecycle Separation**
   - **Spatial Infrastructure (`land_parcels`)**: Supports hierarchical parent/child sub-camps (`parent_parcel_id`) and GeoJSON boundaries.
   - **Crops (`crop_catalog`, `crop_plantings`, `crop_activities`, `chemical_applications`)**: Decouples static land parcels from seasonal plantings and tracks Pre-Harvest Intervals (`phi_days`).
   - **Livestock (`livestock_groups`, `livestock_movements`, `livestock_health_treatments`, `livestock_weight_logs`)**: Unified table supporting both **individual pedigree stock** (ear tags, RFID, `sire_id`, `dam_id`) and **cohort/batch stock** (weaner herds, sheep flocks, broiler sheds).
5. **Co-op Purchases, Cost Centers & Cloudflare R2 (`purchases`, `purchase_line_items`, `inventory_batches`)**
   - Uses SQLite `GENERATED ALWAYS AS ... STORED` columns for net line totals and labor cost attribution.
   - Receipts and invoices upload **straight from the browser to R2** through a short-lived presigned URL (`/api/r2/presign`), so document size is not limited by the Server Action request body. The server only receives metadata and confirms the object (farm-scoped key, size, content type) before attaching it to the purchase.
   - If R2 is not configured, or a direct upload is blocked, the form falls back to a server-side upload (capped at 9 MB). Without R2 credentials, files are stored in `/public/uploads`.

---

## Cloudflare R2 Uploads

Set the `R2_*` variables from `.env.example` in `.env`. `R2_PUBLIC_URL` is required: it should be the bucket's `r2.dev` domain or a custom domain attached to the bucket, otherwise saved document links are not publicly readable and direct uploads stay disabled.

### Allow browser uploads (CORS)

Direct browser → R2 uploads need a CORS rule on the bucket. Without it the browser blocks the `PUT` and the form silently falls back to the 10 MB server path. In the Cloudflare dashboard: **R2 → your bucket → Settings → CORS Policy → Edit**, and paste:

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:3000",
      "https://your-production-domain.com"
    ],
    "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Replace the production origin with your deployed URL. `PUT` covers the current direct upload; `POST` is there so switching to presigned POST uploads (hard `content-length-range` limits, multipart) works without editing the bucket policy again. Limits: 25 MB per file for direct uploads, 9 MB for the server fallback, and PDF/JPG/PNG/WEBP/HEIC/HEIF only.

---

## Resend & React Email

Authentication emails (team invitations, password resets, and new-account verification/welcome emails) are built with **React Email** (`src/emails/`) and delivered via **Resend** (`src/lib/email.ts`).

- `RESEND_API_KEY`: Your Resend API key. When omitted in local development, emails are logged to the server console so sign-up, password reset, and invite flows continue working out of the box.
- `RESEND_FROM_EMAIL`: Verified sender address in Resend (defaults to `AgriPulse <onboarding@resend.dev>` for sandbox testing).
- `RESEND_REPLY_TO`: Optional reply-to address for outgoing authentication and notification emails.

Preview and iterate on templates locally with:

```bash
pnpm run email:dev
```

---

## Getting Started

```bash
# 1. Initialize & seed the local SQLite/libSQL database (file:local.db)
npm run db:seed

# 2. Start the Next.js development server
npm run dev
```

> `db:seed` inserts **demo** farms, users and livestock, and runs unconditionally. Never run it against production; production starts empty and is set up with the migrations below.

---

## Database Migrations (Production)

Schema changes are versioned in `drizzle/` (`0000_init.sql` is the baseline). Production runs on Turso, so the migration must be applied to the remote database with its own URL/token.

```powershell
# One-time: link this folder to the Vercel project and pull the production env vars
npx vercel link
npx vercel env pull .env.production.local --environment=production

# Apply pending migrations to the production Turso database
npm run db:migrate:prod
```

- `db:migrate:prod` loads `.env.production.local` and **refuses to run if `TURSO_DATABASE_URL` is missing**, so it can't fall back to `file:local.db`.
- Safe to re-run: migrations already recorded in `__drizzle_migrations` are skipped. Running it twice is a quick way to confirm the first run took.
- The script prints only the database host, never the token.
- After editing `src/db/schema.ts`: `npm run db:generate -- --name describe_the_change`, review the SQL in `drizzle/`, commit it with the code, then run `npm run db:migrate:prod`.
- Keep `ENABLE_DEMO=false` in production so the runtime never triggers `ensureSeeded()`.

> **Getting `TURSO_DATABASE_URL is not set or is empty`?** `vercel env pull` writes empty strings for variables marked **Sensitive**, because Vercel cannot decrypt them for local use. Production is unaffected. Either paste the Turso URL/token into `.env.production.local`, or export them in the current shell — shell values take precedence over the file:
>
> ```powershell
> $env:TURSO_DATABASE_URL = "libsql://your-db.turso.io"
> $env:TURSO_AUTH_TOKEN = "your-token"
> npm run db:migrate:prod
> ```

Local development still uses `db:seed` (which applies `src/db/raw-schema.sql`). If you prefer local to match production exactly, delete `local.db` and run the migrator against a file URL instead:

```powershell
$env:TURSO_DATABASE_URL = "file:local.db"
npx tsx src/db/migrate.ts
```

