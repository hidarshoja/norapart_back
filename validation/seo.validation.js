const { body } = require('express-validator');
const { publicUrl, cleanText } = require('../services/product-seo');
const fields = { metaTitle: 120, metaDescription: 320, focusKeyword: 120, ogTitle: 120, ogDescription: 320, canonicalUrl: 2048, ogImage: 2048 };

module.exports = () => [
    body('seo').optional({ nullable: true }).isObject({ strict: true }),
    ...Object.entries(fields).map(([name, max]) => body(`seo.${name}`).optional().isString().bail().trim().isLength({ max }).bail()
        .custom(value => !['canonicalUrl', 'ogImage'].includes(name) || value === '' || Boolean(publicUrl(value)))
        .withMessage('نشانی باید یک آدرس عمومی HTTPS معتبر باشد')
        .customSanitizer(value => ['canonicalUrl', 'ogImage'].includes(name) ? value : cleanText(value))),
    ...['index', 'follow'].map(name => body(`seo.${name}`).optional().custom(value => typeof value === 'boolean').withMessage('مقدار باید درست یا نادرست باشد')),
    body('seo.secondaryKeywords').optional().isArray({ max: 20 }),
    body('seo.secondaryKeywords.*').isString().bail().trim().isLength({ min: 1, max: 120 }).customSanitizer(cleanText),
    body('slug').optional().isString().bail().trim().isLength({ max: 255 }).bail()
        .custom(value => value === '' || /^[\p{L}\p{N}]+(?:[-\u200c][\p{L}\p{N}]+)*$/u.test(value)).withMessage('نامک باید از حروف، اعداد و خط تیره تشکیل شود'),
    body('image_alts').optional().isArray({ max: 5 }),
    body('image_alts.*').isString().bail().isLength({ max: 500 }).customSanitizer(cleanText),
    body('existing_image_alts').optional().isArray({ max: 100 }),
    body('existing_image_alts.*.id').isInt({ min: 1 }),
    body('existing_image_alts.*.alt_text').isString().bail().isLength({ max: 500 }).customSanitizer(cleanText),
];
