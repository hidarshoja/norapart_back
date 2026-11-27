/**
 * Additive Product SEO schema upgrade.
 * Safe to re-run. Does not delete catalog data.
 *
 * Usage: npm run migrate:product-seo
 */
require('dotenv').config();
const db = require('../models/index');

async function columnExists(table, column) {
    const [rows] = await db.sequelize.query(
        `SELECT 1 AS ok FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
        { replacements: [table, column] }
    );
    return rows.length > 0;
}

async function indexExists(table, indexName) {
    const [rows] = await db.sequelize.query(
        `SELECT 1 AS ok FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
        { replacements: [table, indexName] }
    );
    return rows.length > 0;
}

async function tableExists(table) {
    const [rows] = await db.sequelize.query(
        `SELECT 1 AS ok FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? LIMIT 1`,
        { replacements: [table] }
    );
    return rows.length > 0;
}

async function addColumn(table, column, ddl) {
    if (await columnExists(table, column)) {
        console.log(`skip column ${table}.${column}`);
        return;
    }
    await db.sequelize.query(`ALTER TABLE \`${table}\` ADD COLUMN ${ddl}`);
    console.log(`added column ${table}.${column}`);
}

async function main() {
    const [dupes] = await db.sequelize.query(
        `SELECT slug, COUNT(*) AS c FROM products GROUP BY slug HAVING c > 1 LIMIT 20`
    );
    if (dupes.length) {
        console.error('Duplicate product slugs must be resolved before migration:');
        console.error(dupes);
        process.exit(1);
    }

    await addColumn('products', 'seo', '`seo` JSON NULL');
    await addColumn('products', 'seo_title', '`seo_title` VARCHAR(120) NULL');
    await addColumn('products', 'seo_description', '`seo_description` VARCHAR(320) NULL');
    await addColumn('product_images', 'alt_text', '`alt_text` VARCHAR(500) NULL');

    if (!(await indexExists('products', 'products_slug_unique'))) {
        await db.sequelize.query(
            'ALTER TABLE `products` ADD UNIQUE INDEX `products_slug_unique` (`slug`)'
        );
        console.log('added unique index products_slug_unique');
    } else {
        console.log('skip index products_slug_unique');
    }

    if (!(await tableExists('product_slugs'))) {
        await db.sequelize.query(`
            CREATE TABLE \`product_slugs\` (
                \`slug\` VARCHAR(255) NOT NULL,
                \`product_id\` BIGINT UNSIGNED NOT NULL,
                PRIMARY KEY (\`slug\`),
                KEY \`product_slugs_product_id\` (\`product_id\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);
        console.log('created table product_slugs');
    } else {
        console.log('skip table product_slugs');
    }

    const [result] = await db.sequelize.query(`
        INSERT IGNORE INTO product_slugs (slug, product_id)
        SELECT slug, id FROM products WHERE slug IS NOT NULL AND slug <> ''
    `);
    console.log(`backfilled product_slugs (affected: ${result?.affectedRows ?? 'n/a'})`);
    console.log('Product SEO migration complete.');
}

main()
    .catch((error) => {
        console.error('Migration failed:', error.message);
        process.exit(1);
    })
    .finally(async () => {
        await db.sequelize.close();
    });
