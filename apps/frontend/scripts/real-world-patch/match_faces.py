"""One-off: finds which players of the new base have a photo of the previous one, in public/faces.

Usage: python3 match_faces.py <previous database.json> <new database.json> <faces dir> <output.json>
The previous base is 3 or 4 years older, which tells namesakes apart.
"""
import collections, json, os, re, sys, unicodedata
old, new = (json.load(open(path)) for path in sys.argv[1:3])
have = {f[5:-4] for f in os.listdir(sys.argv[3]) if re.fullmatch(r'face_\d+\.png', f)}
def plain(s):
  s = unicodedata.normalize('NFD', s.translate(str.maketrans('øØłŁđĐıßæ', 'oOlLdDisa')))
  s = ''.join(x for x in s if not unicodedata.combining(x)).lower()
  return re.sub(r'[^a-z ]', '', s.replace('-', ' ')).strip()
def sector(p):
  code = p['positions'][0]['code']
  return 0 if code == 'GK' else 1 if code in ('CB', 'LB', 'RB', 'LWB', 'RWB') else 2
people = [p for p in old['players'] if p['id'][3:] in have]
by_name, by_last = collections.defaultdict(list), collections.defaultdict(list)
for p in people:
  by_name[plain(p['name'])].append(p)
  by_last[plain(p['name']).split(' ')[-1]].append(p)
def fits(p, o):
  return p['nationality'] == o['nationality'] and p['age'] - o['age'] in (3, 4) and (sector(p) == 0) == (sector(o) == 0)
found, how = {}, collections.Counter()
for p in new['players']:
  name = plain(p['name'])
  same = [o for o in by_name[name] if fits(p, o)]
  near = [o for o in same if o['clubId'] == p['clubId']]
  rare = ' ' in name or len(by_name[name]) == 1
  if len(near) == 1: pick, kind = near[0], 'name and club'
  elif len(same) == 1 and rare and (' ' in name or sector(p) == sector(same[0])): pick, kind = same[0], 'name'
  else:
    # Known by another form of the name, but still at the club
    words = set(name.split(' '))
    def alike(o):
      other = plain(o['name'])
      return words <= set(other.split(' ')) or set(other.split(' ')) <= words or name[:3] == other[:3]
    last = [o for o in by_last[name.split(' ')[-1]] if fits(p, o) and alike(o) and o['clubId'] == p['clubId'] and sector(o) == sector(p)]
    if len(last) != 1 or len(name.split(' ')[-1]) < 4 or same: continue
    pick, kind = last[0], 'surname and club'
  found[p['id']] = pick['id'][3:]; how[kind] += 1
twice = {k for k, n in collections.Counter(found.values()).items() if n > 1}
found = {k: v for k, v in found.items() if v not in twice}
json.dump(found, open(sys.argv[4], 'w'), indent=0, sort_keys=True)
names = {p['id']: p for p in new['players']}; olds = {p['id'][3:]: p for p in people}
print(len(found), dict(how), 'dropped', len(twice))
print([(names[k]['name'], olds[v]['name'], names[k]['clubId']) for k, v in found.items() if plain(names[k]['name']) != plain(olds[v]['name'])][:25])
