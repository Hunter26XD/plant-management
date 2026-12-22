const { parse } = require('../schemas');
const service = require('../services/inventoryService');
const {
  createReceiptSchema,
  updateReceiptSchema,
  inventoryListQuerySchema,
} = require('../validators/inventoryValidator');

async function getItems(req, res) {
  const query = parse(inventoryListQuerySchema, req.query);
  const data = await service.getSelectableItems(req.store, query);
  res.json({ data });
}

async function getStock(req, res) {
  const query = parse(inventoryListQuerySchema, req.query);
  const result = await service.getStock(req.store.id, query);
  res.json(result);
}

async function getReceipts(req, res) {
  const query = parse(inventoryListQuerySchema, req.query);
  const result = await service.getReceipts(req.store.id, query);
  res.json(result);
}

async function getReceipt(req, res, { ids }) {
  const data = await service.getReceipt(ids.id, req.store.id);
  res.json({ data });
}

async function createReceipt(req, res) {
  const body = parse(createReceiptSchema, req.body);
  const data = await service.createReceipt({
    body,
    store: req.store,
    account: req.account,
  });
  res.status(201).json({ data });
}

async function updateReceipt(req, res, { ids }) {
  const body = parse(updateReceiptSchema, req.body);
  const data = await service.updateReceipt({
    id: ids.id,
    body,
    store: req.store,
    account: req.account,
    storePermissions: req.storePermissions,
  });
  res.json({ data });
}

async function deleteReceipt(req, res, { ids }) {
  const data = await service.deleteDraftReceipt({
    id: ids.id,
    store: req.store,
    account: req.account,
    storePermissions: req.storePermissions,
  });
  res.json({ data });
}

async function confirmReceipt(req, res, { ids }) {
  const data = await service.confirmReceipt({
    id: ids.id,
    store: req.store,
    account: req.account,
  });
  res.json({ data });
}

module.exports = {
  getItems,
  getStock,
  getReceipts,
  getReceipt,
  createReceipt,
  updateReceipt,
  deleteReceipt,
  confirmReceipt,
};
