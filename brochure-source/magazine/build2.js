const { chromium } = require('playwright');
const { execSync } = require('child_process');
(async () => { const b = await chromium.launch();
 const p = await b.newPage({viewport:{width:1210,height:681},deviceScaleFactor:1.6});
 await p.goto('file://'+__dirname+'/mag2.html'); await p.evaluate(()=>document.fonts.ready);
 await p.evaluate(()=>document.documentElement.classList.add('art')); await p.waitForTimeout(800);
 const pgs = await p.$$('.pg');
 for (const [i,el] of pgs.entries()) await el.screenshot({path:`art${i+1}.png`});
 execSync(`python3 -c "
from PIL import Image
for i in range(1,${pgs.length+1}):
  Image.open(f'art{i}.png').convert('RGB').save(f'art{i}.jpg',quality=78,optimize=True,progressive=False)"`);
 await p.evaluate(()=>{ document.documentElement.classList.remove('art'); document.documentElement.classList.add('print');
   document.querySelectorAll('.pg').forEach((pg,i)=>pg.style.backgroundImage=`url(art${i+1}.jpg)`); });
 await p.waitForTimeout(1500);
 await p.pdf({path:'AURORA-brochure.pdf', width:'320mm', height:'180mm', printBackground:true, preferCSSPageSize:true});
 await b.close(); })();
