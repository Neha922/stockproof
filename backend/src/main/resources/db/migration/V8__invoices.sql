CREATE TABLE invoices (
  id UUID PRIMARY KEY,
  business_id UUID NOT NULL REFERENCES businesses(id),
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  po_id UUID NOT NULL REFERENCES purchase_orders(id),
  invoice_number VARCHAR(50) NOT NULL,
  total NUMERIC(14,2) NOT NULL,
  status VARCHAR(20) NOT NULL,
  issues TEXT NOT NULL,
  resolution_note VARCHAR(300),
  resolved_by VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, supplier_id, invoice_number)
);

CREATE TABLE invoice_items (
  invoice_id UUID NOT NULL REFERENCES invoices(id),
  po_item_id UUID NOT NULL REFERENCES purchase_order_items(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  PRIMARY KEY (invoice_id, po_item_id)
);