"""Run in the geo environment. Rebuild generated assets only when explicitly requested."""
import argparse,subprocess,sys
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument('--rebuild',action='store_true',help='regenerate the 600 m Kaohsiung pilot from dataset/')
args=parser.parse_args()
root=Path(__file__).resolve().parent
def run(*cmd):subprocess.run(cmd,cwd=root,check=True)
if args.rebuild:
    for script in ['prepare','survey','terrain','villages','paths']:
        run(sys.executable,script+'.py')
    run('node','compress.mjs')
    run(sys.executable,'tiles.py')
run(sys.executable,'audit_scene.py')
run('node','test.mjs')
run('node','pilot.test.mjs')
run('node','node_modules/vite/bin/vite.js','build','app')
