export const frames={
  "1": {
    "engine": "three-gpu-pathtracer 0.0.22",
    "three": "163",
    "caps": {
      "webgl2": true,
      "floatColor": true,
      "floatLinear": true,
      "floatBlend": true,
      "maxTexture": 16384
    },
    "config": {
      "width": 640,
      "height": 440,
      "bounces": 5,
      "transmissiveBounces": 2,
      "textureSize": 512,
      "targets": [
        1,
        32
      ],
      "sceneId": "quiet-hall-01",
      "units": "metres",
      "camera": [
        2.15,
        1.58,
        5.25
      ],
      "look": [
        -0.55,
        1.58,
        -2.5
      ],
      "fov": 48
    },
    "samples": 1,
    "elapsedMs": 32282,
    "meshes": 182,
    "width": 640,
    "height": 440,
    "file": "hall-1.png",
    "min": 0,
    "max": 253.66666666666666,
    "sha256": "6181424c02c0a07f1c89a4786943a058b4b04f3a334216ab360509d441228d03",
    "label": "Исследовательский рендер · 1 проба"
  },
  "32": {
    "engine": "three-gpu-pathtracer 0.0.22",
    "three": "163",
    "caps": {
      "webgl2": true,
      "floatColor": true,
      "floatLinear": true,
      "floatBlend": true,
      "maxTexture": 16384
    },
    "config": {
      "width": 640,
      "height": 440,
      "bounces": 5,
      "transmissiveBounces": 2,
      "textureSize": 512,
      "targets": [
        1,
        32
      ],
      "sceneId": "quiet-hall-01",
      "units": "metres",
      "camera": [
        2.15,
        1.58,
        5.25
      ],
      "look": [
        -0.55,
        1.58,
        -2.5
      ],
      "fov": 48
    },
    "samples": 32,
    "elapsedMs": 7536,
    "meshes": 182,
    "width": 640,
    "height": 440,
    "file": "hall-32.png",
    "min": 0,
    "max": 253.33333333333334,
    "sha256": "854f50efc88a164140fbd81ffdf5bf34d55cbc255538850acf99414c1e07e255",
    "label": "Исследовательский рендер · 32 пробы"
  }
};
export const materialRecords=[
  {
    "name": "white_plaster_02",
    "role": "color",
    "file": "white_plaster_02-color.jpg",
    "source": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/white_plaster_02/white_plaster_02_diff_1k.jpg",
    "assetPage": "https://polyhaven.com/a/white_plaster_02",
    "license": "CC0",
    "md5": "7b10c2686bcfd76d1f309a20fd06b57e",
    "sha256": "a1ebbe091bd1ae93d2abd5de8d69f9003a8d0ee6532bcf9a87c2492c97051f23",
    "bytes": 527219,
    "colorSpace": "sRGB"
  },
  {
    "name": "white_plaster_02",
    "role": "normal",
    "file": "white_plaster_02-normal.jpg",
    "source": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/white_plaster_02/white_plaster_02_nor_gl_1k.jpg",
    "assetPage": "https://polyhaven.com/a/white_plaster_02",
    "license": "CC0",
    "md5": "55fc03203ebf1dc703a380fde93ff502",
    "sha256": "eb572ca3630d5bfde72e2601b1f02412da23ca005cd19384dced8690be4cb783",
    "bytes": 652310,
    "colorSpace": "linear/non-color"
  },
  {
    "name": "white_plaster_02",
    "role": "roughness",
    "file": "white_plaster_02-roughness.jpg",
    "source": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/white_plaster_02/white_plaster_02_rough_1k.jpg",
    "assetPage": "https://polyhaven.com/a/white_plaster_02",
    "license": "CC0",
    "md5": "8b28f263360b8c4ddbdc4f7c650c4eeb",
    "sha256": "4ff1fe957cd161b07f721fe6c28a9459c8c2e8ec65627a26c16e483a07c80d85",
    "bytes": 295900,
    "colorSpace": "linear/non-color"
  },
  {
    "name": "wood_floor",
    "role": "color",
    "file": "wood_floor-color.jpg",
    "source": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_floor/wood_floor_diff_1k.jpg",
    "assetPage": "https://polyhaven.com/a/wood_floor",
    "license": "CC0",
    "md5": "b7e927d2bf2f8f103820ff3890c8407c",
    "sha256": "2a1c07687b6dbb214c4b9213739c6d92d425f1f0fc8ab3ac157f105d78240789",
    "bytes": 734493,
    "colorSpace": "sRGB"
  },
  {
    "name": "wood_floor",
    "role": "normal",
    "file": "wood_floor-normal.jpg",
    "source": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_floor/wood_floor_nor_gl_1k.jpg",
    "assetPage": "https://polyhaven.com/a/wood_floor",
    "license": "CC0",
    "md5": "620f174d2c09b579c5d02d37b2106668",
    "sha256": "452247f0d0d1b7fc7f8324ff3b6ed60bcc6de1405f4284eeb8d9bce90d4939c2",
    "bytes": 423303,
    "colorSpace": "linear/non-color"
  },
  {
    "name": "wood_floor",
    "role": "roughness",
    "file": "wood_floor-roughness.jpg",
    "source": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_floor/wood_floor_rough_1k.jpg",
    "assetPage": "https://polyhaven.com/a/wood_floor",
    "license": "CC0",
    "md5": "36146634f1dbd1bc30cd071857584c10",
    "sha256": "061f1e1293251b2d28c76e3fac1ea9452b0e8648bb8f9b3728e09db386166e5c",
    "bytes": 527754,
    "colorSpace": "linear/non-color"
  }
];
