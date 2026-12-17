"""Local DINO + SAM wall masks, clipped and mapped back to the KMZ triangles."""
import argparse,io,json
from pathlib import Path
import cv2,torch
import numpy as np
from PIL import Image
from shapely.geometry import Polygon
from shapely import get_parts,make_valid
from shapely.ops import triangulate
from transformers import AutoProcessor,AutoModelForZeroShotObjectDetection,SamProcessor,SamModel

args=argparse.ArgumentParser()
args.add_argument('--building',type=int,default=191)
args.add_argument('--limit',type=int,default=1)
args.add_argument('--models',type=Path,default=Path('output/models'))
args=args.parse_args()
torch.set_num_threads(6)
device='cuda' if torch.cuda.is_available() else 'cpu'
det=args.models/'grounding-dino-tiny'
sam=args.models/'sam-vit-base'
processor=AutoProcessor.from_pretrained(det,local_files_only=True)
model=AutoModelForZeroShotObjectDetection.from_pretrained(det,local_files_only=True).eval().to(device)
segmenter=SamProcessor.from_pretrained(sam,local_files_only=True)
net=SamModel.from_pretrained(sam,local_files_only=True).eval().to(device)
root=Path('app/public')
meta=json.loads((root/'lod1.json').read_text('utf8'))
building=meta['buildings'][args.building]
out=Path('output/analysis')/building['id']
out.mkdir(exist_ok=True,parents=True)
log=[];obj=[]
def project(mask,triangles):
    contours=cv2.findContours(mask.astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)[0]
    xyz=[]
    for contour in contours:
        if cv2.contourArea(contour)<12:continue
        uv=cv2.approxPolyDP(contour,1.4,True).reshape(-1,2)/np.array([mask.shape[1],mask.shape[0]])
        if len(uv)<3:continue
        uv[:,1]=1-uv[:,1]
        footprint=make_valid(Polygon(uv))
        for tri in triangles:
            mat=np.column_stack([tri[:,3:],np.ones(3)])
            if abs(np.linalg.det(mat))<1e-8:continue
            basis=np.linalg.solve(mat,tri[:,:3])
            for part in get_parts(footprint.intersection(Polygon(tri[:,3:]))):
                if part.area<1e-8:continue
                for face in triangulate(part):
                    if part.covers(face):
                        pts=np.column_stack([np.array(face.exterior.coords)[:3],np.ones(3)])@basis
                        xyz.append(pts.tolist())
    return xyz
walls=[]
for name,stream in building['meshes'].items():
    triangles=np.array(stream).reshape(-1,3,5)
    if np.ptp(triangles[:,:,1])<1:continue
    area=np.linalg.norm(np.cross(triangles[:,1,:3]-triangles[:,0,:3],triangles[:,2,:3]-triangles[:,0,:3]),axis=1).sum()
    walls.append((area,name,triangles))
with (root/'lod1.bin').open('rb') as bundle,torch.inference_mode():
    for _,file,triangles in sorted(walls,reverse=True)[:args.limit]:
        a,b=meta['offsets'][file];bundle.seek(a)
        image=Image.open(io.BytesIO(bundle.read(b-a))).convert('RGB')
        inputs=processor(images=image,text='window. balcony. air conditioner. sign. door.',return_tensors='pt').to(device)
        results=processor.post_process_grounded_object_detection(model(**inputs),inputs.input_ids,threshold=.24,text_threshold=.2,target_sizes=[image.size[::-1]])[0]
        boxes=results['boxes'][:20].cpu().tolist()
        print(file,len(boxes),flush=True)
        if not boxes:continue
        data=segmenter(image,input_boxes=[boxes],return_tensors='pt').to(device)
        pred=net(**data,multimask_output=False)
        masks=segmenter.image_processor.post_process_masks(pred.pred_masks.cpu(),data.original_sizes.cpu(),data.reshaped_input_sizes.cpu())[0]
        for i,mask in enumerate(masks):
            faces=project(mask[0].numpy(),triangles)
            if not faces:continue
            label=results['text_labels'][i]
            log.append(dict(texture=file,label=label,score=float(results['scores'][i]),box=boxes[i],triangles=len(faces)))
            obj.append('o '+label.replace(' ','_')+'_'+str(len(log)))
            for face in faces:
                obj.extend('v %.5f %.5f %.5f'%tuple(p) for p in face)
                obj.append('f -3 -2 -1')
(out/'objects.obj').write_text('\n'.join(obj),'utf8')
(out/'detections.json').write_text(json.dumps(log,indent=2),'utf8')
print(len(log),'candidate objects')
