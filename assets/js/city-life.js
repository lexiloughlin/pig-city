// Shared by the build menu, household simulation, visitor schedules and Journey.
(function (root) {
  'use strict';
  // key, name, icon, level, cost, role, opens, closes, spend, menu or program, facade
  const rows = [
    ['cloverflats','Clover Court Apartments','🏢',10,160,null,0,24,0,'12 / 18 / 24 beds','#83aaa1'],
    ['skygardens','Sky Garden Residences','🏙️',15,340,null,0,24,0,'18 / 27 / 36 beds','#698cb2'],
    ['wheekbar','The Tipsy Cavy','🍹',13,110,'Mixologist',17,2,5,'Cucumber fizz|Berry spritz|Mint cooler','#92658b'],
    ['slicehouse','Poki’s Pizza','🍕',11,65,'Pizza chef',11,23,3,'Tomato slice|Garden pie|Garlic knots','#d4634c'],
    ['tacotrail','Taco Trail','🌮',12,70,'Taco chef',11,22,3,'Corn tacos|Pepper bowls|Cilantro rice','#eda638'],
    ['brunchburrow','The Brunch Burrow','🥞',10,65,'Brunch cook',6,15,3,'Pancakes|Berry waffles|Fruit cups','#dd9684'],
    ['basilbistro','Basil & Bowties','🍝',14,115,'Pasta chef',16,23,5,'Pesto bows|Tomato ravioli|Herb bread','#629171'],
    ['dumplingden','Miso’s Dumpling Den','🥟',12,85,'Dumpling chef',10,21,4,'Veggie buns|Mushroom dumplings|Noodles','#c96368'],
    ['gelatogrove','Gelato Grove','🍨',11,55,'Scooper',12,22,2,'Peach sorbet|Berry swirl|Mint ice','#c792bb'],
    ['rooftoptea','Cloud Nine Tea Room','🫖',16,145,'Tea host',9,18,5,'Jasmine tea|Scones|Tiny sandwiches','#758cb9'],
    ['citygreen','Cavy Central Park','🌳',10,65,'Gardener',5,22,0,'Walking loop and gardens','#67a46c'],
    ['riversidewalk','Willow Promenade','🌿',14,55,'Park ranger',5,23,0,'Tree-lined walking loop','#559990'],
    ['concertlawn','Wheekfest Concert Lawn','🎤',16,175,'Performer',18,23,6,'Sunset concert|Evening encore','#7765ac'],
    ['cinemaclub','Popcorn Picture House','🎬',13,125,'Projectionist',13,24,4,'Matinee|Late show','#ad5167'],
    ['booknook','Paperback Plaza','📚',11,70,'Bookseller',9,20,2,'Book club|New releases','#927660'],
    ['citymuseum','Museum of Cavy History','🏛️',15,150,'Curator',9,18,4,'City archives|Fossil gallery','#bb9563'],
    ['rollerbowl','Bowling Burrow','🎳',17,155,'Lane host',12,24,4,'Open lanes|League night','#5884a2'],
    ['fitnessloft','Zoomies Fitness Club','🏋️',12,90,'Trainer',5,22,3,'Stretch class|Spin studio','#579990'],
    ['flowermart','Petal Street Market','🌷',10,60,'Florist',7,19,2,'Tulips|Daisy bouquets','#c87893'],
    ['jazzcellar','Blueberry Jazz Club','🎷',18,185,'Bandleader',19,1,6,'Jazz trio|Midnight set','#565789']
  ];
  const beds = { hutch:[4,8,12], beachhome:[4,8,12], townhouse:[4,8,12],
    cloverflats:[12,18,24], skygardens:[18,27,36] };
  const apartment = t => t === 'cloverflats' || t === 'skygardens';
  const capacity = (t,l) => beds[t]?.[l-1] || 0;
  const defs = rows.map(([type,name,ic,level,cost,job,start,end,spend,menu,color]) => ({
    type,name,ic,level,cost,job,start,end,spend,menu,color,
    kind: apartment(type) ? 'housing' : !spend ? 'park' : ['concertlawn','jazzcellar'].includes(type) ? 'concert' : rows.slice(2,10).some(r=>r[0]===type) ? 'dining' : 'leisure'
  }));
  const byType = Object.fromEntries(defs.map(d => [d.type,d]));
  const open = (d,h) => d.start < d.end ? h >= d.start && h < d.end : h >= d.start || h < d.end;
  const B = {}, JOBS = {}, PROFILE = {}, SIZE = {};
  for (const d of defs) {
    const {type,name,ic,cost,job,start,end,spend,menu,kind} = d;
    const desc = (job ? start + ':00–' + end + ':00 · ' + job + ' · ' : '') + menu.split('|').join(' · ');
    B[type] = { name,ic,cost,city:true,cat:kind==='dining'?'dining':'citylife',desc };
    if (kind === 'park' || kind === 'housing' || type === 'concertlawn') SIZE[type]=2;
    if (!job) continue;
    JOBS[type] = { title:job,place:name,emoji:ic,pay:spend>=5?4:3,every:6,slots:[2,3,4] };
    PROFILE[type] = { cls:name,zone:kind==='park'?'rec':'com',acts:kind==='dining'?['eat','shop']:kind==='concert'?['music','dance']:['shop'],spend };
  }
  function interiors(templates) {
    const rooms = {};
    for (const d of defs.filter(d => d.spend)) {
      const model = ['dumplingden','basilbistro','tacotrail'].includes(d.type) ? 'tokiramen'
        : ['gelatogrove','slicehouse'].includes(d.type) ? 'mochibakery' : 'wheekcoffee';
      const room = JSON.parse(JSON.stringify(templates[model]));
      if (!room.props.some(p=>p[0]==='menu')) room.props.push(['menu',300,22,{chalk:true}]);
      for (const [prop,,,options] of room.props) if (prop === 'menu') {
        options.title = d.name; options.lines = d.menu.split('|');
      }
      room.sign = [d.name,d.color,"#fffbed"];
      room.seats.forEach(seat => { seat[3]=d.ic; });
      rooms[d.type]=room;
    }
    return rooms;
  }
  // Only a shared side connects land. A diagonal corner or isolated block cannot create an island.
  function plot(r,world,land,blocked) {
    const {x,y,w,h}=r;
    if (![x,y,w,h].every(Number.isInteger) || w<1 || h<1 || w>24 || h>24 ||
        x<world.x0 || y<world.y0 || x+w>world.x1 || y+h>world.y1) return {error:'Stay inside the map and select up to 24 × 24 tiles.'};
    const touches = land.some(a =>
      ((x+w===a.x || a.x+a.w===x) && y<a.y+a.h && y+h>a.y) ||
      ((y+h===a.y || a.y+a.h===y) && x<a.x+a.w && x+w>a.x));
    if (!touches) return {error:'Drag over water starting right beside the Home Town shoreline.'};
    for (let i=x;i<x+w;i++) for (let j=y;j<y+h;j++) if (blocked(i,j)) return {error:'Choose clear water away from land, bridges and the commute route.'};
    return {cost:w*h};
  }
  const api={defs,byType,apartment,capacity,beds,open,B,JOBS,PROFILE,SIZE,interiors,plot};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.PigCityLife=api;
})(globalThis);
