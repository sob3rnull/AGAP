"""AutoStrummer six independent servos: reproducible millimetre geometry.
Requires numpy, trimesh, manifold3d, matplotlib. Sources live next to this file
in original_sources when delivered; work/original is used during generation.
"""
import numpy as np,sys,pathlib,json,shutil,hashlib
sys.path.insert(0,str(pathlib.Path('work/pylibs').resolve()))
import trimesh,manifold3d as md
ROOT=pathlib.Path(__file__).resolve().parent
SRC=ROOT/'original_sources'
if not SRC.exists(): SRC=pathlib.Path('work/original/AutoStrummer STLs')
OUT=pathlib.Path('outputs/AutoStrummer_6Servo_Prototype_v1')
if ROOT.name=='source':OUT=ROOT.parent
OUT.mkdir(parents=True,exist_ok=True)
for folder in ['print_parts','retained_originals','reference','source']:(OUT/folder).mkdir(exist_ok=True)
ORIGIN=np.array([188.11638641,454.45401001,89.0799942])
SEG=64
parts={}; scene={}; counts={}; notes={}
def box(lo,hi):return md.Manifold.cube(np.array(hi)-lo).translate(lo)
def cyl(x,y,z,r,h):return md.Manifold.cylinder(h,r,circular_segments=SEG).translate([x,y,z])
def slot(x,y,length,d,z,h,axis='x'):
 a=(length-d)/2
 if axis=='x': return box([x-a,y-d/2,z],[x+a,y+d/2,z+h])+cyl(x-a,y,z,d/2,h)+cyl(x+a,y,z,d/2,h)
 return box([x-d/2,y-a,z],[x+d/2,y+a,z+h])+cyl(x,y-a,z,d/2,h)+cyl(x,y+a,z,d/2,h)
def tm(m):
 a=m.to_mesh();return trimesh.Trimesh(vertices=np.asarray(a.vert_properties)[:,:3],faces=np.asarray(a.tri_verts),process=True)
def mf(t):return md.Manifold(md.Mesh(np.array(t.vertices,np.float32),np.array(t.faces,np.uint32)))
def original(name):
 m=trimesh.load_mesh(SRC/name);v=m.vertices.copy();m.vertices=v[:,[0,2,1]]-ORIGIN;m.invert();return m
def save(name,m,qty=1,note=''):
 t=tm(m) if isinstance(m,md.Manifold) else m.copy()
 t.apply_translation([-t.bounds[0,0],-t.bounds[0,1],-t.bounds[0,2]])
 t.export(OUT/'print_parts'/f'{name}.stl');parts[name]=t;counts[name]=qty;notes[name]=note
 return t
def add_scene(name,m):scene[name]=tm(m) if isinstance(m,md.Manifold) else m.copy()

# New base caps use the six original measured screw axes; stock 4-40 screws
# enter from below into 2.3 mm pilot bores. New screws must have 3-4 mm engagement.
for sign,label in [(-1,'LH'),(1,'RH')]:
 cap=box([48,-21,0],[114,21,4])
 for x,y in [(110.5,0),(67.595,17),(67.595,-17)]:cap-=cyl(x,y,-1,1.15,6)
 # Through-bolted removable deck joint; M3 nuts underneath.
 for y in [-16,16]:cap-=cyl(52,y,-1,1.65,6)
 if sign<0:cap=cap.mirror([1,0,0])
 save(f'01_{label}_base_adapter',cap,note='Flat underside down; retains original base screw axes.')
 add_scene(label+'_adapter',cap)

# 114 x 112 deck. 72 x 24 opening lets the pick arms swing below the deck.
deck=box([-57,-56,4],[57,56,9])-box([-36,-12,3],[36,12,10])
for x in [-52,52]:
 for y in [-16,16]:deck-=cyl(x,y,3,1.65,7)
for x in [-46,46]:
 for y in [-48,48]:deck-=cyl(x,y,3,2.2,7)
# 3+3 pods. Mounting slots permit +/-1.5 mm lateral correction.
positions=[(-25,-32,'E6'),(-5,-32,'D4'),(15,-32,'B2'),(-15,32,'A5'),(5,32,'G3'),(25,32,'e1')]
for x,y,label in positions:
 for dy in [-17,17]:deck-=slot(x,y+dy,6.3,3.3,3,7)
# Small tie holes away from the moving picks.
for x in [-41,41]:
 for y in [-30,30]:deck-=slot(x,y,7,3,3,7,axis='y')
save('02_central_deck',deck,note='Flat underside down; nominal 10 mm string pitch, 50 mm outer span.')
add_scene('central_deck',deck)

# Universal pod: servo rests sideways, output shaft horizontal and toward -Y.
# Socket accommodates 12.2 x 22.5 x 23 mm body, with 0.4/0.55/0.5 clearance.
# Open top and front allow ears, turret, horn and cable; two zip ties secure body.
pod=box([-9,-20,0],[9,21,3])
pod+=box([-9,-12.4,2.9],[-6.5,12.4,32])
pod+=box([6.5,-12.4,2.9],[9,12.4,32])
pod+=box([-9,11.8,2.9],[9,14.2,17])
pod+=box([-6.6,0,2.9],[6.6,11.9,8])
pod-=box([-3,11.2,7.9],[3,14.3,15]) # Rear lead exit; 6 mm printable bridge.
for y in [-17,17]:pod-=cyl(0,y,-1,1.65,5)
# Horizontal tie tunnels through side walls, two levels; printable short bridges.
for x in [-7.75,7.75]:
 for z in [11,16]:pod-=box([x-2,-3,z],[x+2,3,z+3])
save('03_servo_pod',pod,6,'Flat base down; SG90-size horizontal-shaft cradle; retain with two 2.5 mm zip ties.')

# Thin arm fastens to the ORIGINAL servo horn. Never print an assumed spline.
# Local printable XY: x is across strings, y is distance below spline center.
arm=slot(0,13.5,35,8,0,2.5,axis='y')
arm-=cyl(0,0,-1,1.6,5) # Access to stock spline retention screw.
for r in [6,11]:arm-=slot(0,r,3,2.2,-1,5,axis='y')
for r in [20,27]:arm-=slot(0,r,6.2,2.2,-1,5,axis='y')
save('04_adjustable_pick_arm',arm,6,'Flat down; M2 horn attachment at radius 6 and 11; clamp slots provide +/-2 mm depth adjustment.')
cap=slot(0,23.5,15,8,0,2,axis='y')
for r in [20,27]:cap-=cyl(0,r,-1,1.1,4)
save('05_pick_clamp_cap',cap,6,'Flat down; clamp a punched real pick strip using two M2 through-bolts.')
# Fit coupon: a single exact deck mounting lane; can test one pod on a bench.
coupon=box([-12,-25,0],[12,25,5])
for y in [-17,17]:coupon-=slot(0,y,6.3,3.3,-1,7)
save('06_single_pod_test_base',coupon,1,'Optional bench fixture; not installed on guitar.')
# Non-marring foot shoe accepts downward-facing M4 socket/button head.
foot=cyl(0,0,0,7,6)-cyl(0,0,2,4.1,5)
save('07_padded_leveling_foot',foot,4,'Flat down; add 2 mm felt/cork underneath. M4 screw head rests in recess.')
for x in [-46,46]:
 for y in [-48,48]:
  add_scene(f'foot_{x}_{y}',foot.translate([x,y,-17]))
  add_scene(f'level_screw_{x}_{y}',cyl(x,y,-15,2,31)+cyl(x,y,-15,3.5,3))

# Preserve clamp originals and provide normalized, mesh-repaired print copies.
retain=['LH Base.STL','RH Base (has small cuttout for microswitch screw).STL']+[f'Hole Slide {i}.STL' for i in [1,2]]+[f'Hole Clip {i}.STL' for i in range(1,5)]
retained=[]
for name in retain:
 shutil.copy2(SRC/name,OUT/'retained_originals'/name)
 t=original(name)
 if 'Base' in name:
  sign=-1 if name.startswith('LH') else 1
  # Fuse edge-only contacts at the outer screw boss with 0.1 mm overlap.
  a=mf(t)
  web=box([111.2,-3.1,-2],[113.25,3.1,0])
  if sign<0:web=web.mirror([1,0,0])
  a=(a+web)-cyl(sign*110.5,0,-3,1.51,4);t=tm(a)
  add_scene(name,t)
 else:
  # Keep geometry; repeated source exports are explicitly placed in preview.
  if name=='Hole Slide 1.STL':add_scene('RH_slide',t)
  if name=='Hole Slide 2.STL':
   tt=t.copy();tt.apply_transform(trimesh.transformations.rotation_matrix(np.pi,[0,0,1]));add_scene('LH_slide',tt)
  if 'Clip' in name:
   # Original clip 1 is LH rear. Two source clips are byte-identical at RH rear.
   ref=original('Hole Clip 1.STL');i=int(name.split()[-1].split('.')[0]);
   if i in [2,4]:ref.vertices[:,0]*=-1;ref.invert()
   if i in [3,4]:ref.vertices[:,1]*=-1;ref.invert()
   add_scene('clip_'+str(i),ref)
 outname='08_'+name.replace('.STL','').replace(' (has small cuttout for microswitch screw)','')
 save(outname,t,note='Reoriented original. Base outer screw boss edge contacts fused with 0.1 mm overlap; 3.02 mm screw bore restored. Raw originals retained.')
 retained.append(name)

# Scene placeholders are NOT printable, nor exact vendor CAD.
for x,y,label in positions:
 sign=1 if y>0 else -1
 p=pod if sign>0 else pod.rotate([0,0,180])
 add_scene(label+'_pod',p.translate([x,y,9]))
 body=box([-6.1,-11.25,17],[6.1,11.25,40])
 # Output shaft at 5.6 mm below top of case: Z=34.4.
 shaft=cyl(0,0,0,6.1,5).rotate([90,0,0]).translate([0,-11.25,34.4])
 body+=shaft
 body+=box([-6.1,-10.8,12.5],[6.1,-8.8,44.5])
 if sign<0:body=body.rotate([0,0,180])
 add_scene(label+'_servo_envelope',body.translate([x,y,0]))
 horn=box([-2.5,11.25,22.4],[2.5,15.75,37])
 if sign<0:horn=horn.mirror([0,1,0])
 add_scene(label+'_stock_horn_envelope',horn.translate([x,0,0]))
 # Arm y coordinates become distance downward from Z=34.4; stock horn plane
 # near Y=+/-13.75. Printed arm and clamp face toward the center opening.
 a=tm(arm);c=tm(cap)
 for t,offset in [(a,0),(c,3.1)]:
  v=t.vertices.copy();t.vertices=np.column_stack([v[:,0]+x,sign*(11.25-v[:,2]-offset),34.4-v[:,1]])
  trimesh.repair.fix_normals(t)
 add_scene(label+'_arm',a);add_scene(label+'_cap',c)
 # Real flexible pick strip, nominal 0.6 mm thick, 4 mm tip, 1 mm below arm.
 blade=box([-2,8.15,-2.6],[2,8.75,17.4])
 if sign<0:blade=blade.mirror([0,1,0])
 blade=blade.translate([x,0,0])
 add_scene(label+'_pick_example',blade)

report=[]
for name,t in parts.items():
 report.append(dict(part=name,quantity=counts[name],dimensions_mm=np.round(t.extents,3).tolist(),triangles=len(t.faces),watertight=bool(t.is_watertight),positive_volume=bool(t.is_volume),connected_shells=len(t.split(only_watertight=False)),note=notes[name]))
(OUT/'reference'/'mesh_validation.json').write_text(json.dumps(report,indent=2))
(OUT/'reference'/'original_inventory.json').write_text(json.dumps([dict(file=p.name,faces=len(m.faces),bounds=np.round(m.bounds,4).tolist(),watertight=bool(m.is_watertight),retained=p.name in retain,sha256=hashlib.sha256(p.read_bytes()).hexdigest()) for p in SRC.glob('*.STL') for m in [trimesh.load_mesh(p)]],indent=2))
sc=trimesh.Scene()
for name,t in scene.items():
 color=[74,151,174,255]
 if 'servo_envelope' in name:color=[51,69,91,255]
 elif 'arm' in name or 'cap' in name or 'pick' in name:color=[237,157,63,255]
 elif 'Base' in name or 'slide' in name or 'clip' in name or 'level_screw' in name:color=[139,151,162,255]
 t.visual.face_colors=color;sc.add_geometry(t,geom_name=name,node_name=name)
sc.export(OUT/'reference'/'assembly_preview.glb')
trimesh.util.concatenate(list(scene.values())).export(OUT/'reference'/'assembly_reference_DO_NOT_PRINT.stl')
(OUT/'reference'/'assembly_coordinates.json').write_text(json.dumps(dict(units='mm',datum='Original base top Z=0; X across strings, Y along strings',positions=positions,assumed_shaft_z=34.4,assumed_string_plane_z=-2.0,nominal_string_pitch=10),indent=2))
print(json.dumps(report,indent=2))
