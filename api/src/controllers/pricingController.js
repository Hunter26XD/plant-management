const ruleService = require('../services/pricing/ruleService');
const quoteService = require('../services/pricing/quoteService');
const { validateRule, validateQuote } = require('../validators/pricingValidator');

async function getRules(req, res) {
  res.json({ data: await ruleService.listRules() });
}

async function createRule(req, res) {
  const rule = validateRule(req.body);
  res.status(201).json({ data: await ruleService.createRuleVersion(rule, req.account.id) });
}

async function quote(req, res) {
  const input = validateQuote(req.body);
  res.json({ data: await quoteService.getQuote(input) });
}

module.exports = { getRules, createRule, quote };
