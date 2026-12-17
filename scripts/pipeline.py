"""Run in the geo environment. Rebuild generated assets only when explicitly requested."""
import argparse,subprocess,sys
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument('--rebuild',action='store_true',help='regenerate the 600 m Kaohsiung pilot from dataset/')
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
def run(*cmd):subprocess.run(cmd,cwd=root,check=True)
if args.rebuild:
    for script in ['prepare','survey','terrain','villages','paths']:
        run(sys.executable,'scripts/'+script+'.py')
    run('node','scripts/compress.mjs')
    run(sys.executable,'scripts/tiles.py')
run(sys.executable,'scripts/audit_scene.py')
run('node','tests/scene.test.mjs')
run('node','tests/pilot.test.mjs')
run('node','node_modules/next/dist/bin/next','build','app','--webpack')
