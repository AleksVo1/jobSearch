This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Supabase Postgres

The server uses Drizzle with Postgres.js; no Supabase browser SDK or public API key is required for database access.

1. Create a Supabase project and open **Connect → Transaction pooler**.
2. In Vercel, add the copied **Transaction pooler** URI as `DATABASE_URL` for Production and Preview. Replace the password placeholder, percent-encode reserved password characters, and keep SSL enabled. Do not put a direct connection URI in `DATABASE_URL`; `POSTGRES_URL` is also supported when variables are provided by the Vercel integration.
3. For migrations, set `DIRECT_DATABASE_URL` to the direct connection URI. If the machine running migrations cannot use Supabase's IPv6 direct endpoint, use the Session pooler URI instead. `POSTGRES_URL_NON_POOLING` is also supported.
4. Apply committed migrations once from a trusted local or CI environment:

```bash
npm run db:migrate
```

Do not expose database connection strings through `NEXT_PUBLIC_*` variables and do not commit real credentials.
