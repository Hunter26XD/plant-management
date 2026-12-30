-- Điều chuyển hàng giữa chi nhánh + sổ biến động tồn. Chạy sau 006, khi API đang tắt.
BEGIN;

CREATE TABLE IF NOT EXISTS stock_movements (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id     BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  variant_id   BIGINT REFERENCES plant_variants(id) ON DELETE RESTRICT,
  accessory_id BIGINT REFERENCES accessories(id) ON DELETE RESTRICT,
  delta        BIGINT NOT NULL CHECK (delta <> 0),
  reason       VARCHAR(20) NOT NULL
    CHECK (reason IN ('opening', 'receipt', 'sale', 'sale_cancel', 'transfer_out', 'transfer_in')),
  ref_id       BIGINT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((variant_id IS NOT NULL) <> (accessory_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS stock_movements_item_idx ON stock_movements (store_id, variant_id, accessory_id);

CREATE TABLE IF NOT EXISTS transfers (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  from_store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  to_store_id   BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  status        VARCHAR(30) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'IN_TRANSIT', 'RECEIVED', 'RECEIVED_WITH_DISCREPANCY')),
  created_by    BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
  dispatched_by BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
  dispatched_at TIMESTAMPTZ,
  received_by   BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
  received_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (from_store_id <> to_store_id)
);

CREATE TABLE IF NOT EXISTS transfer_lines (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transfer_id       BIGINT NOT NULL REFERENCES transfers(id) ON DELETE CASCADE,
  variant_id        BIGINT REFERENCES plant_variants(id) ON DELETE RESTRICT,
  accessory_id      BIGINT REFERENCES accessories(id) ON DELETE RESTRICT,
  quantity          INTEGER NOT NULL CHECK (quantity > 0),
  received_quantity INTEGER CHECK (received_quantity >= 0),
  CHECK ((variant_id IS NOT NULL) <> (accessory_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS transfer_lines_variant_uq
  ON transfer_lines (transfer_id, variant_id) WHERE variant_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS transfer_lines_accessory_uq
  ON transfer_lines (transfer_id, accessory_id) WHERE accessory_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS transfer_discrepancies (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transfer_id       BIGINT NOT NULL REFERENCES transfers(id) ON DELETE CASCADE,
  line_id           BIGINT NOT NULL UNIQUE REFERENCES transfer_lines(id) ON DELETE CASCADE,
  sent_quantity     INTEGER NOT NULL,
  received_quantity INTEGER NOT NULL,
  reason            TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ghi số dư đầu kỳ cho tồn đã có, chỉ chạy một lần khi sổ còn trống
INSERT INTO stock_movements (store_id, variant_id, accessory_id, delta, reason)
SELECT store_id, variant_id, accessory_id, quantity, 'opening'
FROM stock_levels
WHERE quantity > 0 AND NOT EXISTS (SELECT 1 FROM stock_movements);

COMMIT;
