import {pipeline,env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js'
env.allowLocalModels=false
env.backends.onnx.wasm.numThreads=1
let generator
onmessage=async({data})=>{
 try{
 generator??=await pipeline('text-generation','HuggingFaceTB/SmolLM2-135M-Instruct',{device:'wasm',dtype:'q4',progress_callback:p=>{
 if(p.status==='progress'&&p.file.endsWith('.onnx'))postMessage({progress:Math.round(p.progress)})
 }})
 postMessage({ready:true})
 const result=await generator(data,{max_new_tokens:144,do_sample:false,return_full_text:false})
 let answer=result[0].generated_text
 postMessage({answer:typeof answer==='string'?answer:answer.at(-1).content})
 }catch(e){postMessage({error:e.message})}
}
