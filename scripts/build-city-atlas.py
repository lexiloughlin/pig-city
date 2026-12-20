"""Build public game definitions: python3 scripts/build-city-atlas.py /path/to/six/workbooks
Never publish town saves, player identities, freeform notes or operational stock snapshots.
"""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import json, re, sys, posixpath, math

root = Path(__file__).resolve().parents[1]
folder = Path(sys.argv[1])
def check(ok, message):
    if not ok:
        raise ValueError(message)

def read(book, sheet, columns, first, count=None):
    with ZipFile(folder / (book+'.xlsx')) as z:
        names=ET.fromstring(z.read('xl/workbook.xml')).find('{*}sheets')
        rel=next(s for s in names if s.get('name')==sheet)
        rid=next(v for k,v in rel.attrib.items() if k.endswith('}id'))
        path=next(r.get('Target') for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels')) if r.get('Id')==rid)
        strings=[''.join(t.itertext()) for t in ET.fromstring(z.read('xl/sharedStrings.xml'))] if 'xl/sharedStrings.xml' in z.namelist() else []
        rows=[]
        for row in ET.fromstring(z.read(posixpath.normpath(posixpath.join('xl',path)).lstrip('/'))).findall('.//{*}row'):
            if int(row.get('r'))<4: continue
            cells={}
            for c in row:
                col=re.sub('[0-9]','',c.get('r',''))
                if col not in columns: continue
                v=c.findtext('{*}v')
                if c.get('t')=='s': v=strings[int(v)]
                elif c.get('t')=='inlineStr': v=''.join(c.find('{*}is').itertext())
                elif v and c.get('t','n')=='n':
                    v=float(v)
                    check(math.isfinite(v) and v>=0,sheet+col)
                    if v.is_integer(): v=int(v)
                check(c.get('t')!='e' and c.find('{*}f') is None, 'Expected raw value: '+sheet+' '+c.get('r'))
                cells[col]=v
            vals=[cells.get(col) for col in columns]
            if int(row.get('r'))==4:
                check(vals[0]==first, 'Unexpected header '+sheet)
            elif vals[0] and vals[0]!='City total' and vals[0]!='All departments':
                rows.append(vals)
        if count: check(len(rows)>=count, 'Incomplete '+sheet)
        return rows

d={}
def table(key,book,sheet,cols,first,count):
    d[key]=read('Pig_City_'+book,sheet,cols,first,count)
    return d[key]

food=read('Grocery_Inventory','Inventory','ABCD','Food',1510)
shops=table('shops','Product_Catalog','Stores','ABCDE','Store ID',21)
products=table('products','Product_Catalog','Products','ABCEFGHIKL','Product ID',2867)
runs=table('runs','Supply_Chain','Runs','ACD','Product ID',2867)
recipes=table('recipes','Supply_Chain','Recipes','ABCDEF','Recipe',85)
routes=table('routes','Supply_Chain','Dispatch','ABDEF','Route',22)
parts=table('parts','Supply_Chain','Inputs','ACDEF','Recipe',151)
d['labor']=read('Pig_City_Supply_Chain','Guide','AB','Setting')[0][1]
pigs=table('pigs','Citizens','Citizens','ABCDEFGHIJKLM','Citizen ID',1000)
homes=table('homes','Citizens','Homes','ABCDEF','Home ID',400)
friends=table('links','Citizens','Relationships','ACEF','First ID',2996)
prefs=table('favorites','Citizens','Favorites','ACHI','Citizen ID',1000)
owners=table('owners','Citizens','Shops','AC','Store ID',21)
furn=table('furniture','Furniture','Furniture','ABCDEFGHIJKLMNOP','Item ID',2753)
actions=table('actions','Furniture','Actions','ABCDE','Action',38)
mounts=table('placement','Furniture','Placement','AB','Mount',11)
jobs=table('jobs','Careers','Roles','ABDEFGHIJK','Job ID',336)
staff=table('staff','Careers','Staff','AEGHIJ','Citizen ID',675)
table('shifts','Careers','Shifts','ABC','Shift',3)
for key,rows in d.items():
    if key in ('labor','parts','staff','links'): continue
    check(len({r[0] for r in rows})==len(rows),'Duplicate key '+key)
def index(rows): return {r[0]:r for r in rows}
def fk(rows,col,target):
    ids=set(index(target))
    for r in rows: check(r[col] in ids, 'Broken link '+str(r))
for rows,col,target in [(products,2,shops),(runs,0,products),(runs,1,routes),(runs,2,recipes),(parts,0,recipes),(routes,1,shops),(pigs,10,homes),(friends,0,pigs),(friends,1,pigs),(prefs,0,pigs),(prefs,1,products),(owners,0,shops),(owners,1,pigs),(furn,11,actions),(furn,7,mounts),(furn,15,shops),(jobs,1,shops),(staff,0,pigs),(staff,1,jobs),(staff,2,d['shifts'])]:
    fk(rows,col,target)
P,R,J=index(products),index(routes),index(jobs)
check(set(P)==set(index(runs)) and set(index(prefs))==set(index(pigs)), 'Incomplete join')
for p,r,_ in runs: check(P[p][2]==R[r][1],p)
for x in furn:
    if x[14]: check(x[14] in P and P[x[14]][1]==x[1],x[0])
for x in jobs:
    if x[9]: check(x[9] in J and J[x[9]][1:3]==x[1:3] and J[x[9]][3]>x[3],x[0])
for p in products: check(p[7]>0 and p[9]>p[8],p[0])
for x in recipes: check(x[3]>0,x[0])
# Match all four labels, never infer a grocery SKU from row order.
live=(root/'assets/js/grocery-catalog.js').read_text()
sku={}
for line in live.splitlines():
    if line.strip().startswith('["grocery_'):
        x=json.loads(line.strip().rstrip(','))
        sku[tuple(x[1:5])]=x[0]
keys={(p[1],*p[3:6]):p[0] for p in products if p[2]=='S001'}
check(len(food)==len(keys)==len(sku) and set(map(tuple,food))==set(keys)==set(sku),'Reconcile grocery labels with the live catalog before publishing')
d['groceries']=[[sku[tuple(x)],keys[tuple(x)]] for x in food]
out=root/'assets/js/city-atlas-data.js'
data='window.PigAtlasData='+json.dumps(d,separators=(',',':'),ensure_ascii=False,allow_nan=False)+';\n'
tmp=out.with_suffix('.tmp')
tmp.write_text(data, encoding='utf-8')
tmp.replace(out)
print(len(data), 'characters', len(products),'products',len(furn),'furnishings')
