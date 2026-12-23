import handbook from './handbook.json' with {type:'json'}
import { randomUUID } from 'node:crypto'
import { appendFile } from 'node:fs/promises'

// Restrict the supported domain. Do not discard unknown qualifiers such as "overseas".
const aliases = new Map([
  ['cameras','camera'],['tripods','tripod'],['long','loan'],['duration','loan'],
  ['days','loan'],['collect','pickup'],['where','pickup'],['deposits','deposit']
])
const filler = new Set(('a an the can i we my do does how many much is are what for of '+
  'to get tell me please you at it borrow borrowing period point up').split(' '))

function terms(text) {
  return [...new Set(text.toLowerCase().replace(/\bpick up\b/g,'pickup')
    .split(/[\s?.,!]+/).filter(t=>t && !filler.has(t)).map(t=>aliases.get(t) ?? t))]
}

export function retrieve(question, docs=handbook) {
  if (typeof question !== 'string' || question.length>180) return {reason:'invalid_input'}
  if (/\b(human|person|staff|agent|operator)\b/i.test(question)) return {reason:'requested'}
  const words = terms(question)
  if (words.length < 2) return {reason:'incomplete'}
  // All query terms must be supported by one subject. Never choose a tie by file order.
  const matches = []
  for (const doc of docs) {
    const row = /^The (.+?) is (.+)\.$/.exec(doc.text)
    if (!row) continue
    const [,subject,value] = row
    const keys = terms(subject)
    if (keys.length === words.length && keys.every(k=>words.includes(k)))
      matches.push({doc,subject,value})
  }
  if (matches.length !== 1) return {reason:matches.length ? 'ambiguous' : 'no_evidence'}
  return matches[0]
}

export async function ask(question, generate, enqueue, docs=handbook) {
  const hit = retrieve(question,docs)
  async function handoff(reason) {
    const ticket = {id:randomUUID(),queue:'equipment-desk',reason,
      question:String(question).slice(0,180),candidateId:hit.doc?.id ?? null}
    await enqueue(ticket)
    return {action:'handoff',reason,ticketId:ticket.id,answer:null,sources:[]}
  }
  if (hit.reason) return handoff(hit.reason)
  const {doc,subject,value} = hit
  // The model sees the retrieved passage and a normalized question only.
  const prompt = 'Read this passage and answer the question. '+doc.text+
    ' Question: What is the '+subject+'? Answer:'
  let answer
  try { answer = await generate(prompt) }
  catch { return handoff('generation_error') }
  if (answer !== value) return handoff('unsupported_generation')
  return {action:'answer',answer,sources:[{id:doc.id,revision:doc.revision,quote:doc.text}]}
}

export const queue = ticket => appendFile('review.jsonl', JSON.stringify(ticket)+'\n','utf8')
