const db = require('../models/index');
const { generateSlug } = require('../libs/slug');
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
            order: [['createdAt', 'DESC']],
            include: [
                {
                    model: db.Category,
                    as: 'categories',
                    attributes: ['id', 'name'],
                    where: categoryId !=='0' && categoryId ? { id: categoryId } : undefined, // Filter by category if provided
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
                where: {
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
        
        let slug = await generateSlug(req.body.name);
        const payload = {
            ...req.body,
            slug,
            call_for_price: req.body.call_for_price === 'active' ? 'active' : 'inactive',
            product_type: req.body.product_type === 'group' ? 'group' : 'single',
        };

        if (payload.call_for_price === 'active') {
            payload.price = payload.price || '0';
            payload.price_with_off = null;
        }

        const products = await db.Product.create(payload);

        await new Promise(resolve => setTimeout(resolve, 2000));
        const images = await saveImages(req.body.images, ' products');
        

        for (const image of images) {
            await db.ProductImage.create({
            product_id: products?.id,
            image_url: image,
        });
        }

        res.status(201).json({ message: "محصول با موفقیت ایجاد شد",products })
    } catch (error) {
        console.log(error)
        res.status(400).json(error)
    }
}

// ! show product by slug
const show = async (req, res) => {
    try {
        const product = await db.Product.findOne({
            where: { slug: req.params.slug }, 
            include: [
                {
                  model: db.Category,
                  as: 'categories', 
                  attributes: ['id', 'name']
                },
                {
                  model: db.ProductImage,
                  as: 'images', 
                  attributes: ['id', 'image_url'], 
                },
                {
                    model: db.ProductComment,
                    as: 'comments',
                    attributes: ['body','rate','status','createdAt'],
                    include:[{
                        model:db.User,
                        as:'user',
                        attributes: ['first_name','last_name']
                    }]
                },
              ],
        });

        const data = await db.ProductComment.findAll({
            where: { product_id:product.id }, // Filter by product_id
            attributes: [
                [Sequelize.fn("AVG", Sequelize.col("rate")), "average"], // Calculate average rating
                [Sequelize.fn("COUNT", Sequelize.col("id")), "totalCount"], // Total count of reviews
                [Sequelize.col("rate"), "rating"], // Group by rate
                [Sequelize.fn("COUNT", Sequelize.col("rate")), "count"], // Count for each rating
            ],
            group: ["rate"], // Group results by `rate`
            raw: true, // Return raw data
        });

        // Prepare response
        const totalCount = data.reduce((acc, cur) => acc + Number(cur.count), 0);

        // Calculate average
        const average = data.reduce(
            (acc, cur) => acc + Number(cur.rating) * Number(cur.count),
            0
        ) / totalCount;

        // Initialize counts for all ratings (1 to 5)
        const counts = [1, 2, 3, 4, 5].map((rating) => ({
            rating,
            count: data.find((d) => Number(d.rating) === rating)?.count || 0,
        }));

        // Prepare final review object
        const reviews = {
            average: parseFloat(average.toFixed(1)), // Rounded average rating to 1 decimal
            totalCount: parseInt(totalCount), // Total count of reviews
            counts,
        };

        
        return res.status(200).json({reviews,product});
    } catch (error) {
        console.log(error)
        res.status(400).json(error)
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
const update = async(req,res)=>{
    const {slug} = req.params
    const product = await db.Product.findOne({
        where: {slug},
    })

    if (!product){
        return res.status(404).json({message: 'محصولی یافت نشد'});
    }

    if (req.body.images?.length > 0) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        const images = await saveImages(req.body.images, ' products');


        for (const image of images) {
            await db.ProductImage.create({
                product_id: product?.id,
                image_url: image,
            });
        }
    }

    const payload = {
        ...req.body,
        call_for_price: req.body.call_for_price === 'active' ? 'active' : 'inactive',
        product_type: req.body.product_type === 'group' ? 'group' : 'single',
    };

    if (payload.call_for_price === 'active') {
        payload.price = payload.price || '0';
        payload.price_with_off = null;
    } else {
        const nextPrice = Number(payload.price);
        if (!nextPrice || nextPrice <= 0) {
            return res.status(400).json({
                message: 'برای غیرفعال بودن تماس برای قیمت، قیمت اصلی الزامی است',
            });
        }
    }

    await product.update(payload)

    return res.status(200).json({message: 'محصول با موفقیت ویرایش  شد'})

}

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
