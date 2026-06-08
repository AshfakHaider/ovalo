# Milk Ledger Dashboard

A clean online dashboard for a milk business. It tracks customers, monthly milk quantity, individual rates, partial payments, and remaining due. Data is stored in PostgreSQL.

## Setup

### Option 1: Docker local database

This runs the dashboard and PostgreSQL together on your machine.

1. Change `MILK_APP_PASSWORD` in `docker-compose.yml`.
2. Start everything:

```bash
docker compose up --build
```

3. Open:

```text
http://localhost:3000
```

Your data is stored in the Docker volume named `milk_ledger_data`.

To stop:

```bash
docker compose down
```

To delete all saved data:

```bash
docker compose down -v
```

Important: Docker on your home computer does not automatically make the app available outside your home. For outside access, run this Docker setup on a VPS/cloud server, or configure a domain, HTTPS, and router port forwarding carefully.

### Option 2: Supabase online database

1. Create a Supabase project.
2. Go to Database > Connect and copy the Session pooler connection string.
3. Copy `.env.example` to `.env.local`.
4. Add your Supabase pooled connection string as `DATABASE_URL`.
5. Set `MILK_APP_PASSWORD` to the private password you want for the dashboard.
6. Install dependencies:

```bash
npm install
```

7. Create the database tables:

```bash
npm run db:push
```

8. Run the app:

```bash
npm run dev
```

## Deploy Online

Deploy this folder to Vercel or Render, add the same `DATABASE_URL` and `MILK_APP_PASSWORD` environment variables there, and the dashboard will work from outside your home.

Important: migrate your local Docker data to Supabase before switching the live website to Supabase. The app data is in these tables:

- `customers`
- `monthly_records`
- `payments`
- `ready_customers`
- `app_settings`

Your local Docker data is safe as long as you do not run `docker compose down -v`.

## Daily Workflow

1. Select the month from the top bar.
2. Add a customer name, milk quantity, and rate.
3. Add any partial or full payment from the payment form.
4. Check the unpaid customer list for that selected month.
5. Click a customer to see their full records and payment history.
