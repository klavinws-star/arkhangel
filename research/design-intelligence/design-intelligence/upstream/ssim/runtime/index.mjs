/** Synchronous JavaScript SSIM API; image decoding stays in the application. */
import { weberSsim } from './weberSsim.mjs'
import { referenceSsim } from './referenceSsim.mjs'
import { prepareComparison } from './prepare.mjs'
import { finishComparison } from './result.mjs'
                                                                            

export { getOptions } from './options.mjs'
             
          
         
            
             
                
                

const kernels = {
  gaussian: referenceSsim,
  weber: weberSsim,
}

/** Compare decoded RGBA images. The default implementation never initializes WASM. */
                     
                    
                    
                                               
                
                     
                    
                    
                                
             
export function ssim(
  image1           ,
  image2           ,
  userOptions                   
)             {
  const start = Date.now()
  const { pixels1, pixels2, options } = prepareComparison(
    image1,
    image2,
    userOptions
  )
  return finishComparison(
    kernels[options.ssim](pixels1, pixels2, options, options.map),
    start,
    options.map
  )
}
export default ssim
