const express = require('express');
const { createViews, getAllOptions, getDailyIpCounts, getIncome, updateOptions, getByKey } = require('../controllers/setting.controller');
const { adminRoute, protectRoute } = require('../middlewares/auth.middleware');
const router = express.Router()

router.get('/views/statistic',protectRoute,adminRoute,getDailyIpCounts)
router.get('/income/statistic',protectRoute,adminRoute,getIncome)
router.get('/about-us',getAllOptions)
router.get('/about-us/key/:key',getByKey)

router.post('/views',createViews)

router.patch('/about-us/update',updateOptions)

module.exports = router