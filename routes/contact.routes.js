const express = require('express');
const { create, index, update } = require('../controllers/contact.controller');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const { addContactValidation, replyContactValidation } = require('../validation/contact.validation');
const router = express.Router();

router.get('/',protectRoute,adminRoute,index)

router.post('/', addContactValidation,handleValidationErrors,create)

router.patch('/:contact_id', protectRoute,adminRoute, update)


module.exports = router;