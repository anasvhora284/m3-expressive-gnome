# Fits a cubic-bezier + duration to each M3 spring (minimax error over the settle time).
# Output goes into extension/lib/spring.js SCHEMES. Run: python3 tools/fit-springs.py
import math, random, json
SPR = {'expressive': {'fastSpatial':(0.6,800),'spatial':(0.8,380),'slowSpatial':(0.8,200)},
       'standard': {'fastSpatial':(0.9,1400),'spatial':(0.9,700),'slowSpatial':(0.9,300)},
       'effects': {'fastEffects':(1,3800),'effects':(1,1600),'slowEffects':(1,800)}}
def pos(z,k,t):
    w0=math.sqrt(k)
    if z<1:
        wd=w0*math.sqrt(1-z*z); return 1-math.exp(-z*w0*t)*(math.cos(wd*t)+(z*w0/wd)*math.sin(wd*t))
    return 1-math.exp(-w0*t)*(1+w0*t)
def settle(z,k,eps):
    t=0
    while True:
        if all(abs(1-pos(z,k,t+d/1000))<=eps for d in range(0,200,2)): return t
        t+=0.001
def bez(x1,y1,x2,y2,x):
    lo,hi=0.0,1.0
    for _ in range(40):
        s=(lo+hi)/2; xs=3*(1-s)**2*s*x1+3*(1-s)*s*s*x2+s**3
        if xs<x: lo=s
        else: hi=s
    s=(lo+hi)/2; return 3*(1-s)**2*s*y1+3*(1-s)*s*s*y2+s**3
def err(p,z,k,Tend):
    x1,y1,x2,y2,T=p
    if not(0<=x1<=1 and 0<=x2<=1 and T>0.02): return 9
    e=0
    for i in range(120):
        t=Tend*i/119
        b=bez(x1,y1,x2,y2,min(1,t/T))
        e=max(e,abs(pos(z,k,t)-b))
    return e
def nm(f,x0,steps=600):
    n=len(x0); pts=[x0]+[[x0[j]+(0.15 if j==i else 0)*(1 if i<4 else x0[4]) for j in range(n)] for i in range(n)]
    vals=[f(p) for p in pts]
    for _ in range(steps):
        o=sorted(range(n+1),key=lambda i:vals[i]); pts=[pts[i] for i in o]; vals=[vals[i] for i in o]
        c=[sum(p[j] for p in pts[:-1])/n for j in range(n)]
        r=[c[j]+(c[j]-pts[-1][j]) for j in range(n)]; fr=f(r)
        if fr<vals[0]:
            e=[c[j]+2*(c[j]-pts[-1][j]) for j in range(n)]; fe=f(e)
            pts[-1],vals[-1]=(e,fe) if fe<fr else (r,fr)
        elif fr<vals[-2]: pts[-1],vals[-1]=r,fr
        else:
            k_=[c[j]+0.5*(pts[-1][j]-c[j]) for j in range(n)]; fk=f(k_)
            if fk<vals[-1]: pts[-1],vals[-1]=k_,fk
            else:
                pts=[pts[0]]+[[pts[0][j]+0.5*(p[j]-pts[0][j]) for j in range(n)] for p in pts[1:]]; vals=[f(p) for p in pts]
    i=min(range(n+1),key=lambda i:vals[i]); return pts[i],vals[i]
out={}
for g,d in SPR.items():
    for name,(z,k) in d.items():
        Tend=settle(z,k,0.002)
        best=None
        for seed in [[0.3,1.3,0.5,1.0,Tend*0.6],[0.2,1.0,0.3,1.0,Tend*0.5],[0.4,1.6,0.6,1.0,Tend*0.7],[0.1,0.9,0.2,1,Tend*0.4]]:
            p,v=nm(lambda p:err(p,z,k,Tend),seed)
            p,v=nm(lambda p:err(p,z,k,Tend),p)
            if best is None or v<best[1]: best=(p,v)
        p,v=best
        out[f'{g}.{name}']=dict(bezier=[round(x,3) for x in p[:4]], ms=round(p[4]*1000), maxErr=round(v,4), settleMs=round(Tend*1000))
        print(g,name,out[f'{g}.{name}'],flush=True)
