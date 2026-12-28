// Quy ước dùng chung của nghiệp vụ bán hàng.
const { catalogStoreIds } = require('../../utils/catalogStores');

// Mọi giao dịch khóa tồn kho theo cùng thứ tự với luồng nhập kho: cây rồi phụ kiện, theo id.
const lockOrder = (a, b) => b.itemType.localeCompare(a.itemType) || a.itemId - b.itemId;

const itemKey = (item) => `${item.itemType}:${item.itemId}`;

module.exports = { catalogStoreIds, lockOrder, itemKey };
