const { HttpError } = require('../../errors');

function assertCanModify(account, storePermissions, receipt) {
  if (receipt.status !== 'draft') {
    throw new HttpError(409, 'RECEIPT_CONFIRMED', 'Phiếu đã nhập kho nên không thể sửa hoặc xóa');
  }

  const canManageOthers = storePermissions.includes('inventory:confirm');
  if (!canManageOthers && receipt.created_by !== account.id) {
    throw new HttpError(403, 'FORBIDDEN', 'Chỉ người tạo phiếu hoặc người có quyền xác nhận mới sửa được phiếu này');
  }
}

module.exports = { assertCanModify };
