import unittest
import numpy as np
from PIL import Image, ImageDraw
from mask_gate import compare_mask, composite, feather_inside


class MaskTests(unittest.TestCase):
    def setUp(self):
        self.a = Image.new('RGB',(16,16),(10,20,30))
        self.b = Image.new('RGB',(16,16),(210,120,60))
        self.m = Image.new('L',(16,16)); ImageDraw.Draw(self.m).rectangle((3,3,12,12),fill=255)
        ImageDraw.Draw(self.m).rectangle((7,7,8,8),fill=0)

    def test_identity(self):
        self.assertTrue(compare_mask(self.a,self.a,self.m)['outside_exact'])
        self.assertFalse(compare_mask(self.a,self.a,self.m)['changed_inside'])

    def test_global_spill(self):
        self.assertEqual(compare_mask(self.a,self.b,self.m)['outside']['changed'],160)

    def test_hard_composite(self):
        v = compare_mask(self.a,composite(self.a,self.b,self.m),self.m)
        self.assertTrue(v['outside_exact']); self.assertEqual(v['inside']['changed'],96)

    def test_protected_hole(self):
        c = composite(self.a,self.b,self.m)
        self.assertEqual(c.getpixel((7,7)),self.a.getpixel((7,7)))

    def test_one_pixel_spill(self):
        c = composite(self.a,self.b,self.m); c.putpixel((2,3),(0,0,0))
        v = compare_mask(self.a,c,self.m)
        self.assertEqual(v['outside']['changed'],1); self.assertEqual(v['protected_boundary']['changed'],1)

    def test_half_alpha(self):
        self.m.putpixel((3,3),128)
        self.assertEqual(composite(self.a,self.b,self.m).getpixel((3,3)),(110,70,45))

    def test_feather_bounded(self):
        f = feather_inside(self.m,1)
        self.assertTrue(np.all(np.asarray(f)<=np.asarray(self.m)))
        self.assertTrue(compare_mask(self.a,composite(self.a,self.b,f),self.m)['outside_exact'])

    def test_zero_radius(self):
        self.assertEqual(feather_inside(self.m,0).tobytes(),self.m.tobytes())

    def test_edge_mask(self):
        m=Image.new('L',self.a.size); ImageDraw.Draw(m).rectangle((0,0,8,8),fill=255)
        f=feather_inside(m,2); self.assertLess(f.getpixel((0,0)),f.getpixel((4,4)))
        self.assertTrue(compare_mask(self.a,composite(self.a,self.b,f),m)['outside_exact'])

    def test_dimensions(self):
        with self.assertRaises(ValueError): compare_mask(self.a,self.b,Image.new('L',(3,3)))

    def test_mask_mode(self):
        with self.assertRaises(ValueError): compare_mask(self.a,self.b,self.m.convert('RGB'))

    def test_empty(self):
        with self.assertRaises(ValueError): compare_mask(self.a,self.b,Image.new('L',self.a.size,0))

    def test_full(self):
        with self.assertRaises(ValueError): compare_mask(self.a,self.b,Image.new('L',self.a.size,255))

    def test_alpha_rejected(self):
        with self.assertRaises(ValueError): compare_mask(self.a,self.b.convert('RGBA'),self.m)

    def test_icc_mismatch(self):
        self.b.info['icc_profile']=b'example'
        with self.assertRaises(ValueError): compare_mask(self.a,self.b,self.m)

    def test_orientation(self):
        self.b.getexif()[274]=6
        with self.assertRaises(ValueError): compare_mask(self.a,self.b,self.m)

    def test_mask_orientation(self):
        self.m.getexif()[274]=6
        with self.assertRaises(ValueError): compare_mask(self.a,self.b,self.m)

    def test_invalid_feather(self):
        with self.assertRaises(ValueError): feather_inside(self.m,-1)

    def test_thin_mask_erodes(self):
        m=Image.new('L',self.a.size); m.putpixel((4,4),255)
        self.assertFalse(np.any(np.asarray(feather_inside(m,2))))


if __name__ == '__main__': unittest.main(verbosity=2)
