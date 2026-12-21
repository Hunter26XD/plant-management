const { crudRouter, checkCategory, text, optText, optId, bool, z } = require('../crud');

const router = crudRouter({
  table: 'plants',
  perm: 'plant',
  select: `t.id, t.name, t.description, t.active, t.category_id, c.name AS category_name, t.created_at, t.updated_at,
           (SELECT count(*)::int FROM plant_variants v WHERE v.plant_id = t.id) AS variant_count`,
  joins: 'LEFT JOIN categories c ON c.id = t.category_id',
  searchCols: ['t.name'],
  filterCategory: true,
  columns: { name: 'name', categoryId: 'category_id', description: 'description', active: 'active' },
  createSchema: z.object({
    name: text('Tên cây', 150), categoryId: optId('Danh mục'), description: optText('Mô tả', 1000), active: bool,
  }),
  validate: checkCategory,
  uniqueField: 'name',
  uniqueMessage: 'Tên cây đã tồn tại',
  notFound: 'Không tìm thấy cây',
  inUseMessage: 'Cây có biến thể đã nằm trong phiếu nhập hoặc tồn kho nên không xóa được',
});

// Biến thể nằm dưới từng cây
router.use('/:plantId/variants', require('./variants'));

module.exports = router;
