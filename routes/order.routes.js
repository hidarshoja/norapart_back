const express = require('express');
const { index, create, update, payment,verify,show,cancel } = require('../controllers/order.controller');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { createOrdersValidation, refUpdateOrderValidation } = require('../validation/order.validation');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const router = express.Router()

router.get('/',protectRoute,adminRoute,index)
router.get('/:user_id/:mode',protectRoute,show)

router.post('/',protectRoute,createOrdersValidation,handleValidationErrors, create)
router.post('/payment',protectRoute, payment)
router.post('/verify',protectRoute, verify)
router.post('/cancel',protectRoute, cancel)

router.patch('/:address_id',protectRoute,refUpdateOrderValidation,handleValidationErrors, update)

module.exports = router