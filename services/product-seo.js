const { isIP } = require('node:net');
const cleanText = value => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const safeJson = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

function publicUrl(value, base) {
    try {
        const url = new URL(value, base);
        if (url.protocol !== 'https:' || url.username || url.password || url.hash ||
            !url.hostname.includes('.') || isIP(url.hostname) || url.hostname.startsWith('[') ||
            /\.(localhost|local|internal)$/.test(url.hostname)) return null;
        return url.href;
    } catch { return null; }
}

function siteOrigin(env = process.env) {
    const url = publicUrl(env.PUBLIC_SITE_URL || env.FRONTEND_URL);
    if (!url) throw new Error('PUBLIC_SITE_URL or FRONTEND_URL must be a public HTTPS URL.');
    return new URL(url).origin;
}

function buildSeo(product, env = process.env) {
    const origin = siteOrigin(env);
    const custom = product.seo || {};
    const url = `${origin}/shop/${encodeURIComponent(product.slug)}/`;
    const canonical = publicUrl(custom.canonicalUrl) || url;
    const title = cleanText(custom.metaTitle || product.seo_title) || `${cleanText(product.name)} | نوراپارت`;
    const description = cleanText(custom.metaDescription || product.seo_description) || cleanText(product.description || product.name).slice(0, 160);
    const images = (product.images || []).map((image, index) => ({
        url: publicUrl(image.image_url, env.BACKEND_URL || origin),
        alt: cleanText(image.alt_text) || `${cleanText(product.name)} - تصویر ${index + 1}`,
    })).filter(image => image.url);
    const image = publicUrl(custom.ogImage) || images[0]?.url;
    const imageAlt = images.find(item => item.url === image)?.alt || cleanText(product.name);
    const index = product.statuse === 'active' && custom.index !== false;
    const follow = custom.follow !== false;
    const breadcrumbs = [{ name: 'خانه', url: `${origin}/` }];
    if (product.categories?.name) breadcrumbs.push({ name: product.categories.name, url: `${origin}/shop?category=${product.categories.id}` });
    breadcrumbs.push({ name: product.name, url });
    const schema = {
        '@context': 'https://schema.org', '@type': 'Product', '@id': `${url}#product`,
        name: product.name, description: cleanText(product.description), url, sku: String(product.id),
        ...(images.length ? { image: images.map(item => item.url) } : {}),
        ...(product.material ? { brand: { '@type': 'Brand', name: product.material } } : {}),
        ...(product.categories?.name ? { category: product.categories.name } : {}),
    };
    const rawPrice = product.price_with_off !== null && product.price_with_off !== undefined && product.price_with_off !== '' ? product.price_with_off : product.price;
    const price = Number(rawPrice) * 10;
    if (product.call_for_price !== 'active' && String(rawPrice).trim() !== '' && Number.isFinite(price) && price > 0 && price <= Number.MAX_SAFE_INTEGER) {
        schema.offers = { '@type': 'Offer', url, price: Math.round(price), priceCurrency: 'IRR',
            availability: `https://schema.org/${Number(product.amount) > 0 ? 'InStock' : 'OutOfStock'}`,
            seller: { '@type': 'Organization', name: 'نوراپارت' } };
    }
    const reviews = (product.comments || []).filter(review => review.status === 'published' && Number(review.rate) >= 1 && Number(review.rate) <= 5);
    if (reviews.length) schema.aggregateRating = { '@type': 'AggregateRating', ratingValue: Number((reviews.reduce((sum, item) => sum + Number(item.rate), 0) / reviews.length).toFixed(2)), ratingCount: reviews.length, bestRating: 5, worstRating: 1 };
    const eligibleReviews = reviews.filter(review => cleanText(review.body) && cleanText(review.user?.first_name));
    if (eligibleReviews.length) schema.review = eligibleReviews.slice(0, 10).map(review => ({ '@type': 'Review', reviewBody: cleanText(review.body), author: { '@type': 'Person', name: cleanText(`${review.user.first_name} ${review.user.last_name || ''}`) }, reviewRating: { '@type': 'Rating', ratingValue: Number(review.rate), bestRating: 5, worstRating: 1 } }));
    return { title, description, url, canonical, image, imageAlt, images,
        ogTitle: cleanText(custom.ogTitle) || title, ogDescription: cleanText(custom.ogDescription) || description,
        robots: `${index ? 'index' : 'noindex'}, ${follow ? 'follow' : 'nofollow'}`, index, breadcrumbs,
        structuredData: [schema, { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: breadcrumbs.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url })) }],
    };
}

function renderHead(seo) {
    const meta = (key, value, property = false) => `<meta data-rh="true" ${property ? 'property' : 'name'}="${key}" content="${escapeHtml(value)}">`;
    return `<title>${escapeHtml(seo.title)}</title>\n` +
        meta('description', seo.description) + meta('robots', seo.robots) +
        `<link data-rh="true" rel="canonical" href="${escapeHtml(seo.canonical)}">` +
        [['og:type', 'product'], ['og:site_name', 'نوراپارت'], ['og:locale', 'fa_IR'], ['og:title', seo.ogTitle], ['og:description', seo.ogDescription], ['og:url', seo.canonical], ...(seo.image ? [['og:image', seo.image], ['og:image:alt', seo.imageAlt]] : [])].map(([key, value]) => meta(key, value, true)).join('') +
        [['twitter:card', seo.image ? 'summary_large_image' : 'summary'], ['twitter:title', seo.ogTitle], ['twitter:description', seo.ogDescription], ...(seo.image ? [['twitter:image', seo.image], ['twitter:image:alt', seo.imageAlt]] : [])].map(([key, value]) => meta(key, value)).join('') +
        `<script data-rh="true" type="application/ld+json">${safeJson(seo.structuredData)}</script>`;
}

function renderProduct(product, seo) {
    const e = escapeHtml;
    return `<main dir="rtl" lang="fa"><nav aria-label="مسیر صفحه">${seo.breadcrumbs.map(item => `<a href="${e(item.url)}">${e(item.name)}</a>`).join(' ← ')}</nav><h1>${e(product.name)}</h1>` +
        seo.images.map((image, index) => `<img src="${e(image.url)}" alt="${e(image.alt)}" width="600" height="600" style="object-fit:contain;max-width:100%;height:auto" ${index ? 'loading="lazy"' : 'fetchpriority="high"'}>`).join('') +
        `<h2>توضیحات محصول</h2><p>${e(cleanText(product.description))}</p><h2>مشخصات محصول</h2><dl>${[['نوع خودرو', product.machine], ['گروه خودرویی', product.brand], ['برند محصول', product.material]].filter(([, value]) => value).map(([label, value]) => `<dt>${label}</dt><dd>${e(value)}</dd>`).join('')}</dl>` +
        `<p>${product.call_for_price === 'active' ? 'تماس برای قیمت' : `${e(product.price_with_off || product.price)} تومان`}</p><p>${Number(product.amount) > 0 ? 'موجود در انبار' : 'ناموجود'}</p><h2>نظرات مشتریان</h2>` +
        (product.comments || []).filter(item => item.status === 'published').map(item => `<article><h3>${e(item.user?.first_name || 'کاربر')}</h3><p>${e(item.body)}</p><p>${e(item.rate)} / 5</p></article>`).join('') + '</main>';
}

module.exports = { cleanText, escapeHtml, safeJson, publicUrl, siteOrigin, buildSeo, renderHead, renderProduct };
