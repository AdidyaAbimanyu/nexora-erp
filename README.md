# Nexora ERP

Nexora ERP is a multi-organization business management application built with Next.js, Supabase, PostgreSQL, Drizzle ORM, and Tailwind CSS.

## Requirements

- Node.js 20 or newer
- npm
- A Supabase project with the Nexora database schema and Row Level Security policies applied

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the values from your Supabase project.
3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open http://localhost:3000.

## Environment variables

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon client key. Never use a service-role key here. |
| `DATABASE_URL` | PostgreSQL connection string used by Drizzle. |

Do not commit `.env.local`, production secrets, service-role keys, or database credentials.

## Quality checks

Run these before merging or deploying:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

The repository currently has no dedicated automated unit or end-to-end test runner. Validate critical user flows in a staging environment before production release.

## Production deployment

1. Create a production Supabase project or use the approved production database.
2. Apply the reviewed database schema and RLS policies to that environment. Do not copy development credentials into production.
3. Configure the three environment variables above in the hosting provider's production environment.
4. Configure Supabase Authentication Site URL and redirect URLs for the production domain, including the `/auth/confirm` callback.
5. Deploy using the hosting provider's Next.js build integration. The production build command is `npm run build`; the start command is `npm run start` on a self-managed host.
6. Verify registration, email confirmation, login, logout, organization switching, CRUD flows, finance and analytics pages, and CSV export using authorized test accounts.
7. Confirm HTTPS is enabled. Production responses include HSTS; do not serve the production application over plain HTTP.
8. Monitor application and Supabase logs after release. Keep database backups and a rollback plan available.

## Architecture notes

- Authenticated database access uses the server-side Supabase client and the `withRLS` transaction helper.
- Organization membership is checked before organization-scoped data is accessed.
- Supabase RLS policies remain a required database security boundary; application checks do not replace them.
- Analytics pages and CSV export are read-only.
