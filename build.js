const { build } = require('esbuild');
build({
    entryPoints: ['./app.js'],
    bundle: true,
    platform: 'node',
    target: ['node18'],
    outfile: './dist/app.js',
    format: 'cjs',
    external: ['pg-hstore'] // این خط مشکل را حل می‌کند
}).catch(() => process.exit(1))
