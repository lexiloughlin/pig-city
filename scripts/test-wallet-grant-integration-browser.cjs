'use strict';
// Real Pig Life shifts, with a stand-in linked grant service that fails before preflush once.
const {app,BrowserWindow,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const profilePath=fs.mkdtempSync(path.join(os.tmpdir(),'pigcity-wallet-grant-'));
app.setPath('userData',profilePath);app.on('quit',()=>fs.rmSync(profilePath,{recursive:true,force:true}));
app.whenReady().then(async()=>{
  let win,code=0;
  try{
    session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_,done)=>done({cancel:true}));
    win=new BrowserWindow({show:false,width:1280,height:900,webPreferences:{backgroundThrottling:false}});
    const wc=win.webContents,errors=[];
    wc.on('console-message',e=>{if(/Uncaught|draw failed|update failed|init failed|ReferenceError|TypeError/.test(e.message))errors.push(e.message);});
    const run=async js=>{const result=await wc.executeJavaScript(`(async()=>{try{return {ok:true,value:await (${js})}}catch(e){return {ok:false,error:e.stack||String(e)}}})()`);if(!result.ok)throw Error(result.error);return result.value;};
    const load=()=>win.loadFile(path.join(__dirname,'../index.html'),{query:{debug:'1',paused:'1'}});
    await load();
    const fixture=await run(`(()=>{
      const pc=__pc,G=pc.G;pc.pause();PigOpening.stop();document.getElementById('tutorial').hidden=true;
      const pig=G.pigs[0];pig.trackingId ||= crypto.randomUUID();
      const x=Array.from({length:36},(_,i)=>i+2).find(x=>!pc.at('home',x,11)&&!G.roads.home.includes(x+',11')&&!G.paths.home.includes(x+',11'));
      if(x==null)throw Error('No cafe fixture plot');
      G.buildings.push({type:'cafe',x,y:11,t:0,trackingId:crypto.randomUUID()});pc.markGround();
      const p=PigLife.profile(G,pig.id);Object.assign(p,{coins:5,xp:0,tutorial:'done',inside:'home:cafe:'+x+':11'});
      G.coins=60;PigLife.wallet(G,pig);pc.save();return {pig:pig.id,trackingId:pig.trackingId};
    })()`);
    const start=()=>run(`(async()=>{const $=id=>document.getElementById(id);$('pigLifeToggle').click();$('pigLifeResident').value=${fixture.pig};$('pigLifeChooser').querySelector('[value=play]').click();for(let i=0;i<60&&!__pc.lifeState();i++)await new Promise(r=>setTimeout(r,10));__pc.pause();return __pc.lifeState()?.inside;})()`);
    const state=()=>run(`(()=>{const g=__pc.G,p=g.pigs.find(p=>p.id===${fixture.pig}),profile=PigLife.profile(g,p.id);return {wallet:PigLife.wallet(g,p),coins:g.coins,profile,feedback:document.getElementById('lifeFeedback').textContent,actions:[...document.getElementById('lifeActions').children].map(b=>({text:b.textContent,disabled:b.disabled}))}})()`);
    await run(`(()=>{window.grantRequests=[];pigCloud.rpcContext=()=>({townId:'fixture',expectedVersion:1});pigCloud.townCommand=async(name,request)=>{grantRequests.push({name,request});throw Error('Connection lost before checkpoint preflush');};})()`);
    assert.equal(await start(),'cafe');
    await run(`(async()=>{const action=label=>{const b=[...document.getElementById('lifeActions').children].find(b=>b.textContent===label);if(!b||b.disabled)throw Error('Action unavailable: '+label);b.click();};
      action('Start café shift');for(const step of ['Set out the cups','Prepare hay lattes','Serve the orders']){action(step);__pc.stepLife(.6);}
      for(let i=0;i<50&&!document.getElementById('lifeFeedback').textContent.includes('Payout pending');i++)await new Promise(r=>setTimeout(r,15));})()`);
    const waiting=await state();
    assert.equal(waiting.coins,60);assert.equal(waiting.wallet.balance,5);assert.equal(waiting.profile.coins,5);assert.equal(waiting.profile.xp,35);
    assert.equal(waiting.profile.todayPay,0);assert.equal(waiting.profile.pendingWalletAward.amount,12);assert.equal(waiting.profile.pendingWalletAward.kind,'wage');
    assert.match(waiting.feedback,/Payout pending/);assert.deepEqual(waiting.actions,[{text:'Confirm pending payout',disabled:false}]);
    assert.equal(await run(`JSON.parse(localStorage.getItem('pigcity-v1')).pigLife.residents[${fixture.pig}].pendingWalletAward.id`),waiting.profile.pendingWalletAward.id);
    const operationId=waiting.profile.pendingWalletAward.id;
    await load();
    await run(`(()=>{window.grantRequests=[];pigCloud.rpcContext=()=>({townId:'fixture',expectedVersion:1});pigCloud.townCommand=async(name,request)=>{
      grantRequests.push({name,request});const g=__pc.G,p=PigLife.profile(g,${fixture.pig});if(p.coins!==5||g.coins!==60)throw Error('Optimistic currency change before cloud grant');
      const receipt={operation_id:request.p_operation_id,pig_tracking_id:request.p_pig_tracking_id,kind:request.p_kind,amount:request.p_amount_coins,profile_coins_after:17,town_coins_after:48,pay_day:1,today_pay_after:12};
      window.replayedReceipt=receipt;const result=pigTown.applyStoreReceipt(name,receipt,request);return {receipt,result};};})()`);
    assert.equal(await start(),'cafe');
    assert.equal((await state()).profile.pendingWalletAward.id,operationId);
    await run(`(async()=>{const button=[...document.getElementById('lifeActions').children].find(b=>b.textContent==='Confirm pending payout');button.click();for(let i=0;i<50&&!document.getElementById('lifeFeedback').textContent.includes('+12 coins');i++)await new Promise(r=>setTimeout(r,15));})()`);
    const paid=await state();
    assert.equal(paid.coins,48);assert.equal(paid.wallet.balance,17);assert.equal(paid.profile.coins,17);assert.equal(paid.profile.xp,35);assert.equal(paid.profile.todayPay,12);
    assert.equal(paid.profile.pendingWalletAward,undefined);assert.equal(paid.wallet.operations.length,1);assert.equal(paid.wallet.operations[0].id,operationId);
    assert.match(paid.feedback,/\+12 coins/);
    const requests=await run('grantRequests');assert.equal(requests.length,1);assert.equal(requests[0].request.p_operation_id,operationId);
    await run("pigTown.applyStoreReceipt('grant_town_resident_wallet',replayedReceipt,grantRequests[0].request)");
    const replayed=await state();assert.deepEqual(replayed.wallet,paid.wallet);assert.equal(replayed.profile.todayPay,12);assert.equal(replayed.coins,48);
    assert.deepEqual(errors,[]);
    console.log('PASS linked wallet grant browser: actual shift, durable failed preflush intent, reload and exact retry, once-only wage debit/credit and daily cap');
  }catch(e){console.error(e);code=1;}finally{win?.destroy();app.exit(code);}
});
