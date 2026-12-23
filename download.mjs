import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'

const revision = '311454e83bc784267fd7eef5940ee854144abbec'
const files = {
  'config.json': 'be9d2e1a72267d5fb4ccb44d0fa59ee7336cb31c',
  'generation_config.json': 'b6ea5d3139039b6271932361ba30b7c5b979fe26',
  'tokenizer_config.json': 'e99a0d1df1d854da2da3e68e80a83ee379dff248',
  'tokenizer.json': '188313c03c392a12933ea908d0a8b73b043236aa',
  'onnx/encoder_model_quantized.onnx': '968ce399b8dcdfd4c36833db51e9f78f327f7272ee9e2777fc2b3c8693208e90',
  'onnx/decoder_model_merged_quantized.onnx': '73e2e942503221d7844715a8d824f68d8a2e878483f1c923849c177f0c441df1'
}
await mkdir('models/flan/onnx', {recursive:true})
for (const [name, expected] of Object.entries(files)) {
  const response = await fetch('https://huggingface.co/Xenova/flan-t5-small/resolve/' + revision + '/' + name)
  if (!response.ok) throw new Error(name + ' HTTP ' + response.status)
  const bytes = Buffer.from(await response.arrayBuffer())
  const git = expected.length === 40
  const hash = createHash(git ? 'sha1' : 'sha256')
  if (git) hash.update('blob ' + bytes.length + '\0')
  if (hash.update(bytes).digest('hex') !== expected) throw new Error('File mismatch: ' + name)
  await writeFile('models/flan/' + name, bytes)
  console.log('Verified', name, bytes.length)
}
