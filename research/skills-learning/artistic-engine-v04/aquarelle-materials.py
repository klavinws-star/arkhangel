"""Reusable Aquarelle material recipes, using the original pinned Paper API.
Geometry is caller-authored. Wet charge and lifting follow the upstream estuary study.
No imported paintings or image sampling.
"""
import numpy as np
from aquarelle import mixture, smoothstep
from scipy import ndimage as ndi

def water_glints(p, water, horizon, focus=.65, strength=.60):
    """Lift irregular horizontal paper glints, stronger in a limited light corridor."""
    u=p.x/(p.W/p.H);y=p.y
    n=p.noise(.045,3)
    ribbons=ndi.gaussian_filter(n,(.55,5.5))
    ribbons=ribbons/(max(1e-6,float(ribbons.std())))
    corridor=.24+.76*np.exp(-((u-focus)/.19)**2)
    depth=smoothstep(horizon+.018,horizon+.14,y)
    glitter=np.clip(water,0,1)*smoothstep(.72,1.65,ribbons)*corridor*depth
    p.lift(glitter,amount=strength)
    return glitter

def crown_planes(p,crown,center,groups):
    """Use a few asymmetrical connected masses, lifting light and charging shadows."""
    u=p.x/(p.W/p.H);y=p.y
    fine=p.noise(.027,3);broad=p.noise(.075,2)
    light=np.zeros_like(crown)
    for cx,cy,rx,ry in groups:
        d=((u-cx)/rx)**2+((y-cy)/ry)**2
        light=np.maximum(light,1-smoothstep(.35,1.15,d+.38*broad+.23*fine))
    light=np.clip(light*crown,0,1)
    p.lift(light,amount=.52)
    p.wet(crown,amount=.35,feather=.004,hand=.2)
    p.wash(light,mixture({'yellow ochre':2,'raw sienna':1,'sap green':1}),strength=.14,wetness=.43,hand=.48,name='light-facing foliage clusters')
    shadows=crown*smoothstep(-.18,.7,broad+.48*(u-center)+.46*(y-.29))
    p.wash(shadows,mixture({'sap green':2,'ultramarine':1.2,'burnt umber':.6}),strength=.19,wetness=.53,hand=.5,name='joined shadow foliage')
    p.dry()
    return light

def bank_variation(p,land,root):
    u=p.x/(p.W/p.H);y=p.y
    m=p.noise(.065,3);b=p.noise(.19,2)
    warm=np.clip(land,0,1)*smoothstep(-.1,.65,m+.6*b)*smoothstep(.84,.99,y)
    p.wet(land,amount=.5,feather=.006,hand=.4)
    p.wash(warm,mixture({'raw sienna':2,'burnt sienna':.6,'yellow ochre':1}),strength=.18,wetness=.72,hand=.5,name='warm bank charges')
    dark=land*smoothstep(.1,.8,b-.2*m)*smoothstep(.87,.99,y)
    p.wash(dark,mixture({'sap green':2,'burnt umber':1}),strength=.25,wetness=.65,hand=.5,name='connected bank shadow')
    p.dry()
    return dark
