const { Op } = require('sequelize');
const { isIP } = require('node:net');

function parsePagination(query) {
    const integer = (value, fallback) => {
        if (value === undefined) return fallback;
        if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
            throw new RangeError('Pagination parameters must be positive integers.');
        }
        return Number(value);
    };
    const page = integer(query.page, 1);
    const limit = integer(query.item_per_page, 50);
    const offset = (page - 1) * limit;
    if (limit > 500 || !Number.isSafeInteger(offset)) {
        throw new RangeError('item_per_page must be at most 500 and the page offset must be a safe integer.');
    }
    return { page, limit, offset };
}

function publicUrl(value, base) {
    const url = new URL(value, base);
    const host = url.hostname;
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
        !host.includes('.') || host.endsWith('.localhost') || host.endsWith('.local') ||
        host.endsWith('.internal') || isIP(host) || host.startsWith('[')) {
        throw new Error('Emalls requires public HTTPS URLs without credentials or temporary query strings.');
    }
    return url.href;
}

function priceNumber(value) {
    if (typeof value !== 'string' && typeof value !== 'number') throw new Error('Missing product price.');
    if (!/^\d+(\.\d+)?$/.test(String(value))) throw new Error('Invalid product price.');
    const price = Math.round(Number(value));
    if (!Number.isSafeInteger(price) || price < 0) throw new Error('Invalid product price.');
    return price;
}

function mapProduct(product, siteUrl, imageBaseUrl) {
    if (!product.name?.trim() || !product.slug?.trim() || !product.categories?.name?.trim() || !product.images?.[0]?.image_url) {
        throw new Error(`Emalls product ${product.id} is missing a required name, slug, category or image.`);
    }
    const regularPrice = priceNumber(product.price);
    const hasOffer = product.price_with_off !== null && product.price_with_off !== undefined && product.price_with_off !== '';
    const price = hasOffer ? priceNumber(product.price_with_off) : regularPrice;
    const amount = Number(product.amount);
    if (!Number.isFinite(amount)) throw new Error(`Emalls product ${product.id} has invalid inventory.`);
    return {
        title: product.name,
        id: String(product.id),
        price,
        old_price: price < regularPrice ? regularPrice : null,
        category: product.categories.name,
        image: publicUrl(product.images[0].image_url, imageBaseUrl),
        is_available: amount > 0,
        url: publicUrl(`/shop/${encodeURIComponent(product.slug)}/`, siteUrl),
    };
}

async function getProducts(db, pagination, env = process.env) {
    const siteUrl = publicUrl(env.PUBLIC_SITE_URL || env.FRONTEND_URL);
    const imageBaseUrl = publicUrl(env.BACKEND_URL);
    const { page, limit, offset } = pagination;
    const { count, rows } = await db.Product.findAndCountAll({
        where: { statuse: 'active', call_for_price: 'inactive' },
        attributes: ['id', 'name', 'slug', 'price', 'price_with_off', 'amount'],
        include: [{
            model: db.Category,
            as: 'categories',
            attributes: ['name'],
            required: true,
            where: { statuse: 'active' },
        }],
        order: [['id', 'ASC']],
        limit,
        offset,
    });
    // One batch for this page, avoiding a has-many join that distorts pagination.
    const images = rows.length ? await db.ProductImage.findAll({
        where: { product_id: { [Op.in]: rows.map(product => product.id) }, statuse: 'active' },
        attributes: ['product_id', 'image_url'],
        order: [['id', 'ASC']],
        raw: true,
    }) : [];
    const mainImages = new Map();
    for (const image of images) {
        const key = String(image.product_id);
        if (!mainImages.has(key)) mainImages.set(key, image);
    }
    return {
        success: true,
        products: rows.map(product => mapProduct({
            ...product.get({ plain: true }),
            images: [mainImages.get(String(product.id))],
        }, siteUrl, imageBaseUrl)),
        total_items: count,
        pages_count: Math.ceil(count / limit),
        item_per_page: limit,
        page_num: page,
    };
}

module.exports = { parsePagination, getProducts, mapProduct };
