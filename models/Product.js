

const Product = (sequelize, DataTypes) => {
    const Product = sequelize.define("Product", {
        id: {
            type: DataTypes.BIGINT.UNSIGNED,
            autoIncrement: true,
            primaryKey: true,
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        slug: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: 'products_slug_unique',
        },
        seo: { type: DataTypes.JSON, allowNull: true },
        seo_title: {
            type: DataTypes.STRING(120),
            allowNull: true,
        },
        seo_description: {
            type: DataTypes.STRING(320),
            allowNull: true,
        },
        price: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        description: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        price_with_off: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        cooperation_price: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        call_for_price: {
            type: DataTypes.ENUM("active", "inactive"),
            allowNull: false,
            defaultValue: "inactive",
        },
        product_type: {
            type: DataTypes.ENUM("single", "group"),
            allowNull: false,
            defaultValue: "single",
        },
        category_id: {
            type: DataTypes.BIGINT.UNSIGNED,
            allowNull: false,
            references: {
                model: 'categories', // Name of the table for Documents
                key: 'id', // Field in Documents to reference
            },
        },
        machine: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        brand: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        material: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        buy_count: {
            type: DataTypes.STRING,
            allowNull: false,
            defaultValue: 0,
        },
        suggestion: {
            type: DataTypes.ENUM("active", "inactive"),
            allowNull: false,
            defaultValue: "inactive",
        },
        is_best: {
            type: DataTypes.ENUM("active", "inactive"),
            allowNull: false,
            defaultValue: "inactive",
        },
        amount:{
            type: DataTypes.STRING,
            allowNull: false,
            defaultValue: 0,
        },
        statuse: {
            type: DataTypes.ENUM("active", "inactive"),
            allowNull: false,
            defaultValue: "active",
        }

    },{ tableName: "products",});

    return Product;
}

module.exports = Product
