const express = require('express');
const { index, show } = require('../controllers/torob.controller');
const router = express.Router();

router.post("/products", index);
router.post("/product/:slug", show);

module.exports = router;

