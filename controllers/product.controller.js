const db = require('../models/index');
const { normalizeSeo, chooseSlug, reserveSlug } = require('../services/product-write');
const { buildSeo } = require('../services/product-seo');
const saveImages = require('../libs/product.upload');
const fs = require('fs');
const { Sequelize, Op } = require('sequelize');
const moment = require('moment-jalaali');
const index = async (req, res) => {
    try {
        const { page = 1, limit = 10, all = false, mode, categoryId, brand, priceFilter } = req.query;

        const pageNumber = parseInt(page, 10);
        const limitNumber = parseInt(limit, 10);

        // Base query options
        const queryOptions = {
            where: req.user?.role === 'admin' ? {} : { statuse: 'active' },
            attributes: req.user?.role === 'admin' ? undefined : { exclude: ['cooperation_price'] },
            order: [['createdAt', 'DESC']],
            include: [
                {
                    model: db.Category,
                    as: 'categories',
                    attributes: ['id', 'name'],
                    where: { ...(req.user?.role === 'admin' ? {} : { statuse: 'active' }), ...(categoryId !== '0' && categoryId ? { id: categoryId } : {}) },
                    required: true,
                },
                {
                    model: db.ProductImage,
                    as: 'images',
                    attributes: ['id', 'image_url'],
                },
                {
                    model: db.ProductComment,
                    as: 'comments',
                    attributes: ['id', 'body', 'rate', 'createdAt'],
                    where: { status: 'published' },
                    required: false,
                    include: [
                        {
                            model: db.User,
                            as: 'user',
                            attributes: ['id', 'first_name', 'last_name'],
                        },
                    ],
                },
            ],
        };

        // Filter by machine if provided
        if (brand !== '' && brand) {
            queryOptions.where = {
                ...queryOptions.where,
                brand: brand,
            };
        }

        // Apply price filters (low price, high price, best sellers)
        if (priceFilter !== '' && priceFilter) {
            if (priceFilter === 'cheap') {
                queryOptions.order = [['price', 'ASC']];
            } else if (priceFilter === 'expensive') {
                queryOptions.order = [['price', 'DESC']];
            } else if (priceFilter === 'popular') {
                queryOptions.order = [['buy_count', 'DESC']];
            }
        }


        // Handle pagination
        if (!all) {
            queryOptions.limit = limitNumber;
            queryOptions.offset = (pageNumber - 1) * limitNumber;
        }

        // Handling different modes (buy, suggestion, offer)
        if (mode === 'buy') {
            const products = await db.Product.findAll({
                where: { statuse: 'active' },
                attributes: { exclude: ['cooperation_price'] },
                order: [['buy_count', 'DESC']],
                limit: 4,
                include: [
                    {
                        model: db.ProductImage,
                        as: 'images',
                        attributes: ['id', 'image_url'],
                    },
                ],
            });
            return res.json(products);
        } else if (mode === 'suggestion') {
            const products = await db.Product.findAll({
                attributes: { exclude: ['cooperation_price'] },
                where: {
                    statuse: 'active',
                    suggestion: 'active',
                    amount: {
                        [Op.gt]: 0,
                    },
                },
                order: [['updatedAt', 'DESC']],
                limit: 4,
                include: [
                    {
                        model: db.ProductImage,
                        as: 'images',
                        attributes: ['id', 'image_url'],
                    },
                    {
                        model: db.Category,
                        as: 'categories',
                        attributes: ['id', 'name'],
                    },
                ],
            });
            return res.json(products);
        } else if (mode === 'offer') {
            const products = await db.Product.findAll({
                where: {
                    statuse: 'active',
                    price_with_off: {
                        [Op.ne]: null,
                    },
                },
                order: [['updatedAt', 'DESC']],
                attributes: ['id', 'name'],
                include: [
                    {
                        model: db.ProductImage,
                        as: 'images',
                        attributes: ['id', 'image_url'],
                    },
                ],
            });
            return res.json(products);
        }

        // Default behavior (get all products with pagination)
        const products = await db.Product.findAndCountAll(queryOptions);

        return res.json({
            products: products.rows,
            totalCount: products.count,
            totalPages: all ? 1 : Math.ceil((products.count - 1) / limitNumber),
            currentPage: all ? 1 : pageNumber,
            limit: all ? products.count : limitNumber,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching products', error: error.message });
    }
};


const create = async (req, res) => {
    try {
        const images = await saveImages(req.body.images, ' products');
        const products = await db.sequelize.transaction(async transaction => {
            const slug = await chooseSlug(db, req.body.name, req.body.slug, undefined, transaction);
            const payload = { ...req.body, ...normalizeSeo(req.body), slug,
                call_for_price: req.body.call_for_price === 'active' ? 'active' : 'inactive',
                product_type: req.body.product_type === 'group' ? 'group' : 'single' };
            if (payload.call_for_price === 'active') { payload.price = payload.price || '0'; payload.price_with_off = null; }
            const product = await db.Product.create(payload, { transaction });
            await reserveSlug(db, slug, product.id, transaction);
            await db.ProductImage.bulkCreate(images.map((image, index) => ({ product_id: product.id, image_url: image, alt_text: req.body.image_alts?.[index] || null })), { transaction });
            return product;
        });
        return res.status(201).json({ message: 'محصول با موفقیت ایجاد شد', products });
    } catch (error) {
        console.error('Product creation failed:', error);
        return res.status(error.status || (error.name === 'SequelizeUniqueConstraintError' ? 409 : 500)).json({ message: error.status === 409 || error.name === 'SequelizeUniqueConstraintError' ? 'نامک تکراری است؛ نامک دیگری انتخاب کنید' : 'ذخیره محصول انجام نشد' });
    }
};

function isMissingAltTextColumn(error) {
    const message = String(error?.message || error?.original?.message || '');
    return /Unknown column ['`]?alt_text['`]?/i.test(message);
}

async function findProductForShow(req, { includeAltText = true } = {}) {
    return db.Product.findOne({
        where: { slug: req.params.slug, ...(req.user?.role === 'admin' ? {} : { statuse: 'active' }) },
        attributes: req.user?.role === 'admin' ? undefined : { exclude: ['cooperation_price'] },
        include: [
            {
                model: db.Category,
                as: 'categories',
                attributes: ['id', 'name'],
                ...(req.user?.role === 'admin' ? {} : { where: { statuse: 'active' }, required: true }),
            },
            {
                model: db.ProductImage,
                as: 'images',
                attributes: includeAltText ? ['id', 'image_url', 'alt_text'] : ['id', 'image_url'],
                separate: true,
                order: [['id', 'ASC']],
                ...(req.user?.role === 'admin' ? {} : { where: { statuse: 'active' } }),
            },
            {
                model: db.ProductComment,
                as: 'comments',
                attributes: ['body', 'rate', 'status', 'createdAt'],
                where: { status: 'published' },
                required: false,
                include: [{
                    model: db.User,
                    as: 'user',
                    attributes: ['first_name', 'last_name'],
                }],
            },
        ],
    });
}

// ! show product by slug
const show = async (req, res) => {
    try {
        let product;
        try {
            product = await findProductForShow(req, { includeAltText: true });
        } catch (error) {
            if (!isMissingAltTextColumn(error)) throw error;
            console.warn('product_images.alt_text missing; retrying show without alt_text. Run: npm run migrate:product-seo');
            product = await findProductForShow(req, { includeAltText: false });
        }

        if (!product) {
            try {
                const history = await db.ProductSlug.findByPk(req.params.slug);
                const current = history && await db.Product.findByPk(history.product_id, { attributes: ['slug', 'statuse'] });
                if (current?.statuse === 'active' && current.slug !== req.params.slug) {
                    return res.redirect(301, `/api/product/show/${encodeURIComponent(current.slug)}`);
                }
            } catch (error) {
                console.warn('product_slugs lookup skipped:', error.message);
            }
            return res.status(404).json({ message: 'محصول یافت نشد' });
        }
        const data = await db.ProductComment.findAll({
            where: { product_id: product.id, status: 'published' },
            attributes: [
                [Sequelize.fn('AVG', Sequelize.col('rate')), 'average'],
                [Sequelize.fn('COUNT', Sequelize.col('id')), 'totalCount'],
                [Sequelize.col('rate'), 'rating'],
                [Sequelize.fn('COUNT', Sequelize.col('rate')), 'count'],
            ],
            group: ['rate'],
            raw: true,
        });

        const totalCount = data.reduce((acc, cur) => acc + Number(cur.count), 0);
        const average = data.reduce(
            (acc, cur) => acc + Number(cur.rating) * Number(cur.count),
            0
        ) / totalCount;
        const counts = [1, 2, 3, 4, 5].map((rating) => ({
            rating,
            count: data.find((d) => Number(d.rating) === rating)?.count || 0,
        }));
        const reviews = {
            average: totalCount ? parseFloat(average.toFixed(1)) : 0,
            totalCount: parseInt(totalCount, 10),
            counts,
        };

        const plain = product.get({ plain: true });
        let pageSeo;
        if (req.user?.role !== 'admin') {
            try { pageSeo = buildSeo(plain); }
            catch (error) { console.warn('pageSeo skipped:', error.message); }
        }
        res.set('Cache-Control', 'no-store');
        return res.status(200).json({ reviews, product, pageSeo });
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: 'دریافت محصول انجام نشد' });
    }
}

//! delete a product
const destroy = async(req,res)=>{
    try{
        const {slug} = req.params
        const product = await db.Product.findOne({
            where: {slug},
        })

        if (!product){
            return res.status(404).json({message: 'محصولی یافت نشد'});
        }
        const images = await db.ProductImage.findAll({where : {product_id:product.id}})

        // Delete each image file
        for (const image of images) {
            const imagePath = `${process.cwd()}/storage${image?.image_url}`// Adjust this path if necessary
            if (fs.existsSync(imagePath)) {
                fs.unlink(imagePath, (err) => {
                    if (err) {
                        console.error('Error deleting file:', imagePath, err);
                    } else {
                        console.log('Deleted file:', imagePath);
                    }
                });
            } else {
                console.log('File not found:', imagePath);
            }
        }
        await db.ProductImage.destroy({ where: { product_id: product.id } });

        await db.Product.destroy({ where: { id: product.id } });

        return res.status(200).json({ message: 'محصول و تصاویر مربوطه با موفقیت حذف شدند' });

    }catch (e) {
        console.log(e)
    }
}

//! edit a product
const update = async (req, res) => {
    try {
        const newImages = req.body.images?.length ? await saveImages(req.body.images, ' products') : [];
        const saved = await db.sequelize.transaction(async transaction => {
            const product = await db.Product.findOne({ where: { slug: req.params.slug }, transaction, lock: transaction.LOCK.UPDATE });
            if (!product) { const error = new Error('Not found'); error.status = 404; throw error; }
            const slug = req.body.slug?.trim() ? await chooseSlug(db, req.body.name || product.name, req.body.slug, product.id, transaction) : product.slug;
            await reserveSlug(db, product.slug, product.id, transaction);
            await reserveSlug(db, slug, product.id, transaction);
            const payload = { ...req.body, ...normalizeSeo(req.body, product.seo || { metaTitle: product.seo_title || '', metaDescription: product.seo_description || '' }), slug,
                call_for_price: req.body.call_for_price === 'active' ? 'active' : 'inactive',
                product_type: req.body.product_type === 'group' ? 'group' : 'single' };
            if (payload.call_for_price === 'active') { payload.price = payload.price || '0'; payload.price_with_off = null; }
            else if (!Number.isFinite(Number(payload.price)) || Number(payload.price) <= 0) { const error = new Error('Invalid price'); error.status = 400; throw error; }
            await product.update(payload, { transaction });
            for (const image of req.body.existing_image_alts || []) {
                const [changed] = await db.ProductImage.update({ alt_text: image.alt_text }, { where: { id: image.id, product_id: product.id }, transaction });
                if (!changed && !await db.ProductImage.findOne({ where: { id: image.id, product_id: product.id }, transaction })) {
                    const error = new Error('Invalid image'); error.status = 400; throw error;
                }
            }
            if (newImages.length) await db.ProductImage.bulkCreate(newImages.map((image, index) => ({ product_id: product.id, image_url: image, alt_text: req.body.image_alts?.[index] || null })), { transaction });
            return product;
        });
        return res.json({ message: 'محصول با موفقیت ویرایش شد', slug: saved.slug });
    } catch (error) {
        console.error('Product update failed:', error);
        const status = error.status || (error.name === 'SequelizeUniqueConstraintError' ? 409 : 500);
        return res.status(status).json({ message: status === 409 ? 'نامک تکراری است؛ نامک دیگری انتخاب کنید' : status === 404 ? 'محصول یافت نشد' : 'ویرایش محصول انجام نشد' });
    }
};

//! delete a image
const destroyImage = async(req,res)=>{
    const {id} = req.params
    try{
        const image = await db.ProductImage.findOne({
            where:{
                id
            }
        })

        if (!image) {
            return res.status(404).json({message: 'عکسی یافت نشد'})
        }
        const imagePath = `${process.cwd()}/storage${image?.image_url}`// Adjust this path if necessary
        if (fs.existsSync(imagePath)) {
            fs.unlink(imagePath, (err) => {
                if (err) {
                    console.error('Error deleting file:', imagePath, err);
                } else {
                    console.log('Deleted file:', imagePath);
                }
            });
        } else {
            console.log('File not found:', imagePath);
        }
        image.destroy()
        return res.status(200).json({message: 'عکسی با موفقیت پاک گردید'})

    }catch (e) {
        console.log(e)
    }
}

// ! get all offers
const getOffers = async(req,res) =>{
    try{
        const now = new Date();
        const persianNow = moment(now).format('jYYYY-jMM-jDD HH:mm:ss');
        const offers = await db.Suggestion.findOne({
            where: {
                expired_at: {
                    [Op.gt]: persianNow,
                }
            },
            attributes: ['id','expired_at'],
            include: [
                {
                    model: db.SuggestionList,
                    as: 'suggestion_list',
                    attributes:['product_id'],
                    include: [
                        {
                            model: db.Product,
                            as:'product',
                            attributes:['id','name','price','price_with_off','slug'],
                            include:[
                                {
                                    model: db.ProductImage,
                                    as: 'images',
                                    attributes:['id','image_url'],
                                }

                            ]
                        },
                    ]
                }
            ]
        })


            return res.status(200).json(offers);

    }catch (e) {
        console.log(e)
        return res.status(500).json({error:e})
    }
}

//! create offers
const createOffer = async(req,res)=>{
    try {
        const {products,expired_at}= req.body;
        const now = new Date();
        const isExists = await db.Suggestion.findOne({
            where: {expired_at : {[Op.lt]: moment(now).format('YYYY-MM-DD HH:mm:ss')} }
        })
        if (isExists){
            return res.status(400).json({msg: "شما از قبل یک پیشنهاد دارید"})
        }
        const suggestion = await db.Suggestion.create({expired_at})
        for (const product of products) {
            await db.SuggestionList.create({
                product_id: product,
                suggestion_id: suggestion?.id,
            })
        }
        return res.status(200).json({msg:'آفر با موفقیت ایجاد شد'})
    }catch (e) {
        console.log(e)
        return res.status(500).json({error:e})
    }

}

//! delete offers
const destroyOffer = async(req,res)=>{
    try {
        const {id}= req.params;
         await db.SuggestionList.destroy({where:{suggestion_id:id}})

         await db.Suggestion.destroy({
            where: {id }
        })

        return res.status(200).json({msg:'آفر با موفقیت حذف شد'})
    }catch (e) {
        console.log(e)
        return res.status(500).json({error:e})
    }

}

//! update product fields inline (price / amount / call_for_price)
const updatePrice = async (req, res) => {
    try {
        const { id } = req.params;
        const { price, price_with_off, amount, call_for_price, cooperation_price } = req.body;

        const product = await db.Product.findByPk(id);
        if (!product) {
            return res.status(404).json({ message: 'محصولی یافت نشد' });
        }

        const updates = {};

        if (amount !== undefined) {
            const numericAmount = Number(amount);
            if (Number.isNaN(numericAmount) || numericAmount < 0) {
                return res.status(400).json({ message: 'موجودی نامعتبر است' });
            }
            updates.amount = String(Math.round(numericAmount));
        }

        if (call_for_price !== undefined) {
            if (!['active', 'inactive'].includes(call_for_price)) {
                return res.status(400).json({ message: 'مقدار تماس برای قیمت نامعتبر است' });
            }
            updates.call_for_price = call_for_price;
            if (call_for_price === 'active') {
                updates.price_with_off = null;
                if (!product.price) updates.price = '0';
            }
            if (call_for_price === 'inactive') {
                const nextPrice = price !== undefined && price !== null && price !== ''
                    ? Number(price)
                    : Number(product.price);
                if (!nextPrice || nextPrice <= 0) {
                    return res.status(400).json({
                        message: 'برای غیرفعال کردن تماس برای قیمت، قیمت اصلی الزامی است',
                    });
                }
                updates.price = String(Math.round(nextPrice));
            }
        }

        if (price !== undefined && price !== null && price !== '') {
            const numericPrice = Number(price);
            if (Number.isNaN(numericPrice) || numericPrice < 0) {
                return res.status(400).json({ message: 'قیمت نامعتبر است' });
            }
            updates.price = String(Math.round(numericPrice));
        }

        if (price_with_off !== undefined) {
            if (price_with_off === null || price_with_off === '') {
                updates.price_with_off = null;
            } else {
                const numericOff = Number(price_with_off);
                if (Number.isNaN(numericOff) || numericOff < 0) {
                    return res.status(400).json({ message: 'قیمت تخفیف‌دار نامعتبر است' });
                }
                updates.price_with_off = String(Math.round(numericOff));
            }
        }

        if (cooperation_price !== undefined) {
            if (cooperation_price === null || cooperation_price === '') {
                updates.cooperation_price = null;
            } else {
                const numericCoop = Number(cooperation_price);
                if (Number.isNaN(numericCoop) || numericCoop < 0) {
                    return res.status(400).json({ message: 'قیمت همکاری نامعتبر است' });
                }
                updates.cooperation_price = String(Math.round(numericCoop));
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ message: 'مقداری برای به‌روزرسانی ارسال نشده است' });
        }

        await product.update(updates);

        return res.status(200).json({
            message: 'محصول با موفقیت به‌روزرسانی شد',
            product: {
                id: product.id,
                price: updates.price ?? product.price,
                price_with_off: updates.price_with_off !== undefined
                    ? updates.price_with_off
                    : product.price_with_off,
                cooperation_price: updates.cooperation_price !== undefined
                    ? updates.cooperation_price
                    : product.cooperation_price,
                amount: updates.amount ?? product.amount,
                call_for_price: updates.call_for_price ?? product.call_for_price,
            },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'خطا در به‌روزرسانی محصول',
            error: error.message,
        });
    }
};

//! bulk update product prices
const bulkUpdatePrice = async (req, res) => {
    try {
        const { ids, mode, value, updateDiscount = true } = req.body;

        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ message: 'حداقل یک محصول را انتخاب کنید' });
        }

        if (!['set', 'percent', 'amount'].includes(mode)) {
            return res.status(400).json({ message: 'نوع تغییر قیمت نامعتبر است' });
        }

        const numericValue = Number(value);
        if (Number.isNaN(numericValue)) {
            return res.status(400).json({ message: 'مقدار قیمت نامعتبر است' });
        }

        if (mode === 'set' && numericValue < 0) {
            return res.status(400).json({ message: 'قیمت نمی‌تواند منفی باشد' });
        }

        const products = await db.Product.findAll({
            where: { id: { [Op.in]: ids } },
        });

        if (!products.length) {
            return res.status(404).json({ message: 'محصولی یافت نشد' });
        }

        for (const product of products) {
            const currentPrice = Number(product.price) || 0;
            let newPrice;

            if (mode === 'set') {
                newPrice = numericValue;
            } else if (mode === 'percent') {
                newPrice = Math.round(currentPrice * (1 + numericValue / 100));
            } else {
                newPrice = Math.round(currentPrice + numericValue);
            }

            newPrice = Math.max(0, newPrice);
            const updates = { price: String(newPrice) };

            if (updateDiscount && product.price_with_off) {
                const currentOff = Number(product.price_with_off);
                if (currentOff > 0 && currentPrice > 0) {
                    let newOff;
                    if (mode === 'set') {
                        const ratio = currentOff / currentPrice;
                        newOff = Math.round(newPrice * ratio);
                    } else if (mode === 'percent') {
                        newOff = Math.round(currentOff * (1 + numericValue / 100));
                    } else {
                        newOff = Math.round(currentOff + numericValue);
                    }
                    updates.price_with_off = String(Math.max(0, newOff));
                }
            }

            await product.update(updates);
        }

        return res.status(200).json({
            message: `قیمت ${products.length} محصول با موفقیت به‌روزرسانی شد`,
            updatedCount: products.length,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'خطا در به‌روزرسانی دسته‌ای قیمت‌ها',
            error: error.message,
        });
    }
};

module.exports = { index, create, show, destroy, update, destroyImage, getOffers, createOffer, destroyOffer, bulkUpdatePrice, updatePrice };
