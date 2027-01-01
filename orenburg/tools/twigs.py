"""Branch cards from photographed leaves and bark (Poly Haven, CC0): left half summer, right half winter."""
# usage: twigs.py <folder with the leaf picture of island_tree_01 and bark_willow_02_diff_1k.jpg>
import numpy as np,math,random,os,sys
from PIL import Image,ImageDraw,ImageFilter,ImageChops
Z=1024;K=2;R=random.Random(4)
lv=Image.open(sys.argv[1]+'/island_tree_01_leaves_diff_1k.jpg').convert('RGB'); a=np.asarray(lv).astype(int)
mask=Image.fromarray(((a.sum(-1)>70)*255).astype('uint8')).filter(ImageFilter.MinFilter(3))
import scipy.ndimage as nd
lab,n=nd.label(np.asarray(mask)>0); cut=[]
for i,s in enumerate(nd.find_objects(lab)):
  m=(lab[s]==i+1)
  if m.sum()<4000: continue
  al=Image.fromarray((m*255).astype('uint8')); im=lv.crop((s[1].start,s[0].start,s[1].stop,s[0].stop)).copy(); im.putalpha(al); cut.append(im)
print(len(cut),[c.size for c in cut])
bark=np.asarray(Image.open(sys.argv[1]+'/bark_willow_02_diff_1k.jpg').convert('RGB')).astype(float)
W=Z*K; twigs=[]
def grow(x,y,ang,l,w,lev):
  n=6;pts=[(x,y)];
  for i in range(n):
    ang+=R.uniform(-.13,.13)+(.02 if ang<math.pi/2 else -.02); x+=math.cos(ang)*l/n; y-=math.sin(ang)*l/n; pts.append((x,y))
    if lev<3 and i>0:
      for sd in ([-1,1] if lev<1 else [R.choice([-1,1])]):
        if R.random()<(.95,.85,.7)[lev]: grow(x,y,ang+sd*R.uniform(.45,.95),l*R.uniform(.36,.6)*(1-.06*i),w*.55,lev+1)
  twigs.append((pts,w,lev))
grow(W*.5,W*.995,math.pi/2,W*.72,15*K/2,0)
for k in(-1,1): grow(W*.5,W*.93,math.pi/2+k*.62,W*.5,11*K/2,0)
def wood(frost):
  im=Image.new('RGB',(W,W)); al=Image.new('L',(W,W)); d=ImageDraw.Draw(al); tone=np.zeros((W,W)); t=Image.new('L',(W,W)); td=ImageDraw.Draw(t)
  for pts,w,lev in sorted(twigs,key=lambda q:-q[2]):
    for i in range(len(pts)-1):
      q=max(w*(1-.09*i),2.6); d.line([pts[i],pts[i+1]],fill=255,width=round(q)); d.ellipse([pts[i][0]-q/2,pts[i][1]-q/2,pts[i][0]+q/2,pts[i][1]+q/2],fill=255)
      td.line([pts[i],pts[i+1]],fill=120,width=round(q)); td.line([(pts[i][0]-q*.18,pts[i][1]-q*.15),(pts[i+1][0]-q*.18,pts[i+1][1]-q*.15)],fill=235,width=max(1,round(q*.5)))
  tex=np.tile(bark,(W//1024+1,W//1024+1,1))[:W,:W]; tex=np.roll(tex,7,1)
  c=tex/130*(np.asarray(t)[...,None]/190.)*np.array([118,104,94.])
  return c,al
c,al=wood(False)
summer=Image.fromarray(c.clip(0,255).astype('uint8')); summer.putalpha(al)
spots=[(p,i,t) for t in twigs if t[2]>=1 for i,p in enumerate(t[0]) if i>1]; R.shuffle(spots); print(len(spots))
spots=spots[:2600]
for k,(p,i,t) in enumerate(spots):
  f=k/len(spots); lf=R.choice(cut); s=R.uniform(44,74)*K/2; z=(max(4,int(lf.width*s/lf.height*1.15)),int(s)); q=lf.resize(z,Image.LANCZOS)
  q=q.resize((max(3,int(z[0]*R.uniform(.5,1))),z[1])).rotate(R.uniform(-150,150) if R.random()<.6 else R.uniform(-60,60)+180,expand=True,resample=Image.BICUBIC)
  arr=np.asarray(q).astype(float); light=(.42+.62*f)*R.uniform(.85,1.15)*(1.12-.3*p[1]/W); arr[...,:3]*=light*np.array([R.uniform(.8,1.0),1.,R.uniform(.75,1.)]); q=Image.fromarray(arr.clip(0,255).astype('uint8'),'RGBA')
  summer.alpha_composite(q,(int(min(max(p[0]-q.width/2,0),W-q.width)),int(min(max(p[1]-q.height/2,0),W-q.height))))
# winter: rime on the upper side, needles all over the thin twigs
c,al=wood(True); rime=Image.new('L',(W,W)); d=ImageDraw.Draw(rime)
for pts,w,lev in twigs:
  for i in range(len(pts)-1):
    (x0,y0),(x1,y1)=pts[i],pts[i+1]; q=max(w*(1-.09*i),2.4); up=q*.35
    d.line([(x0,y0-up),(x1,y1-up)],fill=R.randint(185,240),width=max(2,round(q*.55+1.2)))
    l=math.hypot(x1-x0,y1-y0)
    for _ in range(int(l*(.16 if lev<1 else .62))):
      u=R.random();x=x0+(x1-x0)*u;y=y0+(y1-y0)*u;g=R.uniform(0,6.28);r=R.uniform(3,9+lev*2.2)*K/2; d.line([(x,y),(x+math.cos(g)*r,y+math.sin(g)*r-1)],fill=R.randint(150,255),width=1 if R.random()<.5 else 2)
r=np.asarray(rime.filter(ImageFilter.GaussianBlur(.6))).astype(float)/255; sh=nd.gaussian_filter(r,9)
col=np.array([236,242,250.])*(.66+.5*np.clip(r*1.1-sh*.35,0,1))[...,None]; m=np.clip(r*1.5,0,1)[...,None]
win=Image.fromarray((c*.8*(1-m)+col*m).clip(0,255).astype('uint8')); win.putalpha(ImageChops.lighter(al,Image.fromarray((np.clip(r*1.35,0,1)*255).astype('uint8'))))
def bleed(im): # colour under transparent pixels
  a=np.asarray(im.resize((Z,Z),Image.LANCZOS)).astype(float); al=a[...,3:]/255; rgb=a[...,:3]*al; w=al.copy(); 
  out=rgb/np.maximum(w,1e-3); 
  for s in(2,6,20,60): 
    b=np.dstack([nd.gaussian_filter(rgb[...,i],s) for i in range(3)])/np.maximum(nd.gaussian_filter(w[...,0],s),1e-4)[...,None]; out=np.where((w>.03),out,b) if s==2 else np.where(np.isfinite(out)&((out.sum(-1,keepdims=True)>12)),out,b)
  return np.dstack([out.clip(0,255),a[...,3]]).astype('uint8')
o=np.hstack([bleed(summer),bleed(win)]); Image.fromarray(o,'RGBA').save(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../textures/twigs.webp'),quality=66,alpha_quality=55,method=6)
