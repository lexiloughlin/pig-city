const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 page.setDefaultTimeout(5000);
 await page.route(/^https?:/,r=>r.abort());
 const errors=[];page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 await page.goto(require('node:url').pathToFileURL(require('path').resolve('index.html')).href+'?debug=1&paused=1',{waitUntil:'domcontentloaded'});
 const report=await page.evaluate(()=>{
   const pc=__pc,G=pc.G;pc.pause();PigOpening.stop();document.getElementById('tutorial').hidden=true;
   const shop={type:'store',x:12,y:11,t:0,trackingId:crypto.randomUUID()};
   G.buildings.push(shop);pc.markGround();
   const before=JSON.stringify(G);
   document.getElementById('railTabTown').click();document.getElementById('cityAtlasButton').click();
   const dlg=document.querySelector('#cityAtlas'),query=dlg.querySelector('input'),report=[];
   if(!dlg.open)throw Error('Not open');
   for(const [i,id,expected] of [[0,'S002','Mochi Bakery'],[1,'P01511','Strawberry filling'],[2,'C0004','Miso'],[3,'F00001','Oak dining table'],[4,'J0001','Grocer'],[1,'P00001','Gala apples']]){
    dlg.querySelectorAll('nav button')[i].click();query.value=id;query.dispatchEvent(new Event('input'));
    if(!dlg.querySelector('section').textContent.includes(expected))throw Error(id+': '+dlg.querySelector('section').textContent);
    report.push(id);
   }
   if(before!==JSON.stringify(G))throw Error('Changed town while browsing');
   const btn=Array.from(dlg.querySelectorAll('article button')).find(b=>b.textContent.includes('12, 11'));
   if(!btn)throw Error('No store '+dlg.querySelector('section').textContent);
   btn.click();return report;
 });
 console.log(report);
 await page.waitForSelector('#groceryShopDialog[open]');
 let cards=await page.locator('.grocery-product').allTextContents();console.log(cards.slice(0,1));assert.equal(cards.length,1);assert.match(cards[0],/P00001/);
 await page.evaluate(()=>{PigGroceryShop.close();document.getElementById('cityAtlasButton').click()});
 await page.setViewportSize({width:390,height:800});
 assert(await page.evaluate(()=>{const el=document.getElementById('cityAtlas');return el.open&&el.scrollWidth<=el.clientWidth+1}));
 assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
