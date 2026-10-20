const express = require('express');
const { getProfile, login, logout, refreshToken, signup } = require('../controllers/auth.controller');
const { validateLogin, validateSignup } = require('../validation/auth.validation');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const { protectRoute } = require('../middlewares/auth.middleware');
const router = express.Router();

// router.use(handleValidationErrors);

router.post("/signup", validateSignup,handleValidationErrors,signup);
router.post("/login", validateLogin, handleValidationErrors, login);
router.post("/logout", logout);
router.post("/refresh-token", refreshToken);


router.get("/profile", protectRoute,getProfile);

module.exports = router;