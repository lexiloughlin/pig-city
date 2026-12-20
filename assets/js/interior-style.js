/* Legacy art compatibility and deterministic room layouts. Saved item identity is never changed. */
(function(root){
 'use strict';
 const aliases=Object.freeze({bed:'gingham-bed',couch:'rose-sofa',sofa:'rose-sofa',bookshelf:'ivy-bookcase',bookcase2:'ivy-bookcase',plant:'paw-monstera',table:'blossom-coffee-table',coffeTable:'blossom-coffee-table',wardrobe:'paw-wardrobe',fridge:'mint-fridge',stove:'rose-range',oven:'rose-range',bathtub:'clawfoot-tub',vanity:'rose-vanity',bathroom_sink:'rose-vanity',rug:'scalloped-rug',windowSeat:'garden-window-seat',desk:'writing-desk'});
 const templates={
  'Living Room':[['rose-sofa',.12,.05],['ivy-bookcase',.95,.05],['blossom-coffee-table',.42,.56],['scalloped-rug',.43,.62],['paw-monstera',.95,.92],['lamp',.04,.83]],
  Kitchen:[['mint-fridge',.05,.04],['rose-range',.47,.03],['sink',.94,.03],['counter',.9,.87],['paw-monstera',.04,.95]],
  Bedroom:[['gingham-bed',.12,.07],['nightstand',.58,.07],['paw-wardrobe',.94,.06],['writing-desk',.95,.93],['scalloped-rug',.38,.62],['paw-monstera',.05,.93]],
  Bathroom:[['clawfoot-tub',.08,.04],['rose-vanity',.93,.05],['toilet',.95,.95]],
  Playroom:[['garden-window-seat',.1,.04],['toybox',.94,.04],['tunnel',.45,.85],['scalloped-rug',.45,.5],['paw-monstera',.95,.92]],
  'Dining Room':[['diningTable',.45,.5],['diningChair',.13,.47],['diningChair',.86,.47],['ivy-bookcase',.95,.05],['paw-monstera',.05,.95]],
  'Media Room':[['rose-sofa',.1,.05],['tv',.94,.83],['blossom-coffee-table',.45,.5],['scalloped-rug',.45,.55],['paw-monstera',.95,.06]]
 };
 const artKey=(k,F)=>F[k]?.sprite?k:(Object.hasOwn(aliases,k)&&F[aliases[k]]?.sprite?aliases[k]:null);
 const family=k=>Object.hasOwn(aliases,k)?aliases[k]:({canopy:'gingham-bed',bed2:'gingham-bed',diningChair:'chair'})[k]||k;
 function width(k,F){const a=artKey(k,F);if(!a)return 0;const d=F[k],v=F[a];return v.sprite.width*Math.min(1,((d.w||1)+(d.d||1))/((v.w||1)+(v.d||1)));}
 const inRoom=(r,x,y)=>x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h;
 function connected(room,items,F){
  const occupied=new Set(),key=(x,y)=>x+','+y;
  for(const it of items){const d=F[it.k];if(!d||d.under||it.wall)continue;const w=it.r?(d.d||1):(d.w||1),h=it.r?(d.w||1):(d.d||1);for(let x=it.x;x<it.x+w;x++)for(let y=it.y;y<it.y+h;y++)if(inRoom(room,x,y))occupied.add(key(x,y));}
  const free=[];for(let y=room.y;y<room.y+room.h;y++)for(let x=room.x;x<room.x+room.w;x++)if(!occupied.has(key(x,y)))free.push([x,y]);
  if(!free.length)return false;
  const seen=new Set([key(...free[0])]),queue=[free[0]];
  for(let i=0;i<queue.length;i++){const [x,y]=queue[i];for(const [u,v] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){const k=key(u,v);if(inRoom(room,u,v)&&!occupied.has(k)&&!seen.has(k)){seen.add(k);queue.push([u,v]);}}}
  return seen.size===free.length;
 }
 function furnish(room,items,F,fits){
  const result=[],counts=new Map(),wanted=new Map();
  for(const it of items)if(!it.wall&&inRoom(room,it.x,it.y))counts.set(family(it.k),(counts.get(family(it.k))||0)+1);
  for(const [k,u,v] of templates[room.name]||[]){
   const d=F[k];if(!d)continue;const f=family(k),n=(wanted.get(f)||0)+1;wanted.set(f,n);if((counts.get(f)||0)>=n)continue;
   const candidates=[];
   for(let r=0;r<((d.w||1)!==(d.d||1)?2:1);r++){const w=r?(d.d||1):(d.w||1),h=r?(d.w||1):(d.d||1);
    for(let y=room.y;y+h<=room.y+room.h;y++)for(let x=room.x;x+w<=room.x+room.w;x++){const dx=(x+w/2-room.x)/room.w-u,dy=(y+h/2-room.y)/room.h-v;candidates.push({k,x,y,...(r?{r:1}:{}),starter:true,score:dx*dx+dy*dy+r*.015});}}
   candidates.sort((a,b)=>a.score-b.score||a.y-b.y||a.x-b.x);
   for(const {score,...it} of candidates){if(!fits(k,it.x,it.y,it.r)||(!d.under&&!connected(room,[...items,it],F)))continue;items.push(it);result.push(it);counts.set(f,(counts.get(f)||0)+1);break;}
  }
  return result;
 }
 const api={aliases,templates,artKey,family,width,connected,furnish};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PigInteriorStyle=api;
})(globalThis);
