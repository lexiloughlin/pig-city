/* Read-only workbook definitions, projected against the active town on each visit. */
(() => {
  'use strict';
  const d=window.PigAtlasData, launcher=document.getElementById('cityAtlasButton');
  if (!launcher) return;
  if (!d) {launcher.textContent='Reload to get city data';launcher.disabled=true;return;}
  const index=rows=>new Map(rows.map(row=>[row[0],row]));
  const products=index(d.products), shops=index(d.shops), runs=index(d.runs), recipes=index(d.recipes),
    routes=index(d.routes), furniture=index(d.furniture), actions=index(d.actions), placement=index(d.placement),
    jobs=index(d.jobs), pigs=index(d.pigs), homes=index(d.homes), favorites=index(d.favorites),
    owners=new Map(d.owners), shifts=index(d.shifts), skus=new Map(d.groceries.map(([sku,id])=>[id,sku])),
    groceries=new Map(d.groceries);
  const grocery=sku=>{
    const id=groceries.get(sku);
    return id ? {id,supplier:recipes.get(runs.get(id)[2])[5]} : null;
  };
  window.PigAtlas=Object.freeze({grocery,openFurniture:()=>openGuide('Furniture')});
  const match={misomarket:'S001',market:'S001',store:'S001','clover-produce-stand':'S001',
    mochibakery:'S002',haymill:'S003',clothes:'S006',furniture:'S008',toys:'S009',post:'S010',
    artstudio:'S013',artgallery:'S013',office:'S016',cafe:'S018'};
  function el(tag,text,cls) {
    const node=document.createElement(tag);
    if(text!=null)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  }
  function btn(label,fn,cls) {
    const b=el('button',label,cls); b.type='button';b.onclick=fn;return b;
  }
  const dlg=el('dialog'), top=el('header'), nav=el('nav'), search=el('input'), info=el('div',null,'atlas-info'),
    list=el('div',null,'atlas-list'), detail=el('section'), split=el('div',null,'atlas-split');
  dlg.id='cityAtlas';dlg.setAttribute('aria-label','City guide');
  search.type='search';search.placeholder='Search by name, ID or category';search.setAttribute('aria-label','Search this section');
  top.append(el('h2','City guide'),btn('Close',()=>dlg.close()));
  split.append(list,detail); dlg.append(top,nav,search,info,split);document.body.append(dlg);
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  const sections={'Shops':d.shops,'Products':d.products,'Residents':d.pigs,'Furniture':d.furniture,'Careers':d.jobs};
  const cash=v=>Number(v.toFixed(2))+' coins';
  let town,tab,active,rows,page;
  const heading=(key,r)=>key==='Careers'?r[4]:r[1];
  function jump(key,id){
    const row=sections[key].find(x=>x[0]===id);
    return btn(heading(key,row),()=>show(key,id),'atlas-link');
  }
  function block(label,...lines){
    const box=el('article');box.append(el('h4',label));
    for(const x of lines)if(x!=null)box.append(typeof x==='string'?el('p',x):x);
    detail.append(box);return box;
  }
  function shopView([id,name,level,owner,purpose]){
    const sites=town.shops.filter(x=>match[x.type]===id), roster=d.staff.filter(x=>jobs.get(x[1])[1]===id);
    const box=block('In this town',sites.length?'Related buildings at last check':'No matching building in this town.');
    for(const x of sites)box.append(el('p',x.label+' · '+x.place+' · Level '+x.level+' · '+(x.workers.join(', ')||'No staff')));
    block('Catalog · level '+level,purpose+' · Shopkeeper',jump('Residents',owners.get(id)),
      btn('Browse '+d.products.filter(x=>x[2]===id).length+' products',()=>show('Products',id)),
      btn('View career paths',()=>show('Careers',id)));
    block('Staffing example',roster.length+' assignments · '+cash(roster.reduce((a,x)=>a+x[3],0))+' per week',
      ...d.routes.filter(x=>x[1]===id).map(x=>x[2]+' · '+x[3]+' min · '+cash(x[4])+' per unit'));
  }
  function productView([id,name,shop,dep,cat,unit,cost,price,reorder,target]){
    const [,route,recipe]=runs.get(id),[,group,task,size,mins,supplier]=recipes.get(recipe),
      [,,vehicle,trip,fee]=routes.get(route),parts=d.parts.filter(x=>x[0]===recipe),
      sku=skus.get(id),live=sku&&window.PigStoreInventory?.productFor(sku);
    if(live){
      const box=block('Live grocery rules',cash(live.price)+' per '+unit+' · reorder at '+live.reorderAt);
      const stores=town.shops.filter(s=>live.shops.includes(s.type));
      if(!stores.length)box.append(el('p','Build a compatible market to stock this item.'));
      for(const site of stores){
        const count=site.stock(sku);
        box.append(btn(site.label+' · '+site.place+' · '+(count==null?'Check stock':count+' in stock')+' →',()=>{dlg.close();site.open(sku);}));
      }
    }
    block('Catalog estimate',jump('Shops',shop),dep+' / '+cat+' · '+unit,'Price '+cash(price)+' · cost '+cash(cost),
      'Reorder at '+reorder+' · target '+target);
    const qty=el('input');qty.type='number';qty.min=1;qty.max=9999;qty.value=1;qty.setAttribute('aria-label','Units required');
    const result=el('p');const update=()=>{
      const q=qty.valueAsNumber;
      if(!qty.validity.valid||!Number.isInteger(q)){result.textContent='Enter 1 to 9,999 units.';return;}
      const batches=Math.ceil(q/size), units=batches*size,
        total=(parts.length?parts.reduce((a,x)=>a+x[3]*x[4],0)+mins*d.labor/size:cost)+fee;
      result.textContent=units+' units · '+(batches*mins+trip)+' min · '+cash(units*total)+' delivered · '+((price-total)*100/price).toFixed(1)+'% unit margin';
    };
    qty.oninput=update;update();
    block('Supply plan · '+recipe,supplier+' · '+task+' '+size+' at a time · '+vehicle,
      ...parts.map(x=>x[1]+' × '+x[3]+' per unit'), 'Units needed',qty,result);
    const piece=d.furniture.find(x=>x[14]===id);
    if(piece)block('Room details',jump('Furniture',piece[0]));
  }
  function citizenView([id,name,age,stage,bday,breed,coat,a,b,hobby,home,district,role]){
    const [,product,priority,hangout]=favorites.get(id), house=homes.get(home);
    block('Resident template',stage+' · '+age+' · '+bday,breed+' · '+coat,a+' / '+b+' · '+hobby,
      district+' · '+house[2]+' · '+role,'Favorite · '+priority+' · '+hangout,jump('Products',product));
    for(const [,job,shift,pay,level,count] of d.staff.filter(x=>x[0]===id)){
      const [,start,end]=shifts.get(shift);
      block('Sample assignment',jump('Careers',job),shift+' '+start+'–'+end+' · '+cash(pay)+'/week','Skill '+level+' · '+count+' shifts');
    }
    const box=block('Connections');
    for(const [x,y,t,bond] of d.links.filter(x=>x[0]===id||x[1]===id)){
      box.append(el('p',(t==='Parent of'&&y===id?'Child of':t)+' · '+bond+'/100'),jump('Residents',x===id?y:x));
    }
  }
  function furnitureView([id,name,type,finish,collection,room,alt,mount,w,h,cap,action,level,price,product,store]){
    const [,effect,points,minutes]=actions.get(action), item=town.catalogItem?.(id);
    if(item) {
      const canvas=el('canvas');canvas.width=360;canvas.height=210;
      canvas.setAttribute('aria-label',name+' preview');canvas.setAttribute('role','img');
      canvas.style.cssText='display:block;width:100%;height:115px;object-fit:contain;background:#fff7e9;border-radius:15px';
      window.PigCatalogFurniture.preview(canvas,item.f);detail.append(canvas);
      const choose=btn('Place for '+cash(item.f.cost),()=>{dlg.close();item.choose();});
      choose.disabled=!!item.reason;
      block(item.f.atlas.note,choose,item.reason||'Choose a valid tile to pay. Press Esc to cancel.');
    }
    block(collection+' · '+finish,room+' or '+alt+' · Level '+level,w+' × '+h+' tiles · '+cap+' users · '+cash(price)+' catalog price',item?.f.atlas.stand?'Comes with a one-tile stand.':null);
    block('Resident activity',action+' · '+minutes+' game min · '+effect.replaceAll('_',' ')+' +'+points+' (planned bonus)',
      product?jump('Products',product):jump('Shops',store));
    if(!item)block('Placement','Refresh the game to load the latest home tools.');

  }
  function jobView([id,shop,track,rank,title,skill,level,count,pay,next]){
    block(track+' · Rank '+rank,jump('Shops',shop),cash(pay)+' per week',skill+' level '+level+' · '+count+' shifts');
    if(next) block('Next promotion',jump('Careers',next),'Weekly increase · '+cash(jobs.get(next)[8]-pay));
    const assigned=d.staff.filter(x=>x[1]===id);
    if(assigned.length)block('Sample employees',...assigned.map(x=>jump('Residents',x[0])));
  }
  const views={Shops:shopView,Products:productView,Residents:citizenView,Furniture:furnitureView,Careers:jobView};
  function select(row){
    active=row?.[0];detail.replaceChildren();
    if(row){detail.append(el('small',active),el('h3',heading(tab,row)));views[tab](row);}
    else detail.append(el('p','No matches. Try another name or ID.'));
    for(const choice of list.children)choice.setAttribute('aria-pressed',String(choice.dataset.id===active));
    detail.scrollTop=0;
  }
  function render(){
    const start=page*24,visible=rows.slice(start,start+24);list.replaceChildren();
    const prev=btn('Previous',()=>{page--;render();}),next=btn('Next',()=>{page++;render();});
    prev.disabled=!page;next.disabled=start+24>=rows.length;
    info.replaceChildren(el('span',(rows.length?start+1:0)+'–'+(start+visible.length)+' of '+rows.length+' · Reference data unless marked live'),prev,next);
    for(const row of visible){
      const choice=btn(heading(tab,row),()=>select(row));choice.dataset.id=row[0];
      if(tab==='Furniture' && window.PigCatalogFurniture){
        const piece=town.catalogItem?.(row[0]);
        if(piece){
          const swatch=el('span');swatch.style.cssText='display:inline-block;width:11px;height:11px;border-radius:50%;margin-left:5px;box-shadow:0 0 0 1px #90746d';
          swatch.style.background=piece.f.atlas.color;choice.append(swatch);
          choice.append(el('small','Lv '+row[12]+' · '+cash(piece.f.cost)));
        }
      }
      choice.append(el('small',row[0]+' · '+(tab==='Careers'?shops.get(row[1])[1]:tab==='Products'?row[3]:tab==='Residents'?row[11]:tab==='Furniture'?row[5]:row[4])));
      list.append(choice);
    }
    list.scrollTop=0;select(visible[0]);
  }
  function filter(){
    const query=search.value.trim().toLowerCase();
    rows=sections[tab].filter(r=>r.join(' ').toLowerCase().includes(query));
    const exact=rows.find(x=>x[0].toLowerCase()===query);
    if(exact)rows=[exact];page=0;render();
  }
  function show(key,value=''){
    tab=key;search.value=value;
    for(const b of nav.children)b.setAttribute('aria-pressed',String(b.textContent===key));
    filter();
  }
  for(const key of Object.keys(sections))nav.append(btn(key,()=>show(key)));
  search.oninput=filter;
  function openGuide(section){
    if(!window.pigTown?.atlas){window.pigTown?.toast('Refresh to load the latest city guide.');return;}
    town=window.pigTown.atlas();show(section);dlg.showModal();
  };
  launcher.onclick=()=>openGuide('Shops');
  dlg.onclose=()=>{if(!dlg.open){town=null;list.replaceChildren();detail.replaceChildren();}};
})();
