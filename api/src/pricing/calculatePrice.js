// Hàm thuần: không đọc DB, không gọi new Date().
const off = (amount, percent) => Math.round((amount * (100 - percent)) / 100);

const strategies = {
  WHOLESALE_TIER: (amount, input, p) => {
    if (input.customerType !== 'WHOLESALE') return amount;
    const tier = [...p.tiers].sort((a, b) => b.minQty - a.minQty).find((t) => input.qty >= t.minQty);
    return tier ? off(amount, tier.percentOff) : amount;
  },
  CATEGORY_DISCOUNT: (amount, input, p) => {
    const norm = (s) => String(s || '').trim().normalize('NFC').toLowerCase();
    return p.categories.some((c) => norm(c) === norm(input.category)) ? off(amount, p.percentOff) : amount;
  },
  VAT: (amount, _input, p) => Math.round((amount * (100 + p.percent)) / 100),
};

function calculatePrice(input, rules) {
  const base = input.unitPrice * input.qty;
  let total = base;
  const steps = [];
  for (const rule of [...rules].sort((a, b) => a.priority - b.priority)) {
    const apply = strategies[rule.type];
    if (!apply) throw new Error(`Unknown rule type: ${rule.type}`);
    const after = apply(total, input, rule.params);
    steps.push({ rule: rule.type, before: total, after });
    total = after;
  }
  return { base, total, steps };
}

module.exports = { calculatePrice };
