"""Exact RGB mask gate and bounded compositing. Not a generative model."""
import argparse
import json
from PIL import Image, ImageFilter
import numpy as np


def arrays(before, after, mask):
    if before.mode != 'RGB' or after.mode != 'RGB':
        raise ValueError('RGB inputs required; no silent alpha conversion')
    if before.size != after.size or before.size != mask.size:
        raise ValueError('dimension mismatch')
    if mask.mode != 'L':
        raise ValueError('8-bit L mask required')
    if any(i.getexif().get(274, 1) != 1 for i in (before,after,mask)):
        raise ValueError('normalize orientation explicitly before comparison')
    if before.info.get('icc_profile') != after.info.get('icc_profile'):
        raise ValueError('ICC profile mismatch')
    x, y = [np.asarray(i, dtype=np.int32) for i in (before, after)]
    m = np.asarray(mask, dtype=np.uint8)
    if not np.any(m) or np.all(m > 0):
        raise ValueError('mask must contain editable and protected pixels')
    return x, y, m


def compare_mask(before, after, mask):
    x, y, m = arrays(before, after, mask)
    d = np.abs(x-y)
    out = {}
    for key, region in [('inside', m > 0), ('outside', m == 0)]:
        n = int(region.sum())
        changes = int(np.any(d[region] != 0, axis=1).sum())
        out[key] = dict(pixels=n, changed=changes, fraction=changes/n,
                        mae=float(d[region].mean()))
    out['outside_exact'] = out['outside']['changed'] == 0
    out['changed_inside'] = out['inside']['changed'] > 0
    # Count altered protected pixels touching the permitted region (8 neighbors).
    support = Image.fromarray((m > 0).astype(np.uint8)*255)
    ring = (np.asarray(support.filter(ImageFilter.MaxFilter(3))) > 0) & (m == 0)
    out['protected_boundary'] = dict(pixels=int(ring.sum()),
        changed=int(np.any(d[ring] != 0, axis=1).sum()))
    return out


def feather_inside(mask, radius):
    if mask.mode != 'L' or type(radius) is not int or not 0 <= radius <= 32:
        raise ValueError('L mask and integer radius 0..32 required')
    m = np.asarray(mask)
    if not np.any(m) or np.all(m > 0):
        raise ValueError('mask must contain editable and protected pixels')
    if radius == 0:
        return mask.copy()
    # Blur eroded support, then cap by original alpha: never expand permission.
    support = Image.fromarray((m > 0).astype(np.uint8)*255)
    # Pad with protected pixels so frame edges are handled explicitly.
    pad = Image.new('L', (mask.width+2*radius, mask.height+2*radius), 0)
    pad.paste(support, (radius, radius))
    alpha = pad.filter(ImageFilter.MinFilter(2*radius+1)).filter(ImageFilter.GaussianBlur(radius/2))
    alpha = np.asarray(alpha.crop((radius,radius,radius+mask.width,radius+mask.height)))
    return Image.fromarray(np.minimum(m,alpha))


def composite(before, candidate, mask):
    x, y, m = arrays(before, candidate, mask)
    a = m.astype(np.int32)[...,None]
    result = Image.fromarray(((x*(255-a)+y*a+127)//255).astype(np.uint8))
    if 'icc_profile' in before.info:
        result.info['icc_profile'] = before.info['icc_profile']
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('before'); p.add_argument('after'); p.add_argument('mask')
    p.add_argument('--composite', metavar='NEW_PNG'); p.add_argument('--feather', type=int, default=0)
    args = p.parse_args()
    with Image.open(args.before) as a, Image.open(args.after) as b, Image.open(args.mask) as m:
        if args.composite:
            from pathlib import Path
            target = Path(args.composite)
            if target.suffix.lower() != '.png' or target.exists():
                p.error('new PNG output required; refuse overwrite')
            arrays(a,b,m)
            effective = feather_inside(m, args.feather)
            if not np.any(np.asarray(effective)):
                p.error('feather removed editable region')
            result = composite(a,b,effective)
            with target.open('xb') as f:
                result.save(f, format='PNG', icc_profile=result.info.get('icc_profile'))
            with Image.open(target) as saved:
                print(json.dumps(compare_mask(a,saved,m),indent=2))
        else:
            if args.feather:
                p.error('--feather requires --composite')
            print(json.dumps(compare_mask(a,b,m),indent=2))


if __name__ == '__main__':
    main()
