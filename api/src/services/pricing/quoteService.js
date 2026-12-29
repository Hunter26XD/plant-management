const repository = require('../../repositories/pricingRepository');
const { calculatePrice } = require('../../pricing/calculatePrice');

async function getQuote(input) {
  const rules = await repository.listActiveRules();
  return calculatePrice(input, rules);
}

module.exports = { getQuote };
