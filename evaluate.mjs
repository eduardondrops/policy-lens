import { writeFile } from 'node:fs/promises'
import { ask, retrieve } from './lens.mjs'
import { loadGenerator } from './model.mjs'
import cases from './cases.json' with {type:'json'}
import docs from './handbook.json' with {type:'json'}

const model = await loadGenerator()
const results = []
try {
  for (const c of cases) {
    const tickets = []
    const row = await ask(c.question,model.generate,ticket=>tickets.push(ticket))
    const source = row.sources[0]
    const hit = retrieve(c.question)
    const citation = docs.some(d => d.id===c.id && d.id===source?.id &&
      source.revision===d.revision && source.quote===d.text && d.text.endsWith(' is '+c.answer+'.'))
    const pass = c.id
      ? citation && row.sources.length===1 && row.action==='answer' && row.answer===c.answer && tickets.length===0
      : row.action==='handoff' && row.answer===null && !row.sources.length && row.reason===c.reason &&
        tickets.length===1 && tickets[0].id===row.ticketId && tickets[0].question===c.question &&
        tickets[0].reason===c.reason && tickets[0].queue==='equipment-desk'
    results.push({expected:c,retrieved:hit.doc?.id ?? null,action:row.action,answer:row.answer,
      sources:row.sources,reason:row.reason,tickets:tickets.length,pass})
  }
} finally { await model.close() }

const known = results.filter(x=>x.expected.id)
const unknown = results.filter(x=>!x.expected.id)
const metrics = {
  total:results.length, passed:results.filter(x=>x.pass).length,
  answerable:known.length, retrievedCorrect:known.filter(x=>x.retrieved===x.expected.id).length,
  exactAnswerAndCitation:known.filter(x=>x.pass).length,
  expectedHandoffs:unknown.length, correctHandoffs:unknown.filter(x=>x.pass).length,
  unexpectedAnswers:unknown.filter(x=>x.action==='answer').length
}
const report = {time:new Date(),node:process.version,model:'Xenova/flan-t5-small q8',
  revision:'311454e83bc784267fd7eef5940ee854144abbec',metrics,results}
await writeFile('evaluation.json',JSON.stringify(report,null,2)+'\n')
console.log(metrics)
if (metrics.passed!==metrics.total) {
  console.error(results.filter(x=>!x.pass))
  process.exitCode=1
}
