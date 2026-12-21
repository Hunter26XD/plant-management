const { HttpError } = require('../errors');
const { camelize } = require('../lib');
const repository = require('../repositories/inventoryRepository');
const { transaction } = require('../utils/transaction');

const NOT_FOUND = 'Không tìm thấy phiếu nhập';

function getCatalogStoreIds(store) {
  return [store.id, store.parent_id].filter(Boolean);
}

function assertCanModify(account, storePermissions, receipt) {
  if (receipt.status !== 'draft') {
    throw new HttpError(409, 'RECEIPT_CONFIRMED', 'Phiếu đã nhập kho nên không thể sửa hoặc xóa');
  }

  const canManageOthers = storePermissions.includes('inventory:confirm');
  if (!canManageOthers && receipt.created_by !== account.id) {
    throw new HttpError(403, 'FORBIDDEN', 'Chỉ người tạo phiếu hoặc người có quyền xác nhận mới sửa được phiếu này');
  }
}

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

  const storeIds = getCatalogStoreIds(store);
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

async function getReceiptOrThrow(id, storeId, db, lock = false) {
  const receipt = await repository.findReceipt(id, storeId, db, lock);
  if (!receipt) throw new HttpError(404, 'NOT_FOUND', NOT_FOUND);
  return receipt;
}

async function buildReceiptDto(receipt, db) {
  const rows = await repository.findReceiptItems(receipt.id, db);
  const items = rows.map(camelize);
  return {
    ...camelize({ ...receipt, store_id: undefined }),
    items,
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    totalAmount: items.reduce((sum, item) => sum + item.quantity * item.unitCost, 0),
  };
}

async function getSelectableItems(store, query) {
  const rows = await repository.listSelectableItems(getCatalogStoreIds(store), query);
  return rows.map(camelize);
}

async function getStock(storeId, query) {
  const result = await repository.listStock(storeId, query);
  return {
    data: result.rows.map(camelize),
    meta: { page: query.page, pageSize: query.pageSize, total: result.total },
  };
}

async function getReceipts(storeId, query) {
  const result = await repository.listReceipts(storeId, query);
  return {
    data: result.rows.map(camelize),
    meta: { page: query.page, pageSize: query.pageSize, total: result.total },
  };
}

async function getReceipt(id, storeId) {
  const receipt = await getReceiptOrThrow(id, storeId);
  return buildReceiptDto(receipt);
}

async function createReceipt({ body, store, account }) {
  await validateItems(body.items, store);

  try {
    const receipt = await transaction(async (db) => {
      const receiptId = await repository.createReceipt(db, {
        storeId: store.id,
        code: body.code,
        supplier: body.supplier,
        note: body.note,
        accountId: account.id,
      });
      await repository.insertReceiptItems(db, receiptId, body.items);
      return getReceiptOrThrow(receiptId, store.id, db);
    });
    return buildReceiptDto(receipt);
  } catch (error) {
    if (error.code === '23505') {
      throw new HttpError(409, 'CONFLICT', 'Mã phiếu đã tồn tại', {
        code: 'Mã phiếu đã tồn tại',
      });
    }
    throw error;
  }
}

async function updateReceipt({ id, body, store, account, storePermissions }) {
  if (body.items) await validateItems(body.items, store);

  const receipt = await transaction(async (db) => {
    const current = await getReceiptOrThrow(id, store.id, db, true);
    assertCanModify(account, storePermissions, current);

    await repository.updateReceiptDetails(db, current.id, body);
    if (body.items) {
      await repository.deleteReceiptItems(db, current.id);
      await repository.insertReceiptItems(db, current.id, body.items);
    }

    return getReceiptOrThrow(current.id, store.id, db);
  });

  return buildReceiptDto(receipt);
}

async function deleteDraftReceipt({ id, store, account, storePermissions }) {
  await transaction(async (db) => {
    const current = await getReceiptOrThrow(id, store.id, db, true);
    assertCanModify(account, storePermissions, current);
    await repository.deleteReceipt(db, current.id);
  });
  return { id, deleted: true };
}

async function confirmReceipt({ id, store, account }) {
  const receipt = await transaction(async (db) => {
    const current = await getReceiptOrThrow(id, store.id, db, true);

    if (current.status !== 'draft') {
      throw new HttpError(409, 'ALREADY_CONFIRMED', 'Phiếu này đã được nhập kho rồi');
    }

    const itemCount = await repository.countReceiptItems(db, current.id);
    if (!itemCount) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Phiếu chưa có mặt hàng nào', {
        items: 'Cần ít nhất một mặt hàng',
      });
    }

    await repository.increaseVariantStock(db, store.id, current.id);
    await repository.increaseAccessoryStock(db, store.id, current.id);
    await repository.markReceiptConfirmed(db, current.id, account.id);

    return getReceiptOrThrow(current.id, store.id, db);
  });

  return buildReceiptDto(receipt);
}

module.exports = {
  getSelectableItems,
  getStock,
  getReceipts,
  getReceipt,
  createReceipt,
  updateReceipt,
  deleteDraftReceipt,
  confirmReceipt,
};
