const express = require('express');
const { create, destroy, index, update, show } = require('../controllers/product-comment.controller');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const { productCommentValidation } = require('../validation/product-comment.validation');
const router = express.Router();

router.get('/', protectRoute,adminRoute,index)
router.get('/:user_id', protectRoute,show)

router.post('/',protectRoute, productCommentValidation,handleValidationErrors,create)

router.patch('/:comment_id', protectRoute,adminRoute, update)

router.delete('/:comment_id', protectRoute,adminRoute, destroy)

module.exports = router;