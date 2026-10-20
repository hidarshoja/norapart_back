const express = require('express');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const { create, index, destroy , update, show } = require('../controllers/category.controller');
const { createCategoryValidation, updateCategoryValidation } = require('../validation/category.validation');
const router = express.Router()

router.get('/', index)
router.get('/show/:id', show)

router.post('/',protectRoute,adminRoute, createCategoryValidation,handleValidationErrors,create)

router.delete('/:id', protectRoute,adminRoute, destroy)


router.patch('/:id', protectRoute,adminRoute,updateCategoryValidation,handleValidationErrors, update)

module.exports = router