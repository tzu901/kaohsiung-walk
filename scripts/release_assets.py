"""Generate web-only derivatives. Never copy original tile packs into staging."""
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageFilter
import json, sys, hashlib, re

src = Path('app/dist')
out = Path(sys.argv[1])
(out/'tiles').mkdir()
(out/'pilot').mkdir()

def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',',':')), encoding='utf8')

# Keep attribution text and license links without third-party photo query URLs.
credits = (src/'sources.html').read_text('utf8')
credits = re.sub(r'5\s*m\s*DEM', 'DEM', credits)
credits = re.sub(r'視點 DEM 為 5\s*公尺地形網格內插值。', '視點高程由地形網格內插。', credits)
credits = re.sub(r'<a href="https://www[.]mapillary[.]com/[^"]*"[^>]*>(.*?)</a>',r'\1',credits)
if re.search(r'pkey=|access_token=|www[.]mapillary[.]com', credits, re.I):
    raise ValueError('Unexpected external reference')
(out/'sources.html').write_text(credits,encoding='utf8')

# Export only the display fields and camera poses used by the tour.
sites = json.loads((src/'pilot/survey.json').read_bytes())
write_json(out/'pilot/survey.json', [
    {**{key: site[key] for key in ('id','i','street','title','camera')}, 'meshes': bool(site.get('meshes'))}
    for site in sites
])
# The station sign uses normalized UVs. Discard all pixels outside its crop.
with Image.open(src/'pilot/exit2.jpg') as photo:
    sign = Image.new('RGB', (480,640), '#666666')
    sign.paste(photo.convert('RGB').resize(sign.size).crop((26,80,112,515)), (26,80))
    sign.save(out/'pilot/exit2.jpg', quality=80)
with Image.open(src/'aerial.jpg') as aerial:
    aerial.convert('RGB').resize((1024,1024)).filter(ImageFilter.GaussianBlur(1.3)).save(out/'aerial.jpg',quality=74)

index = json.loads((src/'tiles/index.json').read_bytes())
names = {key:f't{i}' for i,key in enumerate(index)}
packs, rendered, lookup = {}, {}, {}
preview = (src/'tiles/preview.bin').read_bytes()
originals = set()
for key,(a,b,tile,u,v) in index.items():
    if tile not in packs:
        packs[tile] = (src/'tiles'/f'{tile}.bin').read_bytes()
    data = packs[tile][u:v]
    originals.add(hashlib.sha256(data).digest())
    with Image.open(BytesIO(data)) as image:
        small = image.convert('RGB').resize((384,192),Image.Resampling.LANCZOS)
    target = rendered.setdefault(tile,BytesIO())
    start = target.tell()
    small.save(target,'JPEG',quality=78)
    lookup[names[key]] = [a,b,tile,start,target.tell()]
for a,b,tile,u,v in lookup.values():
    for buf in (preview[a:b],rendered[tile].getvalue()[u:v]):
        if hashlib.sha256(buf).digest() in originals:
            raise ValueError('Original texture detected')
for tile,stream in rendered.items():
    (out/'tiles'/f'{tile}.bin').write_bytes(stream.getvalue())
write_json(out/'tiles/index.json',lookup)

# Browser meshes have reduced precision in addition to compression.
meta = json.loads((src/'lod1.json').read_bytes())
buildings = meta['buildings']
for b in buildings:
    b['meshes'] = {
        names[key]: [round(v,1 if i%5<3 else 3) for i,v in enumerate(values)]
        for key,values in b['meshes'].items()
    }
write_json(out/'lod1.json',{'buildings':buildings})
print('Verified derived textures:',len(lookup),'tiles:',len(rendered))
