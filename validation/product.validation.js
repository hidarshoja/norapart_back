const { body, query } = require('express-validator');
const seoValidation = () => [
  ...[['seo_title', 120], ['seo_description', 320]].map(([field, max]) =>
    body(field).optional({ nullable: true }).isString()
      .withMessage('اطلاعات سئو باید متن باشد').bail().trim()
      .isLength({ max }).withMessage(`حداکثر ${max} کاراکتر مجاز است`)
  ),
];
const createProductValidation = [
  ...require('./seo.validation')(),
  ...seoValidation(),
  body("name")
    .trim()
    .notEmpty()
    .withMessage("نام محصول را وارد کنید")
    .isString()
    .withMessage("نام محصول را به عدد وارد کنید"),
    
  body("call_for_price")
    .optional()
    .isIn(["active", "inactive"])
    .withMessage("مقدار تماس برای قیمت نامعتبر است"),

  body("product_type")
    .optional()
    .isIn(["single", "group"])
    .withMessage("نوع محصول باید تکی یا گروهی باشد"),

  body("price")
    .custom((value, { req }) => {
      if (req.body.call_for_price === "active") return true;
      if (value === undefined || value === null || String(value).trim() === "") {
        throw new Error("قیمت محصول را وارد کنید.");
      }
      if (Number.isNaN(Number(value))) {
        throw new Error("قیمت محصول به صورت عدد است");
      }
      return true;
    }),

  body("description")
      .trim()
      .notEmpty()
      .withMessage("توضیحات محصول را وارد کنید.")
      .isString()
      .withMessage("توضیحات محصول به صورت فارسی است"),

  body("amount")
      .trim()
      .notEmpty()
      .withMessage("موجودی محصول را وارد کنید.")
      .isNumeric()
      .withMessage("موجودی محصول به صورت عدد است"),


  body("category_id")
    .notEmpty()
    .withMessage("دسته بندی محصول را انتخاب کنید")
    .isNumeric()
    .withMessage("دسته بندی محصول به صورت عدد است."),

  body("machine")
    .trim()
    .notEmpty()
    .withMessage("نوع خودرو را وارد کنید")
    .isString()
    .withMessage("نوع خودرو بایستی حروف باشد"),

    body("category_id")
    .trim()
    .notEmpty()
    .withMessage("نوع خودرو را وارد کنید")
    .isString()
    .withMessage("نوع خودرو بایستی حروف باشد"),

  body("brand")
    .trim()
    .notEmpty()
    .withMessage("برند محصول را وارد کنید")
    .isString()
    .withMessage("برند محصول از نوع عددی نیست"),

  body("material")
    .trim()
    .notEmpty()
    .withMessage("جنس محصول را وارد کنید")
    .isString()
    .withMessage("جنس محصول از نوع عددی نیست."),

  body("images")
    .isArray()
    .withMessage("عکس محصول از جنس آرایه است")
    .isLength({ min: 1 })
    .withMessage("حداقل یک عکس را وارد کنید"),

  query('page').optional().isInt({ min: 1 }).withMessage('صفحات عددی مثبت است'),
  query('limit').optional().isInt({ min: 1 }).withMessage('تعداد صفحات عددی مثبت است'),
];

const updateProductValidation = [
  ...require('./seo.validation')(),
  ...seoValidation(),
  body("name")
      .trim()
      .notEmpty()
      .withMessage("نام محصول را وارد کنید")
      .isString()
      .withMessage("نام محصول را به عدد وارد کنید"),

  body("call_for_price")
      .optional()
      .isIn(["active", "inactive"])
      .withMessage("مقدار تماس برای قیمت نامعتبر است"),

  body("product_type")
      .optional()
      .isIn(["single", "group"])
      .withMessage("نوع محصول باید تکی یا گروهی باشد"),

  body("price")
      .custom((value, { req }) => {
        if (req.body.call_for_price === "active") return true;
        if (value === undefined || value === null || String(value).trim() === "") {
          throw new Error("قیمت محصول را وارد کنید.");
        }
        if (Number.isNaN(Number(value))) {
          throw new Error("قیمت محصول به صورت عدد است");
        }
        return true;
      }),
    
  body("description")
      .trim()
      .notEmpty()
      .withMessage("توضیحات محصول را وارد کنید.")
      .isString()
      .withMessage("توضیحات محصول به صورت فارسی است"),

  body("amount")
      .trim()
      .notEmpty()
      .withMessage("موجودی محصول را وارد کنید.")
      .isNumeric()
      .withMessage("موجودی محصول به صورت عدد است"),

  body("category_id")
      .notEmpty()
      .withMessage("دسته بندی محصول را انتخاب کنید")
      .isNumeric()
      .withMessage("دسته بندی محصول به صورت عدد است."),

  body("machine")
      .trim()
      .notEmpty()
      .withMessage("نوع خودرو را وارد کنید")
      .isString()
      .withMessage("نوع خودرو بایستی حروف باشد"),

  body("category_id")
      .trim()
      .notEmpty()
      .withMessage("نوع خودرو را وارد کنید")
      .isString()
      .withMessage("نوع خودرو بایستی حروف باشد"),

  body("brand")
      .trim()
      .notEmpty()
      .withMessage("برند محصول را وارد کنید")
      .isString()
      .withMessage("برند محصول از نوع عددی نیست"),

  body("material")
      .trim()
      .notEmpty()
      .withMessage("جنس محصول را وارد کنید")
      .isString()
      .withMessage("جنس محصول از نوع عددی نیست."),
];


const offerValidation = [
    body('products')
        .isArray()
        .withMessage('محصولات باید به صورت آرایه باشد')
        .isLength({ min: 1 })
        .withMessage('محصولات نباید خالی باشد')
]

const bulkPriceValidation = [
  body('ids')
    .isArray({ min: 1 })
    .withMessage('حداقل یک محصول را انتخاب کنید'),
  body('ids.*')
    .isNumeric()
    .withMessage('شناسه محصول نامعتبر است'),
  body('mode')
    .isIn(['set', 'percent', 'amount'])
    .withMessage('نوع تغییر قیمت نامعتبر است'),
  body('value')
    .notEmpty()
    .withMessage('مقدار قیمت را وارد کنید')
    .isNumeric()
    .withMessage('مقدار قیمت باید عدد باشد'),
  body('updateDiscount')
    .optional()
    .isBoolean()
    .withMessage('مقدار به‌روزرسانی تخفیف نامعتبر است'),
];

module.exports = { createProductValidation, updateProductValidation, offerValidation, bulkPriceValidation };
