const { randomUUID } = require('crypto');
const db = require('../models/index');
const generateSlug = async(name) => {
    let slug = name
    .trim()
    .replace(/[\s]+/g, '-')
    .replace(/[^آ-یa-zA-Z0-9-]/g, '');

    
    const existingProduct = await db.Product.findOne({ where: { slug } });
    if (existingProduct) {
        slug = `${slug}-${randomUUID().slice(0, 8)}`; // Append a unique identifier
    }

    return slug;
};

module.exports = { generateSlug };
