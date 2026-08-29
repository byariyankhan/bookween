const { chromium } = require('playwright-core');
const path = '/home/user/bookween/docs/investor';
const FOOTER = {
  'en.html': 'Bookween', 'bn.html': 'Bookween',
  'product-brief-en.html': 'Bookween — Product Brief',
  'product-brief-bn.html': 'Bookween — প্রোডাক্ট ব্রিফ',
};
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const [src, out] of [['en.html','Bookween-Investor-Brief-EN.pdf'], ['bn.html','Bookween-Investor-Brief-BN.pdf'], ['product-brief-en.html','Bookween-Product-Brief-EN.pdf'], ['product-brief-bn.html','Bookween-Product-Brief-BN.pdf']]) {
    const p = await b.newPage();
    await p.goto('file://' + path + '/' + src, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(1500);
    const fonts = await p.evaluate(() => {
      const el = document.querySelector('h1');
      return { h1: getComputedStyle(el).fontFamily, body: getComputedStyle(document.body).fontFamily,
               loaded: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight) };
    });
    console.log(src, '->', JSON.stringify(fonts.loaded.slice(0,8)));
    await p.pdf({ path: path + '/' + out, format: 'A4', printBackground: true,
      displayHeaderFooter: true, headerTemplate: '<div></div>',
      footerTemplate: '<div style="width:100%;font-size:7pt;color:#8a9299;font-family:Inter,sans-serif;padding:0 16mm;display:flex;justify-content:space-between;"><span>' + FOOTER[src] + '</span><span class="pageNumber"></span></div>',
      margin: { top: '18mm', bottom: '16mm', left: '16mm', right: '16mm' } });
    await p.close();
  }
  await b.close();
})();
