// Run with: npx electron scripts/benchmark-city.cjs [path/to/debug-enabled/index.html]
// A disposable profile and blocked network keep real saves and accounts untouched.
const electron=require('electron');
// The CI workflow historically launches this file with Node. Re-exec under
// the installed Electron runtime so app and BrowserWindow actually exist.
if(typeof electron==='string'){
 const {spawnSync}=require('node:child_process');
 const flags=process.platform==='linux'&&process.env.CI?['--no-sandbox']:[];
 const result=spawnSync(electron,[...flags,__filename,...process.argv.slice(2)],{stdio:'inherit'});
 if(result.error)throw result.error;
 process.exit(result.status===null?1:result.status);
}
const {app,BrowserWindow,session}=electron;
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'pig-city-test-'));
app.setPath('userData',profile);app.on('window-all-closed',()=>{});
app.whenReady().then(async()=>{
 try {
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(d,cb)=>cb({cancel:true}));
  const w=new BrowserWindow({show:false,width:1280,height:900,webPreferences:{backgroundThrottling:false}});
  const errors=[];w.webContents.on('console-message',(e,...args)=>{const msg=e.message||args.join(' ');if(/Uncaught|draw failed|update failed|ReferenceError|TypeError|SyntaxError/.test(msg)){errors.push(msg);console.error('Renderer:',msg);}});
  const fileArg=process.argv.slice(2).find(a=>!a.startsWith('-')&&a.endsWith('.html'));
  const gamePath=path.resolve(fileArg||path.join(__dirname,'../index.html'));
  console.log('Benchmark game path:',gamePath);
  const loadGame=()=>w.loadFile(gamePath,{query:{debug:'1'}});
  const assertReady=async(stage)=>{const page=await w.webContents.executeJavaScript(`({url:location.href,title:document.title,debug:!!window.__pc})`);if(!page.debug)throw Error(stage+': debug hook missing '+JSON.stringify(page)+' '+errors.join('; '));};
  await loadGame();await assertReady('Initial load');
  const result=await w.webContents.executeJavaScript(`(async()=>{
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const p=__pc;p.G.coins=1000000;p.growCity('city');p.setView('city');const samples=[];
   for(const z of [.5,2.4]){p.cams.city.z=z;for(let i=0;i<10;i++)p.draw();const a=performance.now();for(let i=0;i<100;i++)p.draw();const drawMs=(performance.now()-a)/100;const b=performance.now();p.tick(.016,300);samples.push({zoom:z,drawMs,tickMs:(performance.now()-b)/300,buildings:p.G.city.length});}
   p.startStreet();p.streetTick(.016);if(document.getElementById('zStreet').getAttribute('aria-pressed')!=='true')throw Error('Street view failed');p.draw();p.stopStreet();
   p.setBuilder(true);p.draw();p.setBuilder(false);
   for(const [label,fn] of [['interior',()=>{p.goInside(p.G.buildings.find(b=>b.type==='hutch'));p.draw();}],['home',()=>{p.setView('home');p.draw();}],['park',()=>{p.setView('park');p.draw();}],['dash',()=>p.setView('dash')]]){try{fn();}catch(e){throw Error(label+': '+e.stack);}}p.setView('home');
   p.save();const saved=JSON.parse(localStorage.getItem('pigcity-v1'));if(saved.schema!==p.G.schema)throw Error('Save schema mismatch');return {samples,schema:saved.schema,pigs:saved.pigs.length};
  })()`);
  await loadGame();await assertReady('Legacy reload');
  const reload=await w.webContents.executeJavaScript(`({buildings:__pc.G.city.length,schema:__pc.G.schema,pigs:__pc.G.pigs.length})`);
  if(reload.buildings!==result.samples[0].buildings||reload.schema!==result.schema||reload.pigs!==result.pigs)throw Error('Save reload mismatch');
  const beta=await w.webContents.executeJavaScript(`(async()=>{
   const p=__pc;p.pause();p.setView('home');
   const button=document.getElementById('economyBetaBtn');
   if(!button||button.disabled||p.G.economyBeta===true||p.G.farmV1||p.G.supplyV1||p.G.warehouseV1)throw Error('Economy must be off in a legacy town');
   const before=p.G.buildings.length,city=p.G.city.length,pigs=p.G.pigs.length;
   button.click();document.getElementById('askYes').click();
   await new Promise(r=>setTimeout(r,100));p.pause();
   const history=PigSaveHistory.browser(localStorage);
   const checkpoint=history.list().find(entry=>entry.reason==='before-economy');
   if(!checkpoint)throw Error('Economy beta activation did not archive a checkpoint');
   const backup=JSON.parse(history.read(checkpoint.id));
   if(!p.G.economyBeta||backup.economyBeta===true||backup.buildings.length!==before||backup.city.length!==city||backup.pigs.length!==pigs)throw Error('Beta activation did not preserve prior town');
   const farm=p.G.buildings.find(b=>b.type==='hay');
   if(!farm||!farm.trackingId)throw Error('Farm tracking identity missing');
   for(let i=0;i<4;i++)p.productionTick(10);
   if(!(PigFarms.site(p.G,farm)?.harvested>0))throw Error('Farm harvest did not enter beta inventory');
   const warehouse={type:'warehouse',map:'city',x:1,y:1,lvl:1,trackingId:crypto.randomUUID()};
   p.G.city.push(warehouse);p.markGround();p.setView('city');p.draw();p.select(warehouse);
   if(!document.getElementById('bDesc').textContent.includes('Storage per ingredient'))throw Error('Warehouse inventory panel missing');
   p.goInside(warehouse);p.enterRoom('Main room');p.draw();p.setView('home');p.save();
   return {enabled:p.G.economyBeta,harvested:PigFarms.site(p.G,farm).harvested,warehouseId:warehouse.trackingId};
  })()`);
  await loadGame();await assertReady('Beta reload');
  const betaReload=await w.webContents.executeJavaScript(`({enabled:__pc.G.economyBeta,warehouse:__pc.G.city.some(b=>b.type==='warehouse'),farm:!!__pc.G.farmV1})`);
  if(!betaReload.enabled||!betaReload.warehouse||!betaReload.farm)throw Error('Economy beta save did not survive reload');
  if(errors.length)throw Error(errors.join('\n'));
  console.log(JSON.stringify({result,reload,beta,betaReload,errors},null,2));w.destroy();
 }catch(e){console.error(e);process.exitCode=1;}
 finally{app.exit(process.exitCode || 0);}
});
