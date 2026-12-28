// Hàm thuần: không đọc DB, không gọi new Date()
const strategies = require('./strategies');

function calculatePrice(input, rules) {
  const base = input.unitPrice * input.qty;
  const ordered = [...rules].sort((a, b) => a.priority - b.priority);
  const steps = [];
  let total = base;

  for (const rule of ordered) {
    const apply = strategies[rule.type];
    if (!apply) throw new Error(`Unknown rule type: ${rule.type}`);

    const after = apply(total, input, rule.params);
    steps.push({ rule: rule.type, before: total, after });
    total = after;
  }

  return { base, total, steps };
}

module.exports = { calculatePrice };
