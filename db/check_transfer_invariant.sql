-- Tồn hiện tại phải bằng tổng delta trong stock_movements. Có dòng = có lỗi.
WITH movement_totals AS (
  SELECT store_id, variant_id, accessory_id, SUM(delta) AS quantity
  FROM stock_movements
  GROUP BY store_id, variant_id, accessory_id
)
SELECT COALESCE(s.store_id, m.store_id)         AS store_id,
       COALESCE(s.variant_id, m.variant_id)     AS variant_id,
       COALESCE(s.accessory_id, m.accessory_id) AS accessory_id,
       COALESCE(s.quantity, 0)                  AS stock_qty,
       COALESCE(m.quantity, 0)                  AS from_movements
FROM stock_levels s
FULL JOIN movement_totals m
  ON  m.store_id = s.store_id
  AND COALESCE(m.variant_id, 0) = COALESCE(s.variant_id, 0)
  AND COALESCE(m.accessory_id, 0) = COALESCE(s.accessory_id, 0)
WHERE COALESCE(s.quantity, 0) <> COALESCE(m.quantity, 0);
