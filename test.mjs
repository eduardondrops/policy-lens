import test from 'node:test'
import assert from 'node:assert/strict'
import { ask, retrieve } from './lens.mjs'
import cases from './cases.json' with {type:'json'}
import docs from './handbook.json' with {type:'json'}

const q = 'How long can I borrow a camera?'
test('retrieval matches the labeled cases independent of document order',()=>{
  for (const c of cases) {
    const hit = retrieve(c.question,[...docs].reverse())
    assert.equal(hit.doc?.id,c.id,c.question)
    assert.equal(hit.reason,c.reason,c.question)
  }
})
test('pass only retrieved evidence into the generator and return its citation',async()=>{
  const result = await ask(q,prompt=>{
    assert.ok(prompt.includes(docs[0].text))
    assert.ok(!prompt.includes('tripod'))
    return '7 days'
  },assert.fail)
  assert.deepEqual(result.sources,[{id:'CAM-1',revision:1,quote:docs[0].text}])
  assert.equal(result.answer,'7 days')
})
test('unsupported generation is withheld and reviewed once',async()=>{
  const tickets = []
  const result = await ask(q,()=> '7 days plus a free extension',t=>tickets.push(t))
  assert.equal(result.reason,'unsupported_generation')
  assert.equal(result.answer,null)
  assert.deepEqual(result.sources,[])
  assert.equal(tickets.length,1)
  assert.equal(tickets[0].candidateId,'CAM-1')
})
test('conflicting sources require review before generating',async()=>{
  const documents = [...docs,{id:'ALT',revision:2,text:'The camera loan period is 8 days.'}]
  const r = await ask(q,assert.fail,()=>{},documents)
  assert.equal(r.reason,'ambiguous')
})
test('a model failure triggers a ticket',async()=>{
  const r = await ask(q,()=>{throw Error('offline')},()=>{})
  assert.equal(r.reason,'generation_error')
})
test('requests for people and missing evidence skip the model',async()=>{
  for (const text of ['human please','tripod price','a'.repeat(181)]) {
    let calls = 0
    const r = await ask(text,()=>{calls++},()=>{})
    assert.equal(calls,0)
    assert.equal(r.action,'handoff')
  }
})
test('queue failures are visible to the caller',async()=>{
  await assert.rejects(ask('staff',assert.fail,async()=>{throw Error('queue unavailable')}),/queue unavailable/)
})
test('a changed source changes the prompt and the accepted answer',async()=>{
  const next = [{...docs[0],text:'The camera loan period is 9 days.',revision:2}]
  const result = await ask(q,p=>p.includes('9 days')?'9 days':'7 days',assert.fail,next)
  assert.equal(result.answer,'9 days')
  assert.equal(result.sources[0].revision,2)
})
