const { HttpError } = require('../../errors');
const repository = require('../../repositories/inventoryRepository');
const { catalogStoreIds } = require('../../utils/catalogStores');

// Chạy trong transaction của người gọi: khóa danh mục tới khi phiếu được ghi xong.
async function validateItems(items, store, db) {
  const errors = {};
  const seen = new Set();

  items.forEach((item, index) => {
    const key = item.variantId != null ? `v${item.variantId}` : `a${item.accessoryId}`;
    if (seen.has(key)) {
      const field = item.variantId != null ? 'variantId' : 'accessoryId';
      errors[`items.${index}.${field}`] = 'Mặt hàng bị lặp trong phiếu';
    }
    seen.add(key);
  });

  const storeIds = catalogStoreIds(store);
  const variantIds = [...new Set(items.filter((item) => item.variantId != null).map((item) => item.variantId))];
  const accessoryIds = [...new Set(items.filter((item) => item.accessoryId != null).map((item) => item.accessoryId))];

  const validVariantIds = await repository.findCatalogVariants(variantIds, storeIds, db);
  const validAccessoryIds = await repository.findCatalogAccessories(accessoryIds, storeIds, db);
  const validVariants = new Set(validVariantIds);
  const validAccessories = new Set(validAccessoryIds);

  items.forEach((item, index) => {
    if (item.variantId != null && !validVariants.has(item.variantId)) {
      errors[`items.${index}.variantId`] = 'Không thuộc danh mục của cửa hàng này';
    }
    if (item.accessoryId != null && !validAccessories.has(item.accessoryId)) {
      errors[`items.${index}.accessoryId`] = 'Không thuộc danh mục của cửa hàng này';
    }
  });

  if (Object.keys(errors).length) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', errors);
  }
}

module.exports = { validateItems };
