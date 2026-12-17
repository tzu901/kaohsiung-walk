"""Offline car demand scenario, not a measured count for the modeled block."""
from pathlib import Path
import xml.etree.ElementTree as ET
import subprocess,json,os,math,shutil

folder=Path('output/sumo')
folder.mkdir(exist_ok=True,parents=True)
bin=Path(os.environ.get('SUMO_HOME','output/sumo-runtime/sumo'))/'bin'
def run(exe,*args):
    program=shutil.which(exe) or str((bin/(exe+'.exe')).resolve())
    subprocess.run([program,*args],cwd=folder,check=True)
def write(name,root):ET.ElementTree(root).write(folder/name,encoding='utf-8')
paths=json.loads(Path('app/paths.json').read_text('utf8'))
nodes=ET.Element('nodes');edges=ET.Element('edges');routes=ET.Element('routes')
# Kaohsiung Transportation Bureau, March 2025, weekday off-peak 09–17.
# Zhongshan, Wufu–Qingnian. South then north, passenger cars per hour.
counts=[745,695]
for i,(path,rate) in enumerate(zip(paths['lanes'],counts)):
    length=sum(math.dist(a,b) for a,b in zip(path,path[1:]))
    for j,x in enumerate([0,length]):
        ET.SubElement(nodes,'node',id=f'n{i}_{j}',x=str(x),y=str(i*50),type='priority')
    ET.SubElement(edges,'edge',{'id':f'e{i}','from':f'n{i}_0','to':f'n{i}_1','speed':'13.89','numLanes':'1'})
    ET.SubElement(routes,'flow',id=f'f{i}',begin='0',end='210',vehsPerHour=str(rate),departSpeed='max',**{'from':f'e{i}','to':f'e{i}'})
write('axis.nod.xml',nodes);write('axis.edg.xml',edges);write('flow.rou.xml',routes)
run('netconvert','-n','axis.nod.xml','-e','axis.edg.xml','-o','axis.net.xml')
run('sumo','-n','axis.net.xml','-r','flow.rou.xml','--seed','42','--no-step-log','--step-length','0.5','--end','210','--fcd-output','flow.xml')
frames=[]
for tick in ET.parse(folder/'flow.xml').getroot().findall('timestep'):
    if float(tick.get('time'))<30:continue
    frames.append([[int(v.get('id')[1]),float(v.get('pos')),v.get('id')] for v in tick.findall('vehicle')])
assert len(frames)==360 and all(frames)
Path('app/sumo.json').write_text(json.dumps(frames,separators=(',',':')),'utf8')
print(len(frames),'steps, peak',max(map(len,frames)))
