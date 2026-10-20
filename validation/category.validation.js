const { body, query } = require('express-validator');
const createCategoryValidation = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("نام دسته را وارد کنید")
    .isString()
    .withMessage("نام دسته را به حروف وارد کنید"),


  body("image_url")
    .notEmpty()
    .withMessage("عکس دسته بندی را وارد نمایید")
];

const updateCategoryValidation = [
  body("name")
      .trim()
      .notEmpty()
      .withMessage("نام دسته را وارد کنید")
      .isString()
      .withMessage("نام دسته را به حروف وارد کنید"),
];

module.exports = { createCategoryValidation, updateCategoryValidation };
