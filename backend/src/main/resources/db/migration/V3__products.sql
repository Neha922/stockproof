CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id),
  name VARCHAR(150) NOT NULL,
  sku VARCHAR(50) NOT NULL,
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  min_stock INTEGER NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, sku)
);

-- Login banne tak testing ke liye ek demo business
INSERT INTO businesses (id, name)
VALUES ('00000000-0000-0000-0000-000000000001', 'Demo Shop');