/* Furniture interactions are transient room poses. Never write to a town, wallet or receipt. */
(function(root) {
  'use strict';
  const aliases = {
    bed:'bed frame',bed2:'bed frame',hidey:'hay nest',canopy:'canopy bed','gingham-bed':'bed frame',
    couch:'sofa',sofa:'sofa','rose-sofa':'sofa',tv:'wall TV',table:'dining table',toybox:'play kitchen',
    bookshelf:'bookcase',chair:'dining chair',lamp:'floor lamp',plant:'herb planter',tunnel:'hay tunnel',
    chaise:'chaise',lounger:'reading chair',wingchair:'armchair',bench:'bench',basket:'hamper',
    cafetable:'bistro table',fridge:'refrigerator',counter:'prep counter',sink:'kitchen sink',
    piano:'upright piano',guitars:'keyboard stand',gramophone:'record player',projector:'cinema screen',
    boardgames:'train set',arcade:'train set',computer:'desktop computer',ottoman2:'ottoman',
    windowSeat:'window sofa',bathroom_sink:'basin',mirror_bath:'standing mirror',yoga:'yoga mat',
    'lexi-easel':'easel','lexi-grand-piano':'upright piano','lexi-reading-nook':'reading nook',
    'lexi-office-desk':'desk','lexi-vanity':'vanity'
  };
  const labels = {
    Sleep:'💤 Napping', Rest:'☁️ Lounging', Sit:'🪑 Sitting', Play:'🎲 Playing', Watch:'📺 Watching',
    Cook:'🍲 Cooking', Bake:'🧁 Baking', Prep:'🥕 Chopping', Mix:'🥣 Mixing', Eat:'🥬 Snacking',
    Read:'📖 Reading', Write:'✏️ Writing', Work:'💻 Working', Paint:'🎨 Painting', Craft:'🧵 Crafting',
    'Play music':'🎵 Playing music', Listen:'🎧 Listening', Grow:'🌱 Gardening', Bathe:'🫧 Bathing',
    Wash:'🧼 Washing', Dress:'🎀 Dressing', Groom:'🪞 Grooming', Exercise:'🐾 Exercising',
    'Warm up':'🔥 Warming up', Store:'📦 Tidying', Admire:'✨ Admiring', Relax:'☁️ Relaxing',
    Light:'💡 Checking light', Chill:'🧊 Checking fridge', Laundry:'🧺 Doing laundry', Brew:'☕ Brewing'
  };
  function catalog(data, defs) {
    const byType=new Map(data.furniture.map(row=>[row[2].toLowerCase(),row]));
    const actions=new Map(data.actions.map(row=>[row[0],row]));
    const rules=new Map();
    for(const [key,f] of Object.entries(defs)) {
      if(f.cat==='wall'||f.cat==='tool'||f.under||f.unknown||f.prize) continue;
      const row=byType.get((aliases[key]||f.name||'').toLowerCase());
      const action=row && actions.get(row[11]);
      if(!action || !labels[action[0]] || !Number.isInteger(row[10]) || row[10]<1 || !(action[3]>0)) continue;
      rules.set(key,{type:row[2],capacity:row[10],action:action[0],label:labels[action[0]],minutes:action[3]});
    }
    return rules;
  }

  // Search open tiles, crossing walls only at real doors. Reserve a distinct approach tile per user.
  function route(plan,items,target,dims,start,reserved) {
    const key=(x,y)=>x+','+y;
    const tiles=new Map(),doors=new Set(),blocked=new Set(reserved);
    for(const r of plan.rooms) for(let x=r.x;x<r.x+r.w;x++) for(let y=r.y;y<r.y+r.h;y++) tiles.set(key(x,y),r);
    for(const d of plan.doors) {
      const a=d.dir==='u'?key(d.s,d.k-1):key(d.k-1,d.s),b=d.dir==='u'?key(d.s,d.k):key(d.k,d.s);
      doors.add(a+'>'+b);doors.add(b+'>'+a);
    }
    for(const it of items) {
      const size=dims(it);
      if(it.wall||!size) continue;
      for(let i=0;i<size.w;i++)for(let j=0;j<size.d;j++)blocked.add(key(it.x+i,it.y+j));
    }
    const box=dims(target),room=tiles.get(key(target.x,target.y));
    if(!room||!box)return null;
    const sx=Math.floor(start.u),sy=Math.floor(start.v),source=key(sx,sy);
    if(!tiles.has(source))return null;
    const queue=[[sx,sy]], prev=new Map([[source,null]]);
    for(let p=0;p<queue.length;p++) {
      const [x,y]=queue[p],here=key(x,y);
      const dx=Math.max(target.x-x,0,x-target.x-box.w+1),dy=Math.max(target.y-y,0,y-target.y-box.d+1);
      if(tiles.get(here)===room && !blocked.has(here) && dx+dy===1) {
        const path=[];
        for(let token=here;token;token=prev.get(token))path.unshift(token.split(',').map(n=>Number(n)+.5));
        return {path,spot:here,face:target.x+box.w/2-x>=target.y+box.d/2-y?1:-1};
      }
      for(const [u,v] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]) {
        const next=key(u,v);
        if(prev.has(next)||blocked.has(next)||!tiles.has(next))continue;
        if(tiles.get(next)!==tiles.get(here)&&!doors.has(here+'>'+next))continue;
        prev.set(next,here);queue.push([u,v]);
      }
    }
    return null;
  }
  function assign(rule,plan,items,item,dims,candidates,day) {
    const reserved=new Set();let users=0;
    for(const {state} of candidates) if(state?.activity) {
      reserved.add(state.activity.spot);
      if(state.activity.item===item)users++;
    }
    if(users>=rule.capacity)return {error:'Already in use.'};
    let available=false;
    for(const {pig,state,skip} of candidates) {
      if(skip||!state||state.sleep||state.activity)continue;
      available=true;
      const dest=route(plan,items,item,dims,state,reserved);
      if(!dest)continue;
      state.path=dest.path;
      state.activity={item,x:item.x,y:item.y,r:item.r||0,spot:dest.spot,face:dest.face,rule,
        remaining:Math.max(2,rule.minutes*day/1440)};
      return {pig};
    }
    return {error:available?'Leave a clear path to the furniture.':'No awake resident is available right now.'};
  }
  function step(state,items,dt,sleepy) {
    const a=state.activity;
    if(!a)return false;
    if(sleepy||!items.includes(a.item)||a.item.x!==a.x||a.item.y!==a.y||(a.item.r||0)!==a.r){
      state.path=[];delete state.activity;return false;
    }
    if(state.path.length)return false;
    state.moving=false;state.face=a.face;
    if((a.remaining-=dt)<=0){delete state.activity;state.wait=1;}
    return true;
  }
  const api={catalog,route,assign,step};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.PigRoomUse=api;
})(globalThis);
