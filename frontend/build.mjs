// Збирає src/main.jsx у один файл ../shop/static/shop/app.js (JSX, React і код сайту разом).
import { build, context } from 'esbuild';

const options = {
  entryPoints: ['src/main.jsx'],
  outfile: '../shop/static/shop/app.js',
  bundle: true,
  minify: true,
  jsx: 'automatic',
  target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none',
  logLevel: 'info',
};

if (process.argv.includes('--watch')) {
  const ctx = await context(options);
  await ctx.watch();
  console.log('Стежу за змінами в src/ ...');
} else {
  await build(options);
}
