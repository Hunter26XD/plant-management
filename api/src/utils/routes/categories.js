const { crudRouter, text, optText, bool, z } = require('../crud');

module.exports = crudRouter({
  table: 'categories',
  perm: 'category',
  select: `t.id, t.name, t.description, t.active, t.created_at, t.updated_at,
           (SELECT count(*)::int FROM plants p WHERE p.category_id = t.id) AS plant_count,
           (SELECT count(*)::int FROM accessories a WHERE a.category_id = t.id) AS accessory_count`,
  searchCols: ['t.name'],
  columns: { name: 'name', description: 'description', active: 'active' },
  createSchema: z.object({ name: text('Tên danh mục', 100), description: optText('Mô tả', 500), active: bool }),
  uniqueField: 'name',
  uniqueMessage: 'Tên danh mục đã tồn tại',
  notFound: 'Không tìm thấy danh mục',
  inUseMessage: 'Danh mục đang có cây hoặc phụ kiện, hãy chuyển hoặc xóa chúng trước',
});
