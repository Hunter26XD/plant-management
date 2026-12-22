const { crudRouter, text, money, bool, z } = require('../crud');

// Biến thể của một cây: /plants/:plantId/variants. Quyền dùng chung với cây (plant:*).
module.exports = crudRouter({
  table: 'plant_variants',
  perm: 'plant',
  parent: { param: 'plantId', column: 'plant_id', table: 'plants', notFound: 'Không tìm thấy cây' },
  select: 't.id, t.plant_id, t.sku, t.name, t.price, t.active, t.created_at, t.updated_at',
  searchCols: ['t.sku', 't.name'],
  columns: { sku: 'sku', name: 'name', price: 'price', active: 'active' },
  createSchema: z.object({ sku: text('Mã SKU', 50), name: text('Tên biến thể', 100), price: money('Giá'), active: bool }),
  uniqueField: 'sku',
  uniqueMessage: 'Mã SKU đã tồn tại trong cây này',
  notFound: 'Không tìm thấy biến thể',
  inUseMessage: 'Biến thể đã nằm trong phiếu nhập hoặc tồn kho nên không xóa được',
});
