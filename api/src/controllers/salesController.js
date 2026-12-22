const service = require('../services/salesService');
const sessionService = require('../services/posSessionService');
const { parse } = require('../schemas');
const { updateSessionSchema, checkoutSchema, resetSessionSchema, salesQuerySchema } = require('../validators/salesValidator');

async function getItems(req, res) {
  const query = parse(salesQuerySchema, req.query);
  const data = await service.getItems(req.store, query);
  res.json({ data });
}

async function getSession(req, res) {
  res.json({ data: await sessionService.get(req.store, req.account) });
}

async function updateSession(req, res) {
  const body = parse(updateSessionSchema, req.body);
  res.json({ data: await sessionService.update(req.store, req.account, body) });
}

async function checkout(req, res) {
  const body = parse(checkoutSchema, req.body);
  res.status(201).json({ data: await sessionService.checkout(req.store, req.account, body) });
}

async function resetSession(req, res) {
  const body = parse(resetSessionSchema, req.body);
  res.json({ data: await sessionService.reset(req.store, req.account, body) });
}

async function getOrders(req, res) {
  res.json({ data: await service.getOrders(req.store) });
}

async function cancelOrder(req, res, { ids }) {
  const data = await service.cancelOrder({ id: ids.id, store: req.store, account: req.account });
  res.json({ data });
}

module.exports = { getItems, getSession, updateSession, resetSession, getOrders, checkout, cancelOrder };
