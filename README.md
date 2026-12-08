# Bachelors' Co-Pilot

A mobile-first web app for running a shared mess or flat: daily meals, bazar (groceries), shared bills and a clear monthly answer to who owes whom.

## What it does

- Accounts, password reset, one mess per creator, joining by invite code
- One meal count per person per day, with calendar and sheet views
- Bazar, cash in and cash out of a shared mess fund, and utility bills
- Monthly report with a balance check, printable
- Entries are never edited or deleted, only removed with a reason, and every change is logged

### How the money works

- Meal rate = bazar spent in the month ÷ meals eaten in the month
- Each person's meal cost is rounded up to the next whole taka
- Utility bills are split equally among everyone who lived in the mess that month
- Amounts are stored as whole poisha, never as floating point

## Stack

React, TypeScript, Vite, Tailwind CSS, shadcn/ui and TanStack Query, with Supabase (Postgres, Auth, row level security). No custom server.

## Run it locally

Needs Node 22 or newer, pnpm and Docker Desktop.

```
pnpm install
pnpm db:start        # local Supabase
pnpm db:env          # writes .env.local
pnpm db:seed-demo    # sample mess; the script prints the logins
pnpm dev             # http://localhost:5173
```

| Command | What it does |
|---|---|
| `pnpm check` | Typecheck, lint, unit tests and production build |
| `pnpm db:check-isolation` | Checks that one mess cannot read or change another (needs the sample mess) |

## Deploy

1. **Database.** Create a Supabase project, then run `pnpm cloud:login`, `pnpm cloud:link`, `pnpm cloud:push`.
2. **Web app.** Import this repository in Vercel and add these environment variables:

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | Your project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Your publishable key. Never the secret or `service_role` key |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1`, so Vercel uses the pnpm version pinned in `package.json` |

3. **Logins.** In Supabase, under Authentication > URL Configuration, set the Site URL to your Vercel address and add `https://your-app.vercel.app/reset-password` to the redirect URLs.
4. **Email.** Add your own SMTP sender. The built-in one only reaches your Supabase team members.

## Layout

- `src/domain/`: the accounting rules, pure functions with tests
- `src/data/`: every database read and write
- `src/pages/`, `src/components/`: screens and UI
- `supabase/migrations/`: tables, security policies and functions
