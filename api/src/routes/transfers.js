// X-Store-Id là chi nhánh gửi khi tạo/xuất, là chi nhánh nhận khi nhận hàng
const router = require('express').Router();
const { route } = require('../route');
const { authenticate, inStore } = require('../middleware');
const controller = require('../controllers/transferController');

const notFound = { notFound: 'Không tìm thấy phiếu điều chuyển' };

router.use(authenticate);
router.post('/', inStore('inventory:export'), route(controller.create));
router.post('/:id/dispatch', inStore('inventory:export'), route([':id'], controller.dispatch, notFound));
router.post('/:id/receive', inStore('inventory:import'), route([':id'], controller.receive, notFound));

module.exports = router;
