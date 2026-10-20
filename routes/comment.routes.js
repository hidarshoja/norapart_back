const express = require('express');
const { create, reply, destroy, index, update } = require('../controllers/comment.controller');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { commentVaalidtion, replyCommentValidation } = require('../validation/comment.validation');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const router = express.Router();

router.get('/', index)

router.post('/', protectRoute,adminRoute,commentVaalidtion,handleValidationErrors,create)
router.post('/reply', protectRoute,adminRoute,replyCommentValidation,handleValidationErrors,reply)

router.patch('/:comment_id', protectRoute,adminRoute, update)

router.delete('/:comment_id', protectRoute,adminRoute, destroy)
module.exports = router;