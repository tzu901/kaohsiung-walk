"""Create a compact initial atlas and spatially addressed original JPEG packs."""
import io,json,hashlib
from pathlib import Path
from PIL import Image
base=Path('app/public')
folder=base/'tiles'
folder.mkdir(exist_ok=True)
meta=json.loads((base/'lod1.json').read_text('utf8'))
scene=json.loads((base/'scene.json').read_text('utf8'))
bundle=(base/'lod1.bin').read_bytes()
packs={}
entries={}
low=io.BytesIO()
for b in meta['buildings']:
    x,z=scene['buildings'][b['i']][1][0][0]
    key=f'{int(x//60)}_{int(z//60)}'
    for name in b['meshes']:
        if name in entries:continue
        a,end=meta['offsets'][name]
        data=bundle[a:end]
        image=Image.open(io.BytesIO(data)).convert('RGB').resize((128,64),Image.Resampling.LANCZOS)
        start=low.tell()
        image.save(low,'JPEG',quality=84)
        pack=packs.setdefault(key,bytearray())
        entries[name]=[start,low.tell(),key,len(pack),len(pack)+len(data)]
        pack.extend(data)
for name,(a,b,key,u,v) in entries.items():
    assert packs[key][u:v]==bundle[slice(*meta['offsets'][name])]
for key,data in packs.items():(folder/(key+'.bin')).write_bytes(data)
(folder/'preview.bin').write_bytes(low.getvalue())
(folder/'index.json').write_text(json.dumps(entries,separators=(',',':')),'utf8')
print(len(entries),'images',len(packs),'tiles',low.tell(),'preview bytes',len(bundle),'original bytes')
