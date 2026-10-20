const express = require('express');
const { index, create, update, destroy } = require('../controllers/question.controller');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { questionVaalidtion, questionVaalidtionUpdate } = require('../validation/question.validation');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const router = express.Router();

router.get('/', index)

router.post('/', protectRoute,adminRoute,questionVaalidtion,handleValidationErrors,create)

router.patch('/:question_id', protectRoute,adminRoute,questionVaalidtionUpdate,handleValidationErrors, update)

router.delete('/:question_id', protectRoute,adminRoute, destroy)


module.exports = router