const { crudRouter, checkCategory, text, optText, optId, money, bool, z } = require('../crud');

module.exports = crudRouter({
  table: 'accessories',
  perm: 'accessory',
  select: `t.id, t.name, t.description, t.price, t.unit, t.active, t.category_id, c.name AS category_name,
           t.created_at, t.updated_at`,
  joins: 'LEFT JOIN categories c ON c.id = t.category_id',
  searchCols: ['t.name'],
  filterCategory: true,
  columns: { name: 'name', categoryId: 'category_id', description: 'description', price: 'price', unit: 'unit', active: 'active' },
  createSchema: z.object({
    name: text('Tên phụ kiện', 150), categoryId: optId('Danh mục'), description: optText('Mô tả', 1000),
    price: money('Giá'), unit: text('Đơn vị', 20).optional(), active: bool,
  }),
  validate: checkCategory,
  uniqueField: 'name',
  uniqueMessage: 'Tên phụ kiện đã tồn tại',
  notFound: 'Không tìm thấy phụ kiện',
  inUseMessage: 'Phụ kiện đã nằm trong phiếu nhập hoặc tồn kho nên không xóa được',
});
