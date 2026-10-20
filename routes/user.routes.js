const express = require('express');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { index, show,changePassword, changeProfile, changeRole, changeStatus } = require('../controllers/user.controllers');
const { changePasswordValidation, updateUserValidation } = require('../validation/user.validation');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const router = express.Router();

router.get('/', protectRoute,adminRoute,index)
router.get('/:user_id', protectRoute,show)

router.patch('/:user_id/change-status', protectRoute,adminRoute,changeStatus)
router.patch('/:user_id/change-password', protectRoute,changePasswordValidation,handleValidationErrors,changePassword)
router.patch('/:user_id/change-profile', protectRoute,updateUserValidation,handleValidationErrors,changeProfile)
router.patch('/:user_id/change-role', protectRoute,adminRoute,changeRole)

module.exports = router;