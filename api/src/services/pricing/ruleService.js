const { HttpError } = require('../../errors');
const { transaction } = require('../../utils/transaction');
const repository = require('../../repositories/pricingRepository');

const listRules = () => repository.listRules();

// Tạo phiên bản mới và đóng bản cũ, không sửa rule đang chạy
function createRuleVersion(rule, accountId) {
  return transaction(async (client) => {
    await repository.lockType(client, rule.type);

    const { start, isPast } = await repository.resolveStartTime(client, rule.effectiveFrom);
    if (isPast) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Thời điểm hiệu lực không được ở quá khứ');
    }

    const open = await repository.findOpenRule(client, rule.type, start);
    if (open?.startsLater) {
      throw new HttpError(409, 'CONFLICT', 'Đã có phiên bản hẹn giờ muộn hơn, hãy chọn thời điểm sau nó');
    }
    if (open) await repository.closeRule(client, open.id, start);

    return repository.insertRule(client, rule, start, accountId);
  });
}

module.exports = { listRules, createRuleVersion };
