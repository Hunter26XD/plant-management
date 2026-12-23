const { HttpError } = require('../../errors');
const repository = require('../../repositories/inventoryRepository');
const { catalogStoreIds } = require('../../utils/catalogStores');

async function validateItems(items, store) {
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

  const [validVariantIds, validAccessoryIds] = await Promise.all([
    repository.findCatalogVariants(variantIds, storeIds),
    repository.findCatalogAccessories(accessoryIds, storeIds),
  ]);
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
