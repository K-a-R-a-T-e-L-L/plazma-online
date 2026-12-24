CREATE TABLE payers (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  inn text NOT NULL,
  kpp text NOT NULL,
  address text NOT NULL,
  email text NOT NULL,
  UNIQUE (inn, kpp)
);

CREATE TABLE orders (
  number text PRIMARY KEY,
  payer_id integer NOT NULL REFERENCES payers(id),
  stage text NOT NULL CHECK (stage IN ('received', 'matching', 'ready', 'confirmed')),
  payment_status text NOT NULL CHECK (payment_status IN ('unpaid', 'paid')),
  currency text NOT NULL CHECK (currency = 'RUB'),
  is_demo boolean NOT NULL DEFAULT false
);

CREATE TABLE order_items (
  order_number text NOT NULL REFERENCES orders(number) ON DELETE CASCADE,
  id integer NOT NULL CHECK (id > 0),
  client_name text NOT NULL,
  supplier_name text,
  supplier_sku text,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit text NOT NULL,
  unit_price_kopecks integer CHECK (unit_price_kopecks >= 0),
  line_total_kopecks integer GENERATED ALWAYS AS (quantity * unit_price_kopecks) STORED,
  shipping_eta text,
  status text NOT NULL,
  PRIMARY KEY (order_number, id),
  CHECK (
    (status = 'matched' AND supplier_name IS NOT NULL AND unit_price_kopecks IS NOT NULL)
    OR (status = 'pending' AND supplier_name IS NULL AND supplier_sku IS NULL
        AND unit_price_kopecks IS NULL AND shipping_eta IS NULL)
  )
);

CREATE TABLE invoices (
  order_number text PRIMARY KEY REFERENCES orders(number) ON DELETE CASCADE,
  number text NOT NULL UNIQUE,
  filename text NOT NULL CHECK (filename ~ '^[A-Za-z0-9._-]+[.]pdf$'),
  pdf bytea NOT NULL CHECK (octet_length(pdf) > 0)
);
