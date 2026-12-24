CREATE TABLE demo_user (
  id text PRIMARY KEY CHECK (id = 'demo'),
  login text NOT NULL UNIQUE,
  password_hash bytea NOT NULL,
  salt bytea NOT NULL,
  order_number text NOT NULL REFERENCES orders(number)
);
