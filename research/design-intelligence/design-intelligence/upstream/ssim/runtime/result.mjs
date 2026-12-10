                                                              

function mean2d(map        )         {
  let sum = 0
  for (let i = 0; i < map.data.length; i++) sum += map.data[i]
  return sum / map.data.length
}

export function finishComparison(
  map        ,
  start        ,
  includeMap = true
)             {
  const mssim =
    (map               ).mssim !== undefined
      ? (map               ).mssim
      : mean2d(map)
  return {
    mssim,
    ...(includeMap ? { ssim_map: map } : {}),
    performance: Date.now() - start,
  }
}
