"""Downloads freely licensed photos of the players that have none, from Wikimedia Commons, and
crops them to the face. Needs opencv-python-headless and pillow.

Usage: python3 fetch_faces.py <new database.json> <faces.json> <work dir> <faces dir>
The face detector (YuNet, from opencv_zoo) goes in <work dir>/yunet.onnx.
Resumes where it stopped. Writes the author and license of each photo to <faces dir>/CREDITS.json.
"""
import collections, concurrent.futures, html, json, os, re, sys, time
import urllib.error, urllib.parse, urllib.request
db, known, work, out = sys.argv[1:5]
os.makedirs(work, exist_ok=True)
HEAD = {'User-Agent': 'eleven-simulation-faces/1.0 (open source football game)'}
def fetch(url, data=None):
  for wait in (5, 15, 40, 60, 120, None):
    try:
      body = urllib.parse.urlencode(data).encode() if data else None
      return urllib.request.urlopen(urllib.request.Request(url, data=body, headers=HEAD), timeout=60).read()
    except urllib.error.HTTPError as e:
      if e.code != 429 or wait is None: raise
      print('asked to wait', e.headers.get('Retry-After'), url[:60], flush=True)
      time.sleep(max(wait, int(e.headers.get('Retry-After') or 0)))
def cached(name, make):
  path = f'{work}/{name}.json'
  if not os.path.exists(path):
    value = make()
    json.dump(value, open(path, 'w'), ensure_ascii=False)
  return json.load(open(path))
faces = json.load(open(known))
ids = [p['id'][3:] for p in json.load(open(db))['players'] if p['id'].startswith('tm_') and p['id'] not in faces]
def find_files():
  files = {}
  for i in range(0, len(ids), 400):
    values = ' '.join(f'"{x}"' for x in ids[i:i + 400])
    query = f'SELECT ?t ?i WHERE {{ VALUES ?t {{{values}}} ?p wdt:P2446 ?t; wdt:P18 ?i . }}'
    for row in json.loads(fetch('https://query.wikidata.org/sparql', dict(query=query, format='json')))['results']['bindings']:
      files.setdefault(row['t']['value'], urllib.parse.unquote(row['i']['value'].split('/')[-1]))
    time.sleep(1)
  return files
def find_info():
  info, titles = {}, sorted(set(files.values()))
  for i in range(0, len(titles), 50):
    pages = json.loads(fetch('https://commons.wikimedia.org/w/api.php', dict(
      action='query', prop='imageinfo', iiprop='url|extmetadata', iiurlwidth=500, format='json', formatversion=2,
      iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl', titles='|'.join('File:' + t for t in titles[i:i + 50]))))['query']
    names = {n['to']: n['from'] for n in pages.get('normalized', [])}
    for page in pages['pages']:
      if 'imageinfo' not in page: continue
      image, meta = page['imageinfo'][0], page['imageinfo'][0].get('extmetadata', {})
      text = lambda k: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', meta.get(k, {}).get('value', '')))).strip()
      info[names.get(page['title'], page['title'])[5:]] = dict(
        thumb=image.get('thumburl') or image['url'], source=image['descriptionurl'], author=text('Artist')[:120],
        license=text('LicenseShortName'), licenseUrl=text('LicenseUrl'))
    print('info', len(info), flush=True)
    time.sleep(1)
  return info
files = cached('files', find_files)
info = cached('info', find_info)
print(len(files), 'photos', collections.Counter(re.sub(r'[\d.]+.*', '', i['license']).strip() for i in info.values()).most_common(8), flush=True)
def download(player):
  path, item = f'{work}/{player}.img', info.get(files[player])
  if item and not os.path.exists(path):
    data = fetch(item['thumb'])
    open(path + '.part', 'wb').write(data)
    os.replace(path + '.part', path)
    time.sleep(1.5) # One at a time: Wikimedia blocks bursts for ten minutes
failed = []
def attempt(player):
  try: download(player)
  except Exception as e: failed.append((player, str(e)))
with concurrent.futures.ThreadPoolExecutor(1) as pool: list(pool.map(attempt, files))
print('failed downloads', len(failed), failed[:3], flush=True)

# Crop: the face, with some room around it, in a 200 px square. Photos where no single clear face
# is found are left out, since they could show somebody else.
import cv2
detector = cv2.FaceDetectorYN.create(f'{work}/yunet.onnx', '', (320, 320), 0.8)
credits, skipped = {}, collections.Counter()
for player, title in files.items():
  image = cv2.imread(f'{work}/{player}.img') if os.path.exists(f'{work}/{player}.img') else None
  if image is None: skipped['no file'] += 1; continue
  h, w = image.shape[:2]
  detector.setInputSize((w, h))
  _, found = detector.detect(image)
  found = sorted(found if found is not None else [], key=lambda f: -f[2] * f[3])
  if not found: skipped['no face'] += 1; continue
  x, y, fw, fh = found[0][:4]
  if fh < 48: skipped['too small'] += 1; continue
  if len(found) > 1 and found[1][2] * found[1][3] > 0.5 * fw * fh: skipped['several faces'] += 1; continue
  side = int(min(fh * 1.9, w, h))
  left = int(min(max(0, x + fw / 2 - side / 2), w - side)); top = int(min(max(0, y + fh * 0.47 - side / 2), h - side))
  crop = cv2.resize(image[top:top + side, left:left + side], (200, 200), interpolation=cv2.INTER_AREA if side > 200 else cv2.INTER_CUBIC)
  cv2.imwrite(f'{out}/tm_{player}.jpg', crop, [cv2.IMWRITE_JPEG_QUALITY, 82])
  item = info[title]
  credits[f'tm_{player}'] = dict(source=item['source'], author=item['author'], license=item['license'], licenseUrl=item['licenseUrl'])
json.dump(credits, open(f'{out}/CREDITS.json', 'w'), ensure_ascii=False, indent=0, sort_keys=True)
print('photos', len(credits), dict(skipped))
