const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { Op } = require('sequelize');
const { parsePagination, mapProduct, getProducts } = require('../services/emalls.service');
const { createIndex } = require('../controllers/emalls.controller');

const env = { FRONTEND_URL: 'https://shop.example.com', BACKEND_URL: 'https://media.example.com' };
const product = {
    id: '585441', name: 'قطعه خودرو', slug: 'قطعه-خودرو', price: '500000',
    price_with_off: '450000', amount: '3', categories: { name: 'لوازم یدکی' },
    images: [{ image_url: '/products/part.png' }],
};

test('pagination defaults and custom values', () => {
    assert.deepEqual(parsePagination({}), { page: 1, limit: 50, offset: 0 });
    assert.deepEqual(parsePagination({ page: '3', item_per_page: '10' }), { page: 3, limit: 10, offset: 20 });
});

test('invalid pagination is rejected', () => {
    for (const value of ['0', '-1', '1.5', 'abc', '', '1e2', ' 2', ['2'], {}, '9007199254740992']) {
        assert.throws(() => parsePagination({ page: value }), RangeError);
        assert.throws(() => parsePagination({ item_per_page: value }), RangeError);
    }
    assert.throws(() => parsePagination({ item_per_page: '501' }), RangeError);
    assert.throws(() => parsePagination({ page: '9007199254740991' }), RangeError);
});

test('mapping preserves Persian, Toman prices, correct fields and absolute URLs', () => {
    assert.deepEqual(mapProduct(product, env.FRONTEND_URL, env.BACKEND_URL), {
        title: product.name, id: '585441', price: 450000, old_price: 500000,
        category: 'لوازم یدکی', image: 'https://media.example.com/products/part.png',
        is_available: true, url: `https://shop.example.com/shop/${encodeURIComponent(product.slug)}/`,
    });
});

test('non-discounted and out-of-stock products are retained', () => {
    for (const offer of [null, undefined, '']) {
        const mapped = mapProduct({ ...product, price_with_off: offer, amount: '0' }, env.FRONTEND_URL, env.BACKEND_URL);
        assert.equal(mapped.price, 500000);
        assert.equal(mapped.old_price, null);
        assert.equal(mapped.is_available, false);
    }
});

test('supports absolute CDN URLs and rejects missing or invalid required data', () => {
    const mapped = mapProduct({ ...product, images: [{ image_url: 'https://cdn.example.com/a.png' }] }, env.FRONTEND_URL, env.BACKEND_URL);
    assert.equal(mapped.image, 'https://cdn.example.com/a.png');
    for (const change of [{ images: [] }, { categories: null }, { price: 'bad' }, { price: '' }, { name: '' }, { amount: 'bad' }]) {
        assert.throws(() => mapProduct({ ...product, ...change }, env.FRONTEND_URL, env.BACKEND_URL));
    }
    for (const image_url of ['http://cdn.example.com/a.png', 'https://localhost/a', 'https://127.0.0.1/a', 'https://cdn.example.com/a?signature=secret']) {
        assert.throws(() => mapProduct({ ...product, images: [{ image_url }] }, env.FRONTEND_URL, env.BACKEND_URL));
    }
});

function fakeDb(rows = [product], count = rows.length) {
    return {
        Category: {},
        Product: { async findAndCountAll(options) {
            assert.deepEqual(options.where, { statuse: 'active', call_for_price: 'inactive' });
            assert.deepEqual(options.include[0].where, { statuse: 'active' });
            assert.equal(options.include[0].required, true);
            assert.deepEqual(options.order, [['id', 'ASC']]);
            assert.equal(typeof options.limit, 'number');
            assert.equal(typeof options.offset, 'number');
            assert.ok(!options.attributes.includes('cooperation_price'));
            return { count, rows: rows.map(row => ({ ...row, get: () => row })) };
        } },
        ProductImage: { async findAll(options) {
            assert.deepEqual(options.where.product_id[Op.in], rows.map(row => row.id));
            assert.equal(options.where.statuse, 'active');
            return rows.flatMap(row => row.images.map(image => ({ ...image, product_id: row.id })));
        } },
    };
}

test('feed counts and batched images; empty and out-of-range pages', async () => {
    const feed = await getProducts(fakeDb([product], 101), parsePagination({}), env);
    assert.equal(feed.total_items, 101);
    assert.equal(feed.pages_count, 3);
    assert.equal(feed.products.length, 1);
    for (const count of [0, 101]) {
        const empty = await getProducts(fakeDb([], count), parsePagination({ page: '99' }), env);
        assert.deepEqual(empty.products, []);
        assert.equal(empty.pages_count, Math.ceil(count / 50));
        assert.equal(empty.page_num, 99);
    }
});

test('HTTP endpoint returns UTF-8 JSON, validates input, and hides internal errors', async t => {
    const app = express();
    app.get('/api/emalls/products', createIndex(fakeDb(), env));
    app.get('/failure', createIndex({ Product: { findAndCountAll() { throw new Error('database secret'); } } }, env, { error() {} }));
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    const base = `http://127.0.0.1:${server.address().port}`;
    const response = await fetch(`${base}/api/emalls/products`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/json; charset=utf-8/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ['success', 'products', 'total_items', 'pages_count', 'item_per_page', 'page_num']);
    assert.equal(body.products[0].title, product.name);
    for (const query of ['page=0', 'page=1&page=2', 'item_per_page=501', 'page[x]=1']) {
        assert.equal((await fetch(`${base}/api/emalls/products?${query}`)).status, 400);
    }
    const failure = await fetch(`${base}/failure`);
    assert.equal(failure.status, 500);
    assert.deepEqual(await failure.json(), { success: false, message: 'Unable to fetch product feed.' });
});
