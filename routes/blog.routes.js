const express = require('express');
const { create, createViews, destroy, index, show, update } = require('../controllers/blog.controller');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const { addBlogValidation, updateBlogValidation } = require('../validation/blog.validation');
const router = express.Router();

router.get('/', index)
router.get('/show/:blog_id', show)


router.post('/', protectRoute,adminRoute,addBlogValidation,handleValidationErrors,create)

router.patch('/:blog_id', protectRoute,adminRoute,updateBlogValidation,handleValidationErrors, update)
router.patch('/:blog_id/views', createViews)

router.delete('/:blog_id', protectRoute,adminRoute, destroy)

module.exports = router;