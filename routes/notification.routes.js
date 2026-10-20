const express = require('express');
const { index,create,update,destroy } = require('../controllers/notification.controller');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const { addNotificationValidation, updateNotificationValidate } = require('../validation/notification.validation');
const { handleValidationErrors } = require('../middlewares/validate.middleware');
const route = express.Router();

route.get('/',protectRoute, index)
route.post('/',protectRoute,adminRoute,addNotificationValidation,handleValidationErrors, create)
route.patch('/:notification_id',protectRoute,adminRoute,updateNotificationValidate,handleValidationErrors, update)
route.delete('/:notification_id',protectRoute,adminRoute, destroy)


module.exports = route;