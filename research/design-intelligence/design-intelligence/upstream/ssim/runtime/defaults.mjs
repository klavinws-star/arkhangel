                                      

export const legacyDefaults          = {
  map: false,
  windowSize: 11,
  k1: 0.01,
  k2: 0.03,
  bitDepth: 8,
  downsample: 'original',
  ssim: 'weber',
  maxSize: 256,
  rgb2grayVersion: 'integer',
}

/** Version 5 uses the authors' reference configuration by default. */
export const defaults          = {
  ...legacyDefaults,
  ssim: 'gaussian',
  downsample: 'wang',
  rgb2grayVersion: 'matlab',
}
