# Nexora ERP

**Nexora ERP** is a multi-organization business management application for bringing core operational workflows into one workspace. It combines organization and employee administration, inventory, procurement, finance, project tracking, and business reporting in a single web application.

The application is built with **Next.js 16**, **React 19**, **TypeScript**, **Supabase**, **PostgreSQL**, and **Drizzle ORM**. It uses organization-scoped access controls and PostgreSQL Row Level Security (RLS) to help keep business data isolated.

---

## Contents

- [Product modules](#product-modules)
- [Technology stack](#technology-stack)
- [Application architecture](#application-architecture)
- [Requirements](#requirements)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Supabase and database setup](#supabase-and-database-setup)
- [Access control](#access-control)
- [Project structure](#project-structure)
- [Available commands](#available-commands)
- [Development guidelines](#development-guidelines)
- [Production deployment](#production-deployment)
- [Security considerations](#security-considerations)

## Product modules

| Module | Capabilities |
| --- | --- |
| **Dashboard** | Organization overview, operational indicators, finance activity, and quick access to business areas. |
| **Organizations** | Organization setup, active workspace selection, membership visibility, and role management. |
| **Employees** | Employee records, employment details, status tracking, and employee summaries. |
| **Inventory** | Item catalog, SKU management, categories, stock quantities, status, and inventory summaries. |
| **Procurement** | Supplier records, purchase orders, order line items, approval/status workflow, and receiving progress. |
| **Finance** | Chart of accounts, financial periods, journal transactions, invoices, expenses, payments, and finance summaries. |
| **Projects** | Project records, project members, milestones, tasks, assignments, task status, and comments. |
| **Reports & analytics** | Consolidated operational and financial reporting with date and currency filters, plus CSV export where available. |

The available pages and actions are governed by the signed-in user's organization role and, for project work, their project membership.

## Technology stack

| Area | Technology |
| --- | --- |
| Web framework | Next.js 16 (App Router) |
| UI | React 19, Tailwind CSS 4, shadcn/ui components, Lucide icons |
| Language | TypeScript |
| Authentication | Supabase Auth with `@supabase/ssr` |
| Database | Supabase-hosted PostgreSQL |
| Database access | Drizzle ORM and `postgres` driver |
| Validation | Zod |
| Data visualization | Recharts |
| Tables | TanStack Table |

## Application architecture

Nexora follows a server-oriented Next.js architecture:

1. **App Router pages** render the application routes and load the data required by each page.
2. **Server actions** handle authenticated mutations such as creating, updating, and deleting business records.
3. **Query modules** encapsulate database reads and reusable filtering or aggregation logic.
4. **Drizzle schema definitions** describe PostgreSQL tables, constraints, relationships, and indexes.
5. **Supabase Auth** provides user authentication and session management.
6. **RLS and application authorization** enforce access at the database and application layers.

Organization-scoped database operations use the `withRLS` helper. The active organization is resolved from the current user's valid organization membership; an organization identifier in a URL is not, by itself, proof of access.

## Requirements

- Node.js 20 or newer
- npm
- A Supabase project
- PostgreSQL connection details for the Supabase database
- The Nexora database schema, required constraints, and RLS policies applied to that Supabase project

## Getting started

### 1. Get the source code

Clone the repository and move into the project directory:

```bash
git clone <repository-url>
cd nexora-erp
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file:

```bash
cp .env.example .env.local
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env.local
```

Set the values described in [Environment configuration](#environment-configuration). Do not commit `.env.local`.

### 4. Configure Supabase

Create or select a Supabase project, apply the Nexora database schema and RLS policies, and configure the authentication URLs. See [Supabase and database setup](#supabase-and-database-setup).

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in a browser.

## Environment configuration

The application currently uses the following environment variables:

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | URL of the Supabase project. This value is exposed to the browser by design. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable key used by the application client. |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Drizzle for server-side database access and database tooling. |

Example `.env.local` format:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
DATABASE_URL=postgresql://postgres:password@host:5432/postgres
```

Use the actual values from your Supabase project. The connection string above is only a placeholder.

**Never expose or commit** database passwords, Supabase service-role keys, access tokens, or other secrets. The publishable key is intended for client use; privileged credentials must remain server-side and should not be added to `NEXT_PUBLIC_` variables.

## Supabase and database setup

Nexora depends on both the PostgreSQL schema and its Row Level Security policies. A working Supabase project with authentication enabled is not sufficient until the required tables, constraints, indexes, relationships, and policies have also been applied.

### Database schema

The Drizzle schema is organized under `lib/db/schema/` and exported through `lib/db/schema/index.ts`. It currently covers:

- Organizations, users, memberships, roles, permissions, and role-permission mappings.
- Employees and inventory items.
- Suppliers, purchase orders, and purchase order line items.
- Finance accounts, periods, and transactions, together with the related finance records used by the application.
- Projects, project membership, milestones, tasks, and task comments.

The Drizzle Kit configuration is in `drizzle.config.ts`. Its schema entry point is `./lib/db/schema/index.ts`.

> **Database change procedure:** The repository does not currently contain a complete, versioned SQL bootstrap/migration set for every application phase. For a fresh environment, obtain the approved Nexora SQL setup scripts and apply them to the target Supabase project in the documented order before running the application. Do not assume that `npm install` or `npm run build` creates the database schema. Review any schema change and its RLS policies before applying it to a shared or production database.

### Supabase Authentication

1. Enable the authentication providers required by your deployment (the application is configured around Supabase Auth).
2. Set the Supabase **Site URL** to the application origin.
3. Add the local and deployed authentication callback URLs to the Supabase redirect allow list. The application includes the `/auth/confirm` callback route.
4. Verify the email confirmation and password/login flow in a non-production environment before release.

For local development, the application origin is normally `http://localhost:3000`.

## Access control

Nexora uses organization roles for broad module access and project roles for project-specific collaboration.

### Organization roles

| Role | Intended access |
| --- | --- |
| **Owner** | Full organization access, including organization-level role administration and sensitive finance configuration. |
| **Manager** | Manages operational modules and projects, without organization ownership or owner-only administration. |
| **Member** | Reads operational information and performs permitted work assigned to them, including eligible project tasks. |
| **Viewer** | Read-only access to permitted information. |

### Project roles

| Role | Intended access |
| --- | --- |
| **Manager** | Manages project work, including project tasks and collaboration within the project. |
| **Member** | Works on tasks assigned to them and participates in permitted project collaboration. |
| **Viewer** | Views project information without making changes. |

Some finance operations are owner-restricted, including chart-of-account administration, manual journal entry, financial-period creation and closing, and account status changes. The server-side authorization rules are the enforcement point; hiding a button in the interface is not a security control.

RLS policies must remain enabled and correctly configured in PostgreSQL. Application-level role checks complement RLS; they do not replace it.

## Project structure

```text
.
├── app/
│   ├── auth/                 # Authentication callback routes
│   ├── dashboard/            # Authenticated application pages
│   ├── login/                # Login page and form
│   ├── register/             # Registration page and form
│   ├── globals.css           # Global styles and design system
│   └── page.tsx              # Public landing page
├── components/
│   ├── dashboard/            # Dashboard and analytics UI
│   ├── layout/               # Sidebar, navigation, organization switcher
│   └── ui/                   # Shared UI primitives
├── lib/
│   ├── actions/              # Server actions and mutations
│   ├── auth/                 # Authorization helpers
│   ├── db/
│   │   ├── queries/          # Database read/query functions
│   │   ├── schema/           # Drizzle table definitions
│   │   └── with-rls.ts       # Organization-aware RLS transaction helper
│   └── supabase/             # Supabase server, auth, and session helpers
├── drizzle/                 # Drizzle Kit metadata
├── drizzle.config.ts        # Drizzle Kit configuration
├── proxy.ts                 # Supabase session refresh proxy
├── next.config.ts           # Next.js and security header configuration
└── package.json             # Dependencies and npm scripts
```

## Available commands

| Command | Purpose |
| --- | --- |
| `npm install` | Install project dependencies. |
| `npm run dev` | Start the local development server. |
| `npm run lint` | Run ESLint. |
| `npx tsc --noEmit` | Check TypeScript types without emitting files. |
| `npm run build` | Create an optimized production build. |
| `npm run start` | Start the production server after a successful build. |

Run the quality checks before submitting changes:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

There is currently no dedicated unit-test or end-to-end-test command defined in `package.json`. Critical workflows should therefore also be checked manually in a staging environment.

## Development guidelines

- Follow the repository's `AGENTS.md` and any applicable instructions in `.agents/` when using coding agents. If a `.claude/` project guide is added, keep it consistent with the repository conventions.
- Read the installed Next.js documentation under `node_modules/next/dist/docs/` before changing framework APIs or conventions; this project uses Next.js 16.
- Keep database access in the query and server-action layers rather than issuing ad hoc queries from client components.
- Validate mutation input at the server boundary and enforce authorization before changing organization data.
- Include the active `organizationId` in organization-scoped queries and writes. Preserve organization constraints in joins and relationships.
- Keep RLS policies aligned with application authorization rules.
- Prefer parallelizing independent server-side reads when safe; avoid unnecessary client-side fetching and repeated database calls.
- Preserve the existing design system, responsive behavior, keyboard focus visibility, and reduced-motion support when changing the UI.
- Do not add secrets, local environment files, generated build output, or unrelated formatting changes to commits.

## Production deployment

Deploy only after the application and database changes have been reviewed and approved.

1. Provision the production hosting environment and the intended Supabase project.
2. Apply the approved database schema and RLS policies to the production database using the reviewed deployment procedure. Back up existing data before applying changes.
3. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `DATABASE_URL` in the hosting provider's environment settings. Use production-specific credentials.
4. Configure Supabase Auth Site URL and redirect allow-list entries for the production domain, including the `/auth/confirm` callback.
5. Build and deploy the application using `npm run build`. For a self-managed Node.js host, run `npm run start` after the build completes.
6. Verify login, registration and email confirmation, logout, organization switching, role administration, employee and inventory CRUD, procurement workflow, finance workflows, project collaboration, reports, and CSV export with appropriate test accounts.
7. Confirm that the deployed site is served over HTTPS and that authentication redirects use the correct production origin.
8. Monitor application, hosting, and Supabase logs. Maintain database backups and a rollback procedure.

Do not point a local development environment at the production database unless that access has been explicitly approved.

## Security considerations

- Keep `.env.local` and all secret credentials out of version control.
- Never expose Supabase service-role credentials to browser code.
- Keep organization membership and role checks on the server.
- Treat RLS as a required database security boundary for organization-scoped records.
- Validate and authorize all server actions and route handlers that mutate or export data.
- Review CSV exports for spreadsheet formula injection and validate user-supplied filters.
- Use HTTPS in production. The Next.js configuration adds security response headers, including HSTS in production.
- Review dependency updates and security advisories regularly.

---

## Project status

Nexora ERP is under active development. The repository contains the application modules and implementation described above; production readiness still depends on environment-specific database setup, authentication configuration, staging verification, and deployment review.
