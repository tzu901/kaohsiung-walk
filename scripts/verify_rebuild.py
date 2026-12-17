"""Rebuild into a new workspace and verify outputs without replacing pilot files."""
from pathlib import Path
import sys,tempfile,subprocess,os,shutil,hashlib,json
root=Path(__file__).resolve().parents[1]
(root/'output').mkdir(exist_ok=True)
stage=Path(tempfile.mkdtemp(prefix='rebuild-',dir=root/'output'))
print(stage,flush=True)
(stage/'output').mkdir()
(stage/'app').mkdir()
for ext in ('*.js','*.json','*.css','*.mjs'):
    for file in (root/'app').glob(ext):shutil.copy(file,stage/'app')
shutil.copytree(root/'app/app',stage/'app/app')
shutil.copytree(root/'tests',stage/'tests')
for name in ('scripts/compress.mjs','scripts/tiles.py','scripts/audit_scene.py','package.json'):
    shutil.copy(root/name,stage)
for name in ('prepare','survey','detail','terrain','villages','paths'):
    text=(root/'scripts'/(name+'.py')).read_text('utf8')
    text=text.replace("'dataset/","'"+(root/'dataset').as_posix()+"/").replace("'output/S2C_","'"+root.as_posix()+"/output/S2C_")
    (stage/(name+'.py')).write_text(text,'utf8')
os.environ['BASISU']=str(root/'node_modules/basisu/bin/win/x64/basisu.exe')
for script in ('prepare','survey','terrain','villages','paths'):
    subprocess.run([sys.executable,script+'.py'],cwd=stage,check=True)
for file in ('indigo.jpg','exit2.jpg'):shutil.copy(root/'app/public/pilot'/file,stage/'app/public/pilot')
for cmd in [['node','compress.mjs'],[sys.executable,'tiles.py'],['node','tests/scene.test.mjs'],['node','tests/pilot.test.mjs'],['node',root/'node_modules/next/dist/bin/next','build','app','--webpack']]:
    subprocess.run(cmd,cwd=stage,check=True)
def sha(file):return hashlib.sha256(file.read_bytes()).hexdigest()
diff={}
for file in (stage/'app/public').rglob('*'):
    if file.is_file():
        ref=root/file.relative_to(stage)
        if ref.exists() and sha(ref)!=sha(file):diff[str(file.relative_to(stage))]=[sha(ref),sha(file)]
print('differing assets',len(diff))
(stage/'diff.json').write_text(json.dumps(diff,indent=2),'utf8')
