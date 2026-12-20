/* Workbook-backed home items. The existing checkpoint owns the placement (k,x,y,r,wall). */
(function(root){
  'use strict';
  const colors = {
    Oak:'#c98d53',Walnut:'#89543e',Birch:'#f6d799','Whitewashed pine':'#f5ebdb',Cherry:'#a54b41',Bamboo:'#d0b669',
    'Rose velvet':'#dd799a','Oat linen':'#dac7a9','Sage cotton':'#92b091','Navy velvet':'#354871',
    'Terracotta linen':'#c77455','Cloud bouclé':'#fbf0df',Daisy:'#fad971',Strawberry:'#ef7080',Gingham:'#9dbfdb',
    'Little carrot':'#f4a05c',Cloud:'#b7deed',Wildflower:'#cb96c6','Coastal stripe':'#64a8ac',Brass:'#d6ac52',
    'White ceramic':'#faf2e7','Black metal':'#414453',Rattan:'#d9a464',Copper:'#d67e5c',
    Sage:'#97bd90',Buttercream:'#f7df94',Lavender:'#bea2ed','Poppy red':'#e95756','Sea glass':'#70c9c4',
    Driftwood:'#b99b82',Navy:'#374e78',Sand:'#ebcd99',Blush:'#f6a5bb',Cocoa:'#935d48',Oat:'#efdab9',
    Charcoal:'#545164',Peach:'#ffa481',Pear:'#b3cf61',Plum:'#905484',Honey:'#eaa43b'
  };
  const key=id=>'atlas_'+id;
  function install(defs,data){
    if(!data)return;
    const actions=new Map(data.actions.map(r=>[r[0],r]));
    for(const row of data.furniture){
      const [id,name,type,finish,style,room,alt,mount,w,d,capacity,action,level,price]=row;
      if(!/^F[0-9]{5}$/.test(id)||!actions.has(action)||!Number.isFinite(price)||price<=0||
        ![w,d,capacity,level].every(x=>Number.isInteger(x)&&x>0)||level>3)continue;
      const k=key(id);
      if(Object.hasOwn(defs,k))continue;
      const wall=['Wall','Window','Ceiling'].includes(mount);
      const stand=['Desk','Table','Bed','Sofa','Counter'].includes(mount);
      const note=wall?'Hang on a back wall.':stand?'Includes a floor stand.':mount==='Ground'?'Indoor garden version.':mount==='Rug'?'Lay under furniture.':'Place on the floor.';
      const def={name,ic:wall?'🖼️':'🛋️',cat:wall?'wall':'floor',under:mount==='Rug',cost:Math.ceil(price),
        w,d,cozy:level,house:true,atlas:{id,type,finish,style,room,alt,level,stand,mount,note,capacity,action,
          color:colors[finish]||'#bc8caf',minutes:actions.get(action)[3]}};
      // The normal build strip enumerates F. Keep thousands of options in the paginated guide only.
      Object.defineProperty(defs,k,{value:def,enumerable:false});
    }
  }
  const shade=(hex,f)=>'rgb('+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*f+(f>1?255*(f-1):0))).join(',')+')';
  function draw(c,f,it,o){
    const {type,action,color,mount,stand,style}=f.atlas,w=f.w,d=f.d;
    const a=color,b=shade(a,.71),light=shade(a,1.13),wood=style==='Coastal'?'#b48a62':'#925c42',
      cream='#fff2dc',ink='#523947',gold='#ffcc59',mint='#8fc592',pink='#ee94ad',dark='#41405b';
    c.save();c.translate(o.x+(it.x-it.y)*32,o.y+(it.x+it.y)*16);
    if(it.r||it.wall==='v')c.scale(-1,1);
    c.lineJoin='round';c.lineCap='round';
    const p=(x,y,z=0)=>[(x-y)*32,(x+y)*16-z];
    function poly(points,fill,stroke=ink,width=1.05){
      c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
      c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
    }
    function dot(x,y,z,rx,ry,col,stroke=ink){
      c.beginPath();c.ellipse(...p(x,y,z),rx,ry,0,0,Math.PI*2);c.fillStyle=col;c.fill();
      if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}
    }
    function plane(x,y,z,u,v,col,edge=ink){
      poly([p(x,y,z),p(x+u,y,z),p(x+u,y+v,z),p(x,y+v,z)],col,edge);
    }
    function front(x,y,z,u,h,col,edge=ink){
      poly([p(x,y,z),p(x+u,y,z),p(x+u,y,z+h),p(x,y,z+h)],col,edge);
    }
    function box(x,y,z,u,v,h,col){
      front(x,y+v,z,u,h,shade(col,.91));
      poly([p(x+u,y,z),p(x+u,y+v,z),p(x+u,y+v,z+h),p(x+u,y,z+h)],shade(col,.74));
      plane(x,y,z+h,u,v,shade(col,1.07));
    }
    const legs=h=>{for(const x of [.12,w-.23])for(const y of [.13,d-.23])box(x,y,0,.11,.1,h,wood);};
    const table=()=>{legs(17);box(.04,.04,17,w-.08,d-.08,4,a)};
    const emblem=(x,y,z)=>{dot(x,y,z,3,2.6,cream,null);for(const i of [-1,0,1])dot(x+i*.075,y,z+4,1.15,1.2,cream,null)};
    function greenery(x,y,z){
      dot(x,y,z+2,6,4,wood);
      for(let i=-1;i<=1;i++)dot(x+i*.12,y,z+9-Math.abs(i)*2,3,5,i===0?'#56965d':mint);
      dot(x,y,z+14,3,3,pink);
    }
    if(f.cat==='wall'){
      const y=.05;
      if(action==='Light'){
        front(.48,y,44,.04,20,wood);
        dot(.5,y,43,6,8,gold);dot(.5,y,49,12,5,a);
        if(type==='chandelier')for(const x of [.18,.82])dot(x,y,39,4,6,gold);
      }else{
        front(.04,y,20,w-.08,34,a);
        front(.12,y,23,w-.24,28,action==='Watch'?dark:'#bbe4ed');
        if(action==='Open')for(let j=0;j<4;j++)front([.06,.21,w-.37,w-.22][j],y,20,.15,34,j%2?light:a);
        else if(action==='Dry')front(.15,y,18,.7,26,light);
        else{dot(w*.67,y,39,5,5,gold);front(.13,y,23,w-.26,7,action==='Watch'?'#6567aa':mint);emblem(w*.28,y,32);}
      }
    }else if(f.under){
      if(type==='round rug'){dot(1,1,0,52,25,a);dot(1,1,0,43,20,light);dot(1,1,0,32,15,a);}
      else{plane(.03,.03,0,w-.06,d-.06,b);plane(.12,.12,0,w-.24,d-.24,light);plane(.22,.22,0,w-.44,d-.44,a);}
      if(type==='carrot rug')for(const x of [.65,1,1.35]){dot(x,1,0,4,7,'#ff9841');dot(x,1,8,4,2,mint);}
      else emblem(w/2,d/2,1);
    }else{
      dot(w/2,d/2,0,23*Math.max(1,(w+d)/2),10*Math.max(1,(w+d)/2),'rgba(68,38,43,.14)',null);
      const book=/book|library/.test(type);
      if(stand){
        table();
        if(action==='Work'||type==='radio'||type==='speaker'){
          box(.13,.23,21,.74,.18,17,dark);front(.2,.42,24,.6,11,light);plane(.26,.52,21,.5,.23,b);
        }else if(action==='Light'){box(.47,.45,21,.06,.07,15,wood);dot(.5,.5,38,9,6,light);}
        else if(['Brew','Mix','Sell'].includes(action)){
          box(.2,.2,21,.6,.52,13,b);front(.28,.73,26,.44,6,cream);dot(.5,.49,35,6,3,gold);
        }else if(type==='fruit bowl'||type==='centerpiece'){dot(.5,.5,24,12,6,light);for(let i=0;i<3;i++)dot(.29+i*.2,.5,29,4,4,[pink,mint,gold][i]);}
        else {box(.12,.12,21,.76,.75,5,light);box(.12,.16,26,.76,.67,5,a);emblem(.5,.84,29);}
      }else if(['Rest','Sit','Relax'].includes(action)||action==='Read'&&!book){
        legs(5);box(.06,.08,5,w-.12,.84,9,a);
        if(!/ottoman|footstool|stool|bench/.test(type))box(.08,.08,14,w-.16,.19,18,b);
        const count=type==='sectional sofa'?2:w;
        for(let i=0;i<count;i++){
          const cw=(w-.26)/count;
          box(.13+cw*i,.27,14,cw-.025,.6,4,light);
          if(w>1&&type!=='bench')dot(.13+cw*(i+.5),.26,24,2,2,cream,null);
        }
        if(/sofa|loveseat|armchair|chaise/.test(type))for(const x of [.035,w-.175])box(x,.13,12,.14,.8,11,a);
        if(w>1)box(.3,.31,18,.35,.18,10,style==='Orchard'?gold:cream);
      }else if(action==='Sleep'){
        legs(5);box(.05,.03,4,w-.1,d-.06,8,wood);box(.06,.05,12,w-.12,d-.1,5,cream);
        box(.04,.02,12,w-.08,.13,16,b);box(.08,.7,17,w-.16,d-.78,4,a);
        for(let i=0;i<w;i++)box(i+.14,.17,17,.72,.41,5,light);
        plane(.08,.83,21,w-.16,.14,cream,null);
        if(type==='canopy bed'){for(const x of [.05,w-.12])for(const y of [.07,d-.14])box(x,y,9,.07,.07,46,wood);box(.01,.01,55,w-.02,d-.02,3,light);}
      }else if(book||action==='Browse'||action==='Sell'||action==='Sort'){
        box(.05,.04,0,w-.1,.69,39,a);
        for(const z of [4,16,28]){
          front(.12,.74,z,w-.24,10,b);
          for(let i=0;i<w*4-1;i++)front(.17+i*.24,.75,z,.18,6+i%4,[cream,pink,mint,gold][(i+z/4)%4]);
        }
      }else if(['Eat','Write','Prep','Display','Craft','Sew'].includes(action)){
        table();
        if(action==='Eat'){dot(w/2,d/2,22,10,5,cream);dot(w/2,d/2,24,5,3,gold);}
        else if(action==='Write'){plane(.4,.27,22,.62,.4,cream);box(1.35,.16,21,.25,.24,7,b);}
        else if(action==='Prep'){plane(.15,.23,22,.7,.42,wood);dot(.5,.45,25,5,4,mint);}
        else if(action==='Sew'||action==='Craft'){box(.3,.2,21,.85,.44,10,cream);dot(.92,.67,27,4,4,b);}
        else if(type==='TV stand')box(.15,.24,21,w-.3,.15,22,dark);
      }else if(action==='Light'){dot(.5,.5,2,10,5,b);box(.46,.46,2,.08,.08,35,wood);dot(.5,.5,36,13,9,a);dot(.5,.5,41,9,4,light);}
      else if(action==='Grow'||action==='Admire'){box(.06,.06,0,w-.12,d-.12,9,a);for(let i=0;i<w;i++)greenery(i+.5,.5,10);}
      else if(action==='Paint'){legs(20);front(.06,.5,12,.88,30,wood);front(.12,.51,14,.76,26,light);dot(.47,.53,26,6,6,pink);dot(.6,.53,33,3,3,gold);}
      else if(action==='Play music'){box(.1,.1,0,w-.2,.5,32,a);box(.08,.5,14,w-.16,.44,4,cream);for(let j=0;j<11;j++)plane(.14+j*.155,.52,18,.06,.24,dark);}
      else if(action==='Exercise'||type==='climbing ramp'){box(.12,.08,0,.76,d-.16,3,a);plane(.21,.2,3,.58,d-.4,b);if(type!=='yoga mat')box(.14,.12,3,.72,.12,20,wood);}
      else if(action==='Play'){box(.04,.04,0,w-.08,d-.08,7,a);for(let i=0;i<5;i++)dot(w*(.24+i*.13),d*(.38+i%2*.23),12,6,6,[gold,mint,pink,cream,b][i]);}
      else if(action==='Bathe'||action==='Wash'){
        box(.06,.06,0,w-.12,d-.12,14,a);plane(.15,.15,15,w-.3,d-.3,'#a6e4ef');
        if(/shower/.test(type))box(.05,.05,14,.9,.1,32,light);
        for(let i=0;i<3;i++)dot(.3+i*.16,.42,17+i*2,3,3,cream);
      }else if(action==='Groom'){box(.06,.1,0,.88,.66,14,a);dot(.5,.26,29,13,17,wood);dot(.5,.26,29,11,15,'#c6e3ee');}
      else{
        const height=action==='Dress'||action==='Chill'?39:action==='Store'?22:24;
        box(.05,.05,1,w-.1,.86,height,a);
        if(['Bake','Cook','Warm up','Laundry'].includes(action)){
          front(.16,.92,5,w-.32,13,dark);dot(w/2,.93,12,6,5,action==='Laundry'?'#a5d6ef':'#ffb44d');
          if(action==='Cook')for(const x of [.32,.68])dot(x,.48,26,6,4,dark);
        }else{for(let i=0;i<w;i++){front(i+.1,.92,3,.79,height-5,light);dot(i+.51,.94,height*.62,2,2,wood);}}
      }
    }
    c.restore();
  }
  function preview(canvas,f){
    const c=canvas.getContext('2d'), scale=Math.min(2.4,canvas.height/((f.w+f.d)*16+82),canvas.width/((f.w+f.d)*32+18));
    c.save();c.scale(scale,scale);
    draw(c,f,{x:0,y:0,wall:f.cat==='wall'?'u':null},{x:canvas.width/scale/2+(f.d-f.w)*16,y:canvas.height/scale/2+22-(f.w+f.d)*8});
    c.restore();
  }
  const api={key,install,draw,preview};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.PigCatalogFurniture=api;
})(globalThis);
