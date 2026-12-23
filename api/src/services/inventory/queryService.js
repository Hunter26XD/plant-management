const { camelize } = require('../../lib');
const repository = require('../../repositories/inventoryRepository');
const { catalogStoreIds } = require('../../utils/catalogStores');
const { getReceiptOrThrow, buildReceiptDto } = require('./receiptReader');

async function getSelectableItems(store, query) {
  const rows = await repository.listSelectableItems(catalogStoreIds(store), query);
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

module.exports = { getSelectableItems, getStock, getReceipts, getReceipt };
