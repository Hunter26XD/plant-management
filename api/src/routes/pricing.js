const router = require('express').Router();
const { route } = require('../route');
const { authenticate, can, inStore } = require('../middleware');
const controller = require('../controllers/pricingController');

router.use(['/pricing-rules', '/pricing'], authenticate);
router.get('/pricing-rules', inStore('sales:read'), route(controller.getRules));
router.post('/pricing-rules', can('pricing:manage'), route(controller.createRule));
router.post('/pricing/quote', inStore('sales:read'), route(controller.quote));

module.exports = router;
