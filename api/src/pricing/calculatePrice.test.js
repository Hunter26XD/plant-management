import { createRequire } from 'node:module';
import { describe, it, expect } from 'vitest';

const { calculatePrice } = createRequire(import.meta.url)('./calculatePrice.js');

const tier = { type: 'WHOLESALE_TIER', priority: 10, params: { tiers: [{ minQty: 20, percentOff: 10 }, { minQty: 50, percentOff: 15 }] } };
const category = { type: 'CATEGORY_DISCOUNT', priority: 20, params: { categories: ['Sen đá'], percentOff: 5 } };
const vat = { type: 'VAT', priority: 90, params: { percent: 8 } };
const input = (qty, extra) => ({ unitPrice: 10000, qty, customerType: 'WHOLESALE', category: 'Khác', ...extra });

describe('calculatePrice', () => {
  it.each([
    [19, 205200],
    [20, 194400],
    [49, 476280],
    [50, 459000],
  ])('biên số lượng: %i chậu = %i', (qty, total) => {
    expect(calculatePrice(input(qty), [tier, vat]).total).toBe(total);
  });

  it('khách lẻ không được giảm giá sỉ', () => {
    expect(calculatePrice(input(50, { customerType: 'RETAIL' }), [tier, vat]).total).toBe(540000);
  });

  it('áp dụng theo priority, không theo thứ tự mảng', () => {
    const r = calculatePrice(input(20, { category: 'Sen đá' }), [vat, category, tier]);
    expect(r.steps.map((s) => [s.rule, s.before, s.after])).toEqual([
      ['WHOLESALE_TIER', 200000, 180000],
      ['CATEGORY_DISCOUNT', 180000, 171000],
      ['VAT', 171000, 184680],
    ]);
    expect(r.total).toBe(184680);
  });

  it('loại rule lạ thì báo lỗi', () => {
    expect(() => calculatePrice(input(1), [{ type: 'X', priority: 1, params: {} }])).toThrow('Unknown rule type');
  });
});
