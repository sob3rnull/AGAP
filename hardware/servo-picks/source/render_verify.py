from pathlib import Path
exec((Path(__file__).parent/'build_design.py').read_text().split('print(json.dumps(report')[0])
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
from matplotlib.patches import Rectangle,Circle,Arc
fig=plt.figure(figsize=(15,10),facecolor='#f5f7fa')
ax=fig.add_subplot(111,projection='3d',facecolor='#f5f7fa')
tri=[];colors=[]
for n,t in scene.items():
 color=np.array(t.visual.face_colors[0])/255
 brightness=.55+.45*np.clip(t.face_normals@np.array([.3,-.4,.866]),0,1)
 cols=np.tile(color,(len(t.faces),1));cols[:,:3]*=brightness[:,None]
 tri.extend(t.triangles);colors.extend(cols)
ax.add_collection3d(Poly3DCollection(tri,facecolors=colors,edgecolors='none'))
for x in [-25,-15,-5,5,15,25]:ax.plot([x,x],[-65,65],[-2,-2],color='#cf6c43',linewidth=1)
ax.set(xlim=(-120,120),ylim=(-65,65),zlim=(-25,50),xlabel='Across strings (mm)',ylabel='Along strings (mm)',zlabel='Height (mm)')
ax.set_box_aspect([240,130,75]);ax.view_init(35,-60)
ax.set_title('AutoStrummer | six independent servo pods\nPrototype v1 - grey: original clamp, teal: new prints, dark: servo envelopes',fontsize=14,pad=20)
fig.tight_layout();fig.savefig(OUT/'assembly_overview.png',dpi=140);plt.close(fig)
fig=plt.figure(figsize=(11,10),facecolor='#f5f7fa');ax=fig.add_subplot(111,projection='3d',facecolor='#f5f7fa')
tri=[];colors=[]
for n,t in scene.items():
 if not n.startswith('G3_'):continue
 color=np.array(t.visual.face_colors[0])/255
 brightness=.55+.45*np.clip(t.face_normals@np.array([.3,-.4,.866]),0,1)
 cols=np.tile(color,(len(t.faces),1));cols[:,:3]*=brightness[:,None]
 tri.extend(t.triangles);colors.extend(cols)
ax.add_collection3d(Poly3DCollection(tri,facecolors=colors,edgecolors='none'))
ax.plot([5,5],[-2,58],[-2,-2],color='#b45124',linewidth=2)
ax.set(xlim=(-8,18),ylim=(0,56),zlim=(-5,48),xlabel='Across string',ylabel='Along string',zlabel='Height')
ax.set_box_aspect([26,56,53]);ax.view_init(22,-65);ax.set_title('One removable servo pod\nStock horn + slotted arm + replaceable flexible pick',pad=20)
fig.tight_layout();fig.savefig(OUT/'single_pod_detail.png',dpi=140);plt.close(fig)
fig,ax=plt.subplots(figsize=(12,10),facecolor='#f5f7fa');ax.set_facecolor('#f5f7fa')
ax.add_patch(Rectangle((-57,-56),114,112,facecolor='#cce6ed',edgecolor='#24677b',lw=2))
ax.add_patch(Rectangle((-36,-12),72,24,facecolor='#f5f7fa',edgecolor='#24677b'))
for x,label in zip([-25,-15,-5,5,15,25],['E6','A5','D4','G3','B2','e1']):
 ax.plot([x,x],[-62,62],color='#a34d26',lw=1);ax.text(x,64,label,ha='center',weight='bold')
for x,y,label in positions:
 ax.add_patch(Rectangle((x-9,y-21),18,42,facecolor='#57a1b3',edgecolor='#24677b'))
 ax.add_patch(Rectangle((x-6.1,y-11.25),12.2,22.5,facecolor='#33455b'))
 for dy in [-17,17]:ax.add_patch(Circle((x,y+dy),1.65,color='white'))
 ax.text(x,y,label,ha='center',va='center',color='white',weight='bold')
 sy=1 if y>0 else -1
 ax.add_patch(Rectangle((x-4,sy*8.15-1.5),8,3,facecolor='#ed9d3f'))
for sign in [-1,1]:
 ax.add_patch(Rectangle((48 if sign>0 else -114,-21),66,42,facecolor='#99bfc9',edgecolor='#24677b',alpha=.65))
 for x,y in [(sign*110.5,0),(sign*67.595,17),(sign*67.595,-17)]:ax.add_patch(Circle((x,y),1.15,color='#33455b'))
 for y in [-16,16]:ax.add_patch(Circle((sign*52,y),1.65,color='white',ec='#33455b'))
for x in [-46,46]:
 for y in [-48,48]:ax.add_patch(Circle((x,y),2.2,facecolor='white',edgecolor='#33455b'))
ax.annotate('Nominal 10 mm string spacing\n50 mm outside-string span',xy=(0,60),xytext=(-105,76),arrowprops=dict(arrowstyle='->'),fontsize=10)
ax.text(0,-78,'Mount slots: +/-1.5 mm across strings per pod\nDeck 114 x 112 x 5 mm | Full adapter span 228 mm\nStrings run vertically in this view. Servo shafts face the central opening.',ha='center',fontsize=11)
ax.set(xlim=(-122,122),ylim=(-87,90),xlabel='X (mm)',ylabel='Y (mm)',title='Top view - staggered 3 + 3, alternate strings in each bank')
ax.set_aspect('equal');ax.grid(alpha=.15);fig.tight_layout();fig.savefig(OUT/'layout_and_dimensions.png',dpi=150);plt.close(fig)

# Pairwise solid intersection checks at nominal assembly positions. Original
# clamp overlaps reflect source spring/slide positions; check new fixed pieces.
checks=[]
fixed=['central_deck','LH_adapter','RH_adapter']+[n for n in scene if n.endswith('_pod') or n.endswith('_servo_envelope')]
bad=[]
for i,n in enumerate(fixed):
 for o in fixed[i+1:]:
  if np.any(np.minimum(scene[n].bounds[1],scene[o].bounds[1])-np.maximum(scene[n].bounds[0],scene[o].bounds[0])<1e-5):continue
  vol=(mf(scene[n])^mf(scene[o])).volume()
  if vol>.01:bad.append([n,o,round(vol,5)])
checks.append(dict(test='Fixed solids excluding stock horns and original moving clamps',intersections_over_0_01_mm3=bad))
# Sample moving arms/caps/picks +/-8 degrees against deck, pod and servo bodies.
sweep_bad=[]
for x,y,label in positions:
 for deg in np.linspace(-8,8,17):
  rot=trimesh.transformations.rotation_matrix(np.deg2rad(deg),[0,1,0],point=[x,0,34.4])
  for suffix in ['arm','cap','pick_example']:
   t=scene[label+'_'+suffix].copy();t.apply_transform(rot)
   for o in fixed:
    if np.any(np.minimum(t.bounds[1],scene[o].bounds[1])-np.maximum(t.bounds[0],scene[o].bounds[0])<1e-5):continue
    v=(mf(t)^mf(scene[o])).volume()
    if v>.01:sweep_bad.append([label,suffix,float(deg),o,round(v,4)])
checks.append(dict(test='17 sweep samples per pick, -8 to +8 degrees, nominal positioning',intersections_over_0_01_mm3=sweep_bad))
checks.append(dict(test='Conservative same-row opposing arm sweeps at nominal 20 mm pitch',minimum_bound_gap_mm=round(20-2*(31*np.sin(np.deg2rad(8))+4*np.cos(np.deg2rad(8))),3)))
checks.append(dict(test='Flexible tip clearance to next string at +/-8 deg',nominal_center_spacing_mm=10,tip_half_width_mm=2,maximum_tip_edge_x_mm=round(37*np.sin(np.deg2rad(8))+2*np.cos(np.deg2rad(8)),3)))
(OUT/'reference'/'clearance_checks.json').write_text(json.dumps(checks,indent=2));print(json.dumps(checks,indent=2))
