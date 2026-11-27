const express = require('express');
const db = require('../models/index');
const { createIndex } = require('../controllers/emalls.controller');
const router = express.Router();

router.get('/products', createIndex(db));

module.exports = router;
