const { parsePagination, getProducts } = require('../services/emalls.service');

function createIndex(db, env = process.env, logger = console) {
    return async (req, res) => {
        let pagination;
        try {
            pagination = parsePagination(req.query);
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
        try {
            const feed = await getProducts(db, pagination, env);
            res.set('Cache-Control', 'no-store');
            return res.json(feed);
        } catch (error) {
            logger.error('Error fetching Emalls products:', error);
            return res.status(500).json({ success: false, message: 'Unable to fetch product feed.' });
        }
    };
}

module.exports = { createIndex };
