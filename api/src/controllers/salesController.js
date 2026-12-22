const service = require('../services/salesService');
const { parse } = require('../schemas');
const { checkoutSchema, salesQuerySchema } = require('../validators/salesValidator');

async function getItems(req, res) {
  const query = parse(salesQuerySchema, req.query);
  const data = await service.getItems(req.store, query);
  res.json({ data });
}

async function checkout(req, res) {
  const body = parse(checkoutSchema, req.body);
  const data = await service.checkout({ body, store: req.store, account: req.account });
  res.status(201).json({ data });
}

async function getOrders(req, res) {
  res.json({ data: await service.getOrders(req.store) });
}

async function cancelOrder(req, res, { ids }) {
  const data = await service.cancelOrder({ id: ids.id, store: req.store, account: req.account });
  res.json({ data });
}

module.exports = { getItems, getOrders, checkout, cancelOrder };
