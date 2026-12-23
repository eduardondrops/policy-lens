import { env, pipeline } from '@huggingface/transformers'
import { fileURLToPath } from 'node:url'

export async function loadGenerator() {
  env.allowRemoteModels = false
  env.localModelPath = fileURLToPath(new URL('./models/', import.meta.url))
  const model = await pipeline('text2text-generation','flan',{
    dtype:'q8',local_files_only:true,session_options:{intraOpNumThreads:2}
  })
  return {
    async generate(prompt) {
      const [out] = await model(prompt,{max_new_tokens:24,do_sample:false})
      return out.generated_text.trim()
    },
    close: () => model.dispose()
  }
}
