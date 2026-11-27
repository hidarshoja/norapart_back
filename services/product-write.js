const { randomUUID } = require('node:crypto');
const { cleanText } = require('./product-seo');
const seoKeys = ['metaTitle', 'metaDescription', 'focusKeyword', 'secondaryKeywords', 'canonicalUrl', 'ogTitle', 'ogDescription', 'ogImage', 'index', 'follow'];
function normalizeSeo(body, previous = {}) {
    const seo = { ...previous };
    for (const key of seoKeys) {
        if (Object.prototype.hasOwnProperty.call(body.seo || {}, key)) seo[key] = body.seo[key];
    }
    if (body.seo_title !== undefined && body.seo?.metaTitle === undefined) seo.metaTitle = cleanText(body.seo_title);
    if (body.seo_description !== undefined && body.seo?.metaDescription === undefined) seo.metaDescription = cleanText(body.seo_description);
    return { seo, seo_title: seo.metaTitle ?? null, seo_description: seo.metaDescription ?? null };
}
function slugify(name) {
    return String(name).normalize('NFC').trim().toLowerCase().replace(/[^\p{L}\p{N}\u200c]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 240).replace(/-+$/g, '') || `product-${randomUUID().slice(0, 8)}`;
}
async function chooseSlug(db, name, requested, productId, transaction) {
    let slug = requested?.trim() || slugify(name);
    for (let attempt = 0; attempt < 10; attempt++) {
        const reserved = await db.ProductSlug.findByPk(slug, { transaction });
        const current = await db.Product.findOne({ where: { slug }, attributes: ['id'], transaction });
        if ((!reserved || String(reserved.product_id) === String(productId)) && (!current || String(current.id) === String(productId))) return slug;
        if (requested) { const error = new Error('این نامک قبلاً استفاده شده است'); error.status = 409; throw error; }
        slug = `${slugify(name).slice(0, 230)}-${randomUUID().slice(0, 8)}`;
    }
    throw new Error('Unable to allocate product slug.');
}
async function reserveSlug(db, slug, productId, transaction) {
    const [record] = await db.ProductSlug.findOrCreate({ where: { slug }, defaults: { product_id: productId }, transaction });
    if (String(record.product_id) !== String(productId)) { const error = new Error('این نامک قبلاً استفاده شده است'); error.status = 409; throw error; }
}
module.exports = { normalizeSeo, slugify, chooseSlug, reserveSlug };
