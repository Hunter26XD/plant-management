// Mỗi loại rule là một hàm (amount, input, params) => amount mới

function discount(amount, percent) {
  return Math.round((amount * (100 - percent)) / 100);
}

function normalize(text) {
  return String(text || '').trim().normalize('NFC').toLowerCase();
}

function wholesaleTier(amount, input, params) {
  if (input.customerType !== 'WHOLESALE') return amount;

  // Lấy mốc cao nhất mà số lượng đạt tới
  const tiers = [...params.tiers].sort((a, b) => b.minQty - a.minQty);
  const tier = tiers.find((t) => input.qty >= t.minQty);

  return tier ? discount(amount, tier.percentOff) : amount;
}

function categoryDiscount(amount, input, params) {
  const matched = params.categories.some((c) => normalize(c) === normalize(input.category));
  return matched ? discount(amount, params.percentOff) : amount;
}

function vat(amount, input, params) {
  return Math.round((amount * (100 + params.percent)) / 100);
}

module.exports = {
  WHOLESALE_TIER: wholesaleTier,
  CATEGORY_DISCOUNT: categoryDiscount,
  VAT: vat,
};
