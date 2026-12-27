CREATE TABLE goods_receipts (
  id UUID PRIMARY KEY,
  po_id UUID NOT NULL REFERENCES purchase_orders(id),
  received_by VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE goods_receipt_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id UUID NOT NULL REFERENCES goods_receipts(id),
  po_item_id UUID NOT NULL REFERENCES purchase_order_items(id),
  accepted_qty INTEGER NOT NULL CHECK (accepted_qty >= 0),
  rejected_qty INTEGER NOT NULL CHECK (rejected_qty >= 0),
  UNIQUE (receipt_id, po_item_id)
);