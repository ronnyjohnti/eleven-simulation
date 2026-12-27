"""Downloads the open data that build.ts turns into the patch. Usage: python3 fetch.py <data dir>

Squads and values: transfermarkt-datasets (CC0). Série B squads: Wikipedia (CC BY-SA 4.0).
Birth dates of Série B players: Wikidata (CC0).
"""
import json,os,re,sys,time,urllib.error,urllib.parse,urllib.request,collections
H={'User-Agent':'squad-check/0.1'}
OUT=sys.argv[1]
os.makedirs(OUT,exist_ok=True)
for t in ('players','clubs'):
  urllib.request.urlretrieve(f'https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/{t}.csv.gz',f'{OUT}/{t}.csv.gz') if not os.path.exists(f'{OUT}/{t}.csv.gz') else None
def post(u,q):
  for k in range(5):
    try: return json.load(urllib.request.urlopen(urllib.request.Request(u,data=urllib.parse.urlencode(q).encode(),headers=H),timeout=60))
    except urllib.error.HTTPError as e:
      if e.code!=429: raise
      time.sleep(40)
  raise SystemExit('429')
T=['Grêmio Novorizontino','Esporte Clube Juventude','Vila Nova Futebol Clube','Criciúma Esporte Clube','Fortaleza Esporte Clube','Clube de Regatas Brasil','Goiás Esporte Clube','Atlético Clube Goianiense','Operário Ferroviário Esporte Clube','Sport Club do Recife','São Bernardo Futebol Clube','Botafogo Futebol Clube (SP)','Athletic Club (MG)','Cuiabá Esporte Clube','Clube Náutico Capibaribe','Ceará Sporting Club','Avaí FC','Londrina Esporte Clube','América Futebol Clube (MG)','Associação Atlética Ponte Preta']
# Guests of the continental cups, as in continental.ts
GUESTS=['Pafos FC', 'Qarabağ FK', 'FC Kairat', 'Club Nacional de Football', 'Peñarol', 'Liverpool F.C. (Montevideo)', 'Juventud de Las Piedras', 'Cerro Porteño', 'Club Libertad', 'Club Guaraní', 'Club 2 de Mayo', 'Coquimbo Unido', 'Club Deportivo Universidad Católica', "O'Higgins F.C.", 'Huachipato FC', 'Independiente del Valle', 'LDU Quito', 'Barcelona S.C.', 'C.D. Universidad Católica (Ecuador)', 'Club Bolívar', 'Club Always Ready', 'C.A. Nacional Potosí', 'The Strongest', 'Club Universitario de Deportes', 'Cusco FC', 'Sporting Cristal', 'Club Alianza Lima', 'Universidad Central de Venezuela F.C.', 'Deportivo La Guaira F.C.', 'Carabobo F.C.', 'Deportivo Táchira F.C.']
# The ones of the Copa Sudamericana, the Europa League and the club world cup
GUESTS2=['C.D. San Antonio Bulo Bulo','Club Blooming','Club Independiente Petrolero','Club Deportivo Guabirá','Club Universidad de Chile','Audax Italiano','Club Deportivo Palestino','C.D. Cobresal','Orense S.C.','Libertad F.C. (Ecuador)','C.S.D. Macará','Deportivo Cuenca','Sportivo Trinidense','Club Nacional','Sportivo Ameliano','Club Olimpia','Alianza Atlético','FBC Melgar','Deportivo Garcilaso','Cienciano','Defensor Sporting','Boston River','Racing Club de Montevideo','Montevideo City Torque','Academia Puerto Cabello','Monagas S.C.','Caracas F.C.','Metropolitanos F.C.','Ferencvárosi TC','Maccabi Tel Aviv F.C.','PFC Ludogorets Razgrad','Pyramids FC','Auckland City FC']
# The ones of the Club World Cup of every four years
GUESTS3=['Al Ain FC','Al Ahly SC','Wydad AC','Espérance Sportive de Tunis','Mamelodi Sundowns F.C.']
def squads(name,T):
  sq={};stadiums={}
  pages=[];alias={}
  for i in range(0,len(T),10):
    r=post('https://en.wikipedia.org/w/api.php',dict(action='query',prop='revisions',rvprop='content',rvslots='main',redirects=1,format='json',formatversion=2,titles='|'.join(T[i:i+10])))['query']
    pages+=r['pages'];alias.update((a['from'],a['to']) for k in ('normalized','redirects') for a in r.get(k,[]))
  for p in pages:
    w=p['revisions'][0]['slots']['main']['content']
    # Some pages keep the squad in a template of its own
    for call,tpl in re.findall(r'(\{\{([^{}|]+ squad)\|format=table\}\})',w):
      t=post('https://en.wikipedia.org/w/api.php',dict(action='query',prop='revisions',rvprop='content',rvslots='main',redirects=1,format='json',formatversion=2,titles='Template:'+tpl))['query']['pages'][0]
      if 'revisions' not in t: continue
      t=re.sub(r'<!--.*?-->','',t['revisions'][0]['slots']['main']['content'],flags=re.S)
      w=w.replace(call,re.sub(r'\s*\}\}\s*(?=\{\{)','}}\n',t.replace('{{{format|navbox}}}','table')))
    g=re.search(r'(?m)^\s*\|\s*(?:ground|stadium)\s*=\s*\[\[(?:[^|\]]*\|)?([^\]]*)',w);k=re.search(r'(?m)^\s*\|\s*capacity\s*=\s*([\d.,]+)',w)
    stadiums[p['title']]=[g.group(1) if g else p['title'],int(re.sub(r'\D','',k.group(1))) if k else 10000]
    i=re.search(r'(?im)^=+\s*(current (first.team )?(squad|roster)|players|first.team squad)\s*=+',w).start()
    L=[];sec='main'
    for ln in w[i:].split('\n')[1:]:
      if re.match(r'^==[^=]',ln): 
        if L: break
        continue
      h=re.match(r'^===+\s*(.*?)\s*=+\s*$',ln)
      if h: sec=h.group(1);continue
      for m in re.finditer(r'\{\{\s*(?:fs player|football squad player|fs2 player)\s*\|((?:[^{}\[\]]|\[\[.*?\]\]|\{\{.*?\}\})*)\}\}',ln,re.I):
        f={};b=re.sub(r'\[\[(.*?)\]\]',lambda x:'[['+x.group(1).replace('|','\x01')+']]',m.group(1));b=re.sub(r'\{\{(.*?)\}\}','',b)
        for a in b.split('|'):
          if '=' in a: k,v=a.split('=',1);f[k.strip().lower()]=v.strip().replace('\x01','|')
        if 'last' in f: n=(f.get('first','')+' '+f['last']).strip();f['name']=f"[[{f.get('link') or n}|{n}]]"
        n=f.get('name','');l=re.match(r'\[\[([^|\]]+)(?:\|([^\]]*))?\]\]',n)
        if n: L.append(dict(sec=sec,no=f.get('no'),nat=f.get('nat'),pos=f.get('pos'),name=re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]|'''?",r'\1',n),link=l and l.group(1),other=f.get('other','')))
    if not L:
      # A plain table: number, position, country and name
      for no,pos,nat,n in re.findall(r'\|(\d+)\n\|(GK|DF|MF|FW)\n\|\{\{(\w{3})\}\}\n\|[^|\n]*\|(.+)',w[i:]):
        l=re.match(r'\[\[([^|\]]+)',n);n=re.sub(r'\s*\(.*','',re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]',r'\1',n)).strip()
        L.append(dict(sec=sec,no=no,nat=nat,pos=pos,name=n,link=l and l.group(1),other=''))
    sq[p['title']]=L
    print(p['title'],dict(collections.Counter(x['sec'] for x in L)))
  t=sorted({x['link'] for L in sq.values() for x in L if x['link']});print('links',len(t))
  q={}
  for i in range(0,len(t),50):
    r=post('https://en.wikipedia.org/w/api.php',dict(action='query',prop='pageprops',ppprop='wikibase_item',redirects=1,format='json',formatversion=2,titles='|'.join(t[i:i+50])))['query']
    al={}
    for k in ('normalized','redirects'):
      for a in r.get(k,[]): al[a['from']]=a['to']
    g={p['title']:p.get('pageprops',{}).get('wikibase_item') for p in r['pages']}
    for x in t[i:i+50]:
      y=x
      for _ in range(3): y=al.get(y,y)
      q[x]=g.get(y)
    time.sleep(2)
  ids=sorted({v for v in q.values() if v});E={}
  for i in range(0,len(ids),50):
    r=post('https://www.wikidata.org/w/api.php',dict(action='wbgetentities',props='claims',format='json',ids='|'.join(ids[i:i+50])))
    for k,e in r['entities'].items():
      c=e.get('claims',{});val=lambda P:[s['mainsnak']['datavalue']['value'] for s in c.get(P,[]) if 'datavalue' in s['mainsnak']]
      E[k]=dict(dob=[x['time'][1:11] for x in val('P569')],human=[x['id'] for x in val('P31')],tm=val('P2446'))
    time.sleep(2)
  for a in alias:
    b=alias[a];b=alias.get(b,b)
    if b in sq: sq[a],stadiums[a]=sq[b],stadiums[b]
  json.dump(dict(stadiums=stadiums,squads=sq,q=q,ent=E),open(f'{OUT}/{name}.json','w'),ensure_ascii=False)
  A=[x for L in sq.values() for x in L];ok=[x for x in A if x['link'] and E.get(q.get(x['link']),{}).get('dob')]
  print('jogadores',len(A),'com link',sum(bool(x['link']) for x in A),'nasc',len(ok),'tmid',sum(bool(E[q[x['link']]]['tm']) for x in ok))
for name,pages in (('serieb',T),('guests',GUESTS),('guests2',GUESTS2),('guests3',GUESTS3)):
  if not os.path.exists(f'{OUT}/{name}.json'): squads(name,pages)
