import { loadGenerator } from './model.mjs'
import { ask, queue } from './lens.mjs'

const questions = process.argv.length>2 ? [process.argv.slice(2).join(' ')] : [
  'How long can I borrow a camera?', 'Where can I collect a tripod?',
  'What is the camera late fee?', 'Can I speak to a human?'
]
const model = await loadGenerator()
try {
  for (const question of questions) {
    const result = await ask(question,model.generate,queue)
    console.log(question,JSON.stringify(result,null,2))
  }
} finally { await model.close() }
