CREATE TABLE IF NOT EXISTS public.customers (
  id text PRIMARY KEY,
  name text NOT NULL,
  phone text,
  address text,
  rate double precision NOT NULL DEFAULT 100,
  notes text,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS customers_name_key ON public.customers(name);

CREATE TABLE IF NOT EXISTS public.monthly_records (
  id text PRIMARY KEY,
  "customerId" text NOT NULL,
  month date NOT NULL,
  litres double precision NOT NULL DEFAULT 0,
  rate double precision NOT NULL DEFAULT 100,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT monthly_records_customerId_fkey FOREIGN KEY ("customerId") REFERENCES public.customers(id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS monthly_records_customerId_month_key ON public.monthly_records("customerId", month);
CREATE INDEX IF NOT EXISTS monthly_records_month_idx ON public.monthly_records(month);

CREATE TABLE IF NOT EXISTS public.payments (
  id text PRIMARY KEY,
  "customerId" text NOT NULL,
  "paymentDate" date NOT NULL,
  amount double precision NOT NULL,
  note text,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT payments_customerId_fkey FOREIGN KEY ("customerId") REFERENCES public.customers(id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS payments_paymentDate_idx ON public.payments("paymentDate");

CREATE TABLE IF NOT EXISTS public.ready_customers (
  id text PRIMARY KEY,
  "customerId" text NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT ready_customers_customerId_fkey FOREIGN KEY ("customerId") REFERENCES public.customers(id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS ready_customers_customerId_key ON public.ready_customers("customerId");

CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  "updatedAt" timestamp(3) without time zone NOT NULL
);
