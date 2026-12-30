const { createTransfer } = require('../services/transfers/createTransfer');
const { dispatchTransfer } = require('../services/transfers/dispatchTransfer');
const { receiveTransfer } = require('../services/transfers/receiveTransfer');
const { validateCreate, validateReceive } = require('../validators/transferValidator');

async function create(req, res) {
  const body = validateCreate(req.body);
  res.status(201).json({ data: await createTransfer({ body, store: req.store, account: req.account }) });
}

async function dispatch(req, res, { ids }) {
  res.json({ data: await dispatchTransfer({ id: ids.id, store: req.store, account: req.account }) });
}

async function receive(req, res, { ids }) {
  const body = validateReceive(req.body);
  res.json({ data: await receiveTransfer({ id: ids.id, body, store: req.store, account: req.account }) });
}

module.exports = { create, dispatch, receive };
