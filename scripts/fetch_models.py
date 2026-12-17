from pathlib import Path
import requests, concurrent.futures
def fetch(model):
    folder=Path('output/models')/model.split('/')[-1]
    folder.mkdir(exist_ok=True,parents=True)
    meta=requests.get('https://huggingface.co/api/models/'+model,timeout=25).json()
    for entry in meta['siblings']:
        name=entry['rfilename']
        if name not in ['config.json','preprocessor_config.json','processor_config.json','special_tokens_map.json','tokenizer_config.json','tokenizer.json','vocab.txt','model.safetensors']:continue
        file=folder/name
        if file.exists():continue
        print(name,flush=True)
        with requests.get('https://huggingface.co/'+model+'/resolve/'+meta['sha']+'/'+name,timeout=80,stream=True) as r:
            r.raise_for_status()
            with file.with_suffix('.tmp').open('wb') as f:
                for chunk in r.iter_content(1024*256):f.write(chunk)
            file.with_suffix('.tmp').replace(file)
if __name__ == "__main__":
    with concurrent.futures.ThreadPoolExecutor(2) as pool:list(pool.map(fetch,['IDEA-Research/grounding-dino-tiny','facebook/sam-vit-base']))
