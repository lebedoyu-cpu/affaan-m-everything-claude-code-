"""Packs photographed materials (Poly Haven, CC0): name.webp = evened colour, name_n.webp = slope x, slope y, height."""
import numpy as np,os,sys
from PIL import Image
from scipy.ndimage import gaussian_filter
# usage: textures.py <folder with <asset>_<diff|nor_gl|rough|disp>_<1|2>k.jpg> [names]
S=sys.argv.pop(1).rstrip('/')+'/';D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../textures/')
L=lambda s,m,r,z,c='RGB':np.asarray(Image.open(f'{S}{s}_{m}_{r}k.jpg').convert(c).resize((z,z),Image.LANCZOS)).astype(float)/255
blur=lambda a,r:np.stack([gaussian_filter(a[...,c],r,mode='wrap') for c in range(3)],-1)
# out, source, k of source, size, colour kept, flattening, quality
T=[('road','asphalt_04',2,2048,.35,.8,48),('snow','snow_02',2,2048,.4,.9,62),('grass','leafy_grass',2,2048,.9,.8,34),
   ('slush','asphalt_snow',1,1024,.5,.6,60),('cracks','asphalt_02',1,1024,.35,.5,62),('trod','snow_01',1,1024,.35,.6,72),('earth','park_dirt',1,1024,.8,.7,70),
   ('bark','bark_willow_02',1,1024,.5,.6,70),('panel','granular_concrete',1,1024,.3,.8,52),('paving','concrete_pavement_02',1,1024,.5,.5,62),('pavers','concrete_pavers',1,1024,.5,.6,74)]
for out,src,k,z,keep,ev,q in T:
  if len(sys.argv)>1 and out not in sys.argv[1:]: continue
  a=L(src,'diff',k,z)**2.2; low=blur(a,z/9); a=a/(low**ev*a.mean((0,1))**(1-ev)); g=a.mean(-1,keepdims=True); a=g+(a-g)*keep
  if out=='snow': a=np.where(a<1,1-(1-a)*.55,a) # soot marks would repeat
  if out=='grass': a=a*np.array([.92,1.12,.8])
  a=(a/a.mean()*.5).clip(0,1)**(1/2.2)          # mean of 0.5 in linear light
  h=L(src,'disp',k,z,'L'); h=h-gaussian_filter(h,z/14,mode='wrap'); h=(h/(3.2*h.std()+1e-6)*.5+.5).clip(0,1)
  n=L(src,'nor_gl',k,z); r=L(src,'rough',k,z,'L')
  Image.fromarray((a*255).round().astype('uint8')).save(f'{D}{out}.webp',quality=q,method=6)
  Image.fromarray((np.dstack([n[...,0],n[...,1],h])*255).round().astype('uint8')).save(f'{D}{out}_n.webp',quality=q+10,method=6,use_sharp_yuv=True)
  print(out,os.path.getsize(D+out+'.webp')//1024,os.path.getsize(D+out+'_n.webp')//1024,'rough',r.mean().round(2),r.std().round(2))
