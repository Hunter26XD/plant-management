// Mỗi loại rule: tên, priority gợi ý, ô nhập (chữ), cách đổi sang params và cách hiển thị
const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

export const RULE_TYPES = {
  WHOLESALE_TIER: {
    label: 'Giảm giá sỉ theo số lượng', priority: 10,
    fields: [['tiers', 'Các mốc (số lượng:% giảm)', '20:10, 50:15']],
    toParams: (v) => ({ tiers: list(v.tiers).map((t) => { const [minQty, percentOff] = t.split(':').map(Number); return { minQty, percentOff }; }) }),
    describe: (p) => p.tiers.map((t) => `từ ${t.minQty} chậu giảm ${t.percentOff}%`).join('; '),
  },
  CATEGORY_DISCOUNT: {
    label: 'Giảm giá theo danh mục', priority: 20,
    fields: [['categories', 'Danh mục (cách nhau bằng dấu phẩy)', 'Sen đá'], ['percentOff', '% giảm', '5']],
    toParams: (v) => ({ categories: list(v.categories), percentOff: Number(v.percentOff) }),
    describe: (p) => `${p.categories.join(', ')}: giảm ${p.percentOff}%`,
  },
  VAT: {
    label: 'Thuế VAT', priority: 90,
    fields: [['percent', '% thuế', '8']],
    toParams: (v) => ({ percent: Number(v.percent) }),
    describe: (p) => `${p.percent}%`,
  },
};
