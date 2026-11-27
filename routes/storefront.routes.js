const express = require('express');
const path = require('node:path');
const fs = require('node:fs/promises');
const { buildSeo, renderHead, renderProduct, escapeHtml, siteOrigin, publicUrl } = require('../services/product-seo');

const PAGE_SIZE = 1000;

const STATIC_PAGES = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/shop', changefreq: 'daily', priority: '0.9' },
    { path: '/blog', changefreq: 'daily', priority: '0.8' },
    { path: '/about', changefreq: 'monthly', priority: '0.6' },
    { path: '/contact', changefreq: 'monthly', priority: '0.6' },
    { path: '/question', changefreq: 'monthly', priority: '0.5' },
];

function sitemapEligible(product, origin) {
    const self = `${origin}/shop/${encodeURIComponent(product.slug)}/`;
    return product.statuse === 'active' && product.seo?.index !== false &&
        (!product.seo?.canonicalUrl || publicUrl(product.seo.canonicalUrl) === self);
}

function injectHtml(template, product, seo) {
    // Remove only head metadata owned by this product renderer, preserving scripts/styles.
    return template.replace(/<head>([\s\S]*?)<\/head>/i, (_, head) => '<head>' + head
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
        .replace(/<meta\b[^>]*(?:name|property)=["'](?:description|robots|og:[^"']*|twitter:[^"']*)["'][^>]*>/gi, '')
        .replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi, '')
        .replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '') + renderHead(seo) + '</head>')
        .replace(/<div\s+id=["']root["']\s*>\s*<\/div>/i, `<div id="root">${renderProduct(product, seo)}</div>`)
        .replace(/<html\b[^>]*>/i, '<html lang="fa" dir="rtl">');
}

function urlEntry(loc, lastmod, changefreq, priority) {
    const date = lastmod ? new Date(lastmod) : null;
    const lastmodTag = date && !Number.isNaN(date.getTime())
        ? `<lastmod>${date.toISOString()}</lastmod>`
        : '';
    const changefreqTag = changefreq ? `<changefreq>${changefreq}</changefreq>` : '';
    const priorityTag = priority ? `<priority>${priority}</priority>` : '';
    return `<url><loc>${escapeHtml(loc)}</loc>${lastmodTag}${changefreqTag}${priorityTag}</url>`;
}

function createStorefrontRouter(db, env = process.env, options = {}) {
    const router = express.Router();
    const dist = path.resolve(env.STOREFRONT_DIST || path.join(__dirname, '../../nora/dist'));
    const readTemplate = options.readTemplate || (() => fs.readFile(path.join(dist, 'index.html'), 'utf8'));
    const handler = fn => async (req, res) => {
        try { res.set('Cache-Control', 'no-store'); await fn(req, res); }
        catch (error) { console.error('Storefront SEO error:', error.message); res.status(503).type('text').send('Storefront temporarily unavailable.'); }
    };
    const category = () => ({ model: db.Category, as: 'categories', attributes: ['id', 'name'], where: { statuse: 'active' }, required: true });

    router.get('/shop/:slug', handler(async (req, res) => {
        const productQuery = (includeAltText) => db.Product.findOne({
            where: { slug: req.params.slug, statuse: 'active' },
            attributes: ['id', 'name', 'slug', 'description', 'price', 'price_with_off', 'amount', 'call_for_price', 'machine', 'brand', 'material', 'statuse', 'seo', 'seo_title', 'seo_description'],
            include: [
                category(),
                {
                    model: db.ProductImage,
                    as: 'images',
                    attributes: includeAltText ? ['image_url', 'alt_text'] : ['image_url'],
                    where: { statuse: 'active' },
                    separate: true,
                    order: [['id', 'ASC']],
                },
                {
                    model: db.ProductComment,
                    as: 'comments',
                    attributes: ['body', 'rate', 'status'],
                    where: { status: 'published' },
                    separate: true,
                    include: [{ model: db.User, as: 'user', attributes: ['first_name', 'last_name'] }],
                },
            ],
        });

        let product;
        try {
            product = await productQuery(true);
        } catch (error) {
            if (!/Unknown column ['`]?alt_text['`]?/i.test(String(error?.message || error?.original?.message || ''))) throw error;
            product = await productQuery(false);
        }
        if (!product) {
            try {
                const history = await db.ProductSlug.findByPk(req.params.slug);
                const current = history && await db.Product.findOne({ where: { id: history.product_id, statuse: 'active' }, attributes: ['slug'], include: [category()] });
                if (current && current.slug !== req.params.slug) return res.redirect(301, `${siteOrigin(env)}/shop/${encodeURIComponent(current.slug)}/`);
            } catch (error) {
                console.warn('product_slugs lookup skipped:', error.message);
            }
            return res.status(404).type('html').send('<!doctype html><html lang="fa" dir="rtl"><head><meta name="robots" content="noindex"><title>محصول یافت نشد</title></head><body><h1>محصول یافت نشد</h1><a href="/shop">فروشگاه</a></body></html>');
        }
        product = product.get({ plain: true });
        const selfPath = `/shop/${encodeURIComponent(product.slug)}/`;
        if (req.path !== selfPath) return res.redirect(301, `${siteOrigin(env)}${selfPath}`);
        const seo = buildSeo(product, env);
        res.set('X-Robots-Tag', seo.robots);
        return res.type('html').send(injectHtml(await readTemplate(), product, seo));
    }));

    router.get('/sitemap.xml', handler(async (req, res) => {
        const origin = siteOrigin(env);
        const count = await db.Product.count({ where: { statuse: 'active' }, include: [category()] });
        const pages = Math.ceil(count / PAGE_SIZE);
        if (pages > 50000) throw new Error('Catalog exceeds sitemap index capacity.');
        const children = [
            `<sitemap><loc>${escapeHtml(origin)}/sitemaps/pages.xml</loc></sitemap>`,
            ...Array.from({ length: pages }, (_, i) =>
                `<sitemap><loc>${escapeHtml(origin)}/sitemaps/products-${i + 1}.xml</loc></sitemap>`
            ),
        ];
        res.type('application/xml').send(
            '<?xml version="1.0" encoding="UTF-8"?>' +
            '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            children.join('') +
            '</sitemapindex>'
        );
    }));

    router.get('/sitemaps/pages.xml', handler(async (req, res) => {
        const origin = siteOrigin(env);
        const entries = STATIC_PAGES.map((page) =>
            urlEntry(`${origin}${page.path === '/' ? '/' : page.path}`, null, page.changefreq, page.priority)
        );

        if (db.Blog) {
            const blogs = await db.Blog.findAll({
                where: { status: 'published' },
                attributes: ['id', 'slug', 'updatedAt'],
                order: [['id', 'ASC']],
            });
            for (const blog of blogs) {
                entries.push(
                    urlEntry(
                        `${origin}/blog/${encodeURIComponent(blog.slug)}/${blog.id}`,
                        blog.updatedAt,
                        'weekly',
                        '0.7'
                    )
                );
            }
        }

        res.type('application/xml').send(
            '<?xml version="1.0" encoding="UTF-8"?>' +
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            entries.join('') +
            '</urlset>'
        );
    }));

    router.get('/sitemaps/products-:page.xml', handler(async (req, res) => {
        if (!/^[1-9]\d{0,4}$/.test(req.params.page) || Number(req.params.page) > 50000) return res.sendStatus(404);
        const origin = siteOrigin(env);
        const rows = await db.Product.findAll({ where: { statuse: 'active' }, attributes: ['slug', 'statuse', 'seo', 'updatedAt'],
            include: [category()], order: [['id', 'ASC']], limit: PAGE_SIZE, offset: (Number(req.params.page) - 1) * PAGE_SIZE });
        res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + rows.filter(product => sitemapEligible(product, origin)).map(product => {
            return urlEntry(`${origin}/shop/${encodeURIComponent(product.slug)}/`, product.updatedAt, 'weekly', '0.8');
        }).join('') + '</urlset>');
    }));

    router.get('/robots.txt', handler(async (req, res) => {
        let existing = '';
        try { existing = await fs.readFile(env.ROBOTS_BASE_FILE || path.join(dist, 'robots.txt'), 'utf8'); }
        catch (error) { if (error.code !== 'ENOENT') throw error; }
        const rules = existing.trim() || 'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /cart\nDisallow: /check-out\nDisallow: /user/\nDisallow: /auth/';
        const sitemap = `${siteOrigin(env)}/sitemap.xml`;
        res.type('text').send(`${rules}\n${rules.includes(sitemap) ? '' : `Sitemap: ${sitemap}\n`}`);
    }));

    // Optional single-service hosting; split hosting can proxy only the routes above.
    if (env.SERVE_STOREFRONT === 'true') {
        router.use(express.static(dist, { index: false }));
        router.get(/^(?!\/api(?:\/|$)).*/, handler(async (req, res) => res.type('html').send(await readTemplate())));
    }
    return router;
}

module.exports = { createStorefrontRouter, injectHtml, sitemapEligible, STATIC_PAGES };
