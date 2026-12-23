const { camelize } = require('../../lib');
const repository = require('../../repositories/salesRepository');
const { catalogStoreIds } = require('./common');

async function getItems(store, query) {
  const rows = await repository.listItems(catalogStoreIds(store), store.id, query.q);
  return rows.map(camelize);
}

module.exports = { getItems };
