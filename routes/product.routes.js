const express = require('express');
const { index, create, show, destroy, update, destroyImage, createOffer, destroyOffer, getOffers, bulkUpdatePrice, updatePrice } = require('../controllers/product.controller');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { createProductValidation, offerValidation, updateProductValidation, bulkPriceValidation } = require('../validation/product.validation');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const router = express.Router()

router.get('/',index)
router.get('/admin', protectRoute, adminRoute, index)
router.get('/offers',getOffers)

router.get('/show/:slug',show)
router.get('/admin/show/:slug', protectRoute, adminRoute, show)

router.post(
    '/',
    protectRoute,
    adminRoute, 
    createProductValidation,
    handleValidationErrors,
    create
)

router.post('/offers',protectRoute,adminRoute,offerValidation,handleValidationErrors,createOffer)

router.patch(
    '/bulk-price',
    protectRoute,
    adminRoute,
    bulkPriceValidation,
    handleValidationErrors,
    bulkUpdatePrice
)

router.patch('/price/:id', protectRoute, adminRoute, updatePrice)

router.delete('/:slug', protectRoute,adminRoute, destroy)
router.delete('/image/delete/:id/', protectRoute,adminRoute, destroyImage)
router.delete('/offers/delete/:id/', protectRoute,adminRoute, destroyOffer)

router.patch('/:slug', protectRoute,adminRoute, updateProductValidation,handleValidationErrors,update)


module.exports = router
