"""Original RGB preservation diagnostic; not an aesthetics metric."""
import argparse
import json
from PIL import Image
import numpy as np


def compare(a, b, rect):
    if a.size != b.size:
        raise ValueError('dimension mismatch')
    w, h = a.size
    l, t, r, bottom = rect
    if not (0 <= l < r <= w and 0 <= t < bottom <= h):
        raise ValueError('invalid half-open rectangle')
    x, y = [np.asarray(im.convert('RGB'), dtype=np.int16) for im in (a, b)]
    diff = np.abs(x-y)
    inside = np.zeros((h,w), dtype=bool)
    inside[t:bottom,l:r] = True
    result = {}
    for key, mask in [('inside', inside), ('outside', ~inside)]:
        n = int(mask.sum())
        changed = int(np.any(diff[mask] != 0, axis=1).sum())
        result[key] = dict(pixels=n, changed=changed, fraction=changed/n if n else None,
                           mae=float(diff[mask].mean()) if n else None)
    result['outside_exact'] = result['outside']['pixels'] > 0 and result['outside']['changed'] == 0
    return result


def self_test():
    a = Image.new('RGB',(8,8)); b = a.copy(); b.putpixel((2,2),(255,255,255)); b.putpixel((3,3),(255,255,255))
    r = (2,2,4,4)
    assert compare(a,a,r)['outside_exact'] and compare(a,a,r)['inside']['changed']==0
    v = compare(a,b,r); assert v['outside_exact'] and v['inside']['changed']==2 and v['inside']['mae']==127.5
    b.putpixel((4,4),(255,255,255)); v=compare(a,b,r); assert not v['outside_exact'] and v['outside']['changed']==1
    for after, rect in [(Image.new('RGB',(9,8)),r),(a,(2,2,9,4))]:
        try: compare(a,after,rect)
        except ValueError: pass
        else: raise AssertionError('invalid input accepted')
    assert not compare(a,a,(0,0,8,8))['outside_exact']
    print('PASS 6/6: identity, local edit, spill, dimension mismatch, invalid ROI, empty outside')


if __name__ == '__main__':
    p=argparse.ArgumentParser(); p.add_argument('--self-test',action='store_true'); p.add_argument('--before'); p.add_argument('--after'); p.add_argument('--rect',nargs=4,type=int)
    args=p.parse_args()
    if args.self_test: self_test()
    else:
        if not (args.before and args.after and args.rect): p.error('provide --before --after --rect or --self-test')
        with Image.open(args.before) as a, Image.open(args.after) as b: print(json.dumps(compare(a,b,args.rect),indent=2))