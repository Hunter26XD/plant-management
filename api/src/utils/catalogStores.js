// Cửa hàng con dùng chung danh mục với cửa hàng cha.
const catalogStoreIds = (store) => [store.id, store.parent_id].filter(Boolean);

module.exports = { catalogStoreIds };
