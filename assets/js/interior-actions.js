/* Reusable runtime interior station definitions. Persistent progress uses existing PigLife and gameplay tracking. */
(function(root) {
  'use strict';
  const layouts = {
    mochibakery: {
      stations: [
        { id:'prep', label:'Ingredient preparation', step:0, x:80, y:104, hit:[43,77,117,121], approach:[80,132], radius:36 },
        { id:'oven', label:'Berry bun oven', step:1, x:360, y:108, hit:[332,62,388,127], approach:[360,145], radius:35 },
        { id:'packing', label:'Packing counter', step:2, x:300, y:181, hit:[266,151,334,199], approach:[300,209], radius:36 }
      ],
      solid: [[45,99,115,119],[62,140,258,165],[333,101,387,127],[266,176,334,199],[73,229,107,250],[313,229,347,250]]
    }
  };
  const layout = type => layouts[type] || null;
  const station = (type, step) => layout(type)?.stations.find(s=>s.step===step) || null;
  const near = (s,p) => !!s && !!p && Math.hypot(p.x-s.approach[0],p.y-s.approach[1])<=s.radius;
  const hit = (type,x,y) => layout(type)?.stations.find(s=>x>=s.hit[0]&&x<=s.hit[2]&&y>=s.hit[1]&&y<=s.hit[3]) || null;
  const walkable = (type,x,y) => !layout(type)?.solid.some(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b);
  const api = {layout,station,near,hit,walkable};
  if(typeof module!=='undefined' && module.exports) module.exports=api; else root.PigInteriorActions=api;
})(globalThis);
