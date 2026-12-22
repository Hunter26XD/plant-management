const router = require('express').Router();
const { route } = require('../route');
const { authenticate, inStore } = require('../middleware');
const controller = require('../controllers/salesController');

router.use(authenticate);
router.get('/items', inStore('sales:read'), route(controller.getItems));
router.get('/orders', inStore('sales:read'), route(controller.getOrders));
router.get('/session', inStore('sales:create'), route(controller.getSession));
router.put('/session', inStore('sales:create'), route(controller.updateSession));
router.delete('/session', inStore('sales:create'), route(controller.resetSession));
router.post('/session/checkout', inStore('sales:create'), inStore('sales:checkout'), route(controller.checkout));
router.post('/orders/:id/cancel', inStore('sales:cancel'), route([':id'], controller.cancelOrder, {
  notFound: 'Không tìm thấy đơn hàng',
}));

module.exports = router;
