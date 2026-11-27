module.exports = (sequelize, DataTypes) => sequelize.define('ProductSlug', {
    slug: { type: DataTypes.STRING, primaryKey: true },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
}, { tableName: 'product_slugs', timestamps: false });
