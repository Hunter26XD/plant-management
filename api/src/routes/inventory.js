// Routes chỉ khai báo endpoint và middleware; nghiệp vụ nằm trong service/controller.
const router = require('express').Router();
const { route } = require('../route');
const { authenticate, inStore } = require('../middleware');
const controller = require('../controllers/inventoryController');

router.use(authenticate);

router.get('/items', inStore('inventory:read', 'inventory:import'), route(controller.getItems));
router.get('/stock', inStore('inventory:read'), route(controller.getStock));

router.get('/receipts', inStore('inventory:read'), route(controller.getReceipts));
router.get('/receipts/:id', inStore('inventory:read'), route([':id'], controller.getReceipt, {
  notFound: 'Không tìm thấy phiếu nhập',
}));
router.post('/receipts', inStore('inventory:import'), route(controller.createReceipt));
router.patch('/receipts/:id', inStore('inventory:import', 'inventory:confirm'), route([':id'], controller.updateReceipt, {
  notFound: 'Không tìm thấy phiếu nhập',
}));
router.delete('/receipts/:id', inStore('inventory:import', 'inventory:confirm'), route([':id'], controller.deleteReceipt, {
  notFound: 'Không tìm thấy phiếu nhập',
}));
router.post('/receipts/:id/confirm', inStore('inventory:confirm'), route([':id'], controller.confirmReceipt, {
  notFound: 'Không tìm thấy phiếu nhập',
}));

module.exports = router;
