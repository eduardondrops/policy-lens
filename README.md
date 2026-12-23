# Policy Lens
**Can a loan desk answer a question and show the exact policy behind it?** This small retrieval-augmented generation (RAG) demo uses six fictional equipment policies, a local FLAN-T5 model and a file for questions that need a person.

[Handbook](handbook.json) · [Labeled cases](cases.json) · [Model evaluation](evaluation.json) · [Unit results](tests.tap)

```mermaid
flowchart TD
  A[English question] --> B{Explicit human request?}
  B -->|Yes| Q[Local review queue]
  B -->|No| C[Normalize terms and search the handbook]
  C --> D{One matching passage?}
  D -->|No| Q
  D -->|Yes| E[FLAN-T5 on CPU]
  E --> F{Output equals the source value?}
  F -->|Yes| G[Answer with ID, revision and quote]
  F -->|No or model error| Q
```

## Run

Use Node.js 24 or 26 and npm. The verified environment was Windows x64 with Node 26.13.1. Run all commands in this folder. On Windows PowerShell use `npm.cmd` if needed.

```sh
node --test test.mjs
npm ci --ignore-scripts --no-audit --no-fund
npm run model
npm run demo
npm run evaluate
```

The first command tests retrieval and routing with controlled generators and needs no packages. For a fresh copy, the two setup commands download npm dependencies and about 98 MB of model files. The script verifies the files against a pinned [public model revision](https://huggingface.co/Xenova/flan-t5-small/tree/311454e83bc784267fd7eef5940ee854144abbec). This is the quantized ONNX conversion of [Google FLAN-T5 Small](https://huggingface.co/google/flan-t5-small). No API key is needed. After setup, inference runs locally with remote model loading disabled. If `models/flan` and `node_modules` are already prepared, skip setup.

```sh
node demo.mjs "How long can I borrow a camera?"
node demo.mjs "What is the camera late fee?"
```

The first answer is `7 days`, with source `CAM-1`, revision 1, and the quote “The camera loan period is 7 days.” The second creates one ticket with reason `no_evidence`, an empty source list and a null answer. Review `review.jsonl` in a text editor. Each line is a new local ticket with the question, queue, reason, candidate source ID if any, and ticket ID. The demo appends to this file. It never contacts a person.

## How the answer is checked

The retriever normalizes terms such as “duration” and “long” to “loan”. It requires a unique subject match across the [handbook](handbook.json). Extra qualifiers usually lead to review. The generator gets one passage and a normalized question. Only an exact match to the value in that passage can be returned. The program attaches the citation from the retrieved record. A failed check suppresses the generated text.

To try a new policy, add a record with a unique ID, numeric revision and a sentence of the form `The <item> <field> is <value>.` Add a labeled question and expected value to [cases.json](cases.json). Run the evaluation again. Two records with the same normalized subject trigger review, even when their revisions differ.

## Evaluation and boundaries

| Check | Verified |
|---|---:|
| Correct passage on answerable questions | 12/12 |
| Exact model output and matching citation | 12/12 |
| Expected handoff, correct reason and one ticket | 8/8 |
| Answers emitted on handoff cases | 0/8 |

[Evaluation](evaluate.mjs) runs the local model on supported inputs and uses an in-memory queue to keep test tickets separate. It writes [evaluation.json](evaluation.json) and exits with an error on any mismatch. The demo also exercised the real local file queue. [Eight unit tests](test.mjs) cover conflicting policies, changed sources, wrong model output, and queue and generation failures.

These 20 English cases were written for six short facts. They measure behavior on that fixture only. Retrieval is lexical, with a small alias list. A precise rule alone could answer this structured dataset. The model step demonstrates how to check generated text before release. Longer documents, paraphrases, model startup failure and real support operations need separate work. Startup requires the model files. A queue write failure raises an error. Keep questions synthetic because tickets store plain text.

## 60-second demo

- **0–15 s** Open `handbook.json`. “Here is the rule for a camera. It says seven days.”
- **15–35 s** Run `node demo.mjs`. “The model reads one passage. The answer includes its ID and exact words.”
- **35–50 s** Open `review.jsonl`. “The handbook gives no late fee. This question goes to the desk. A direct request for a person goes there too.”
- **50–60 s** Show `evaluation.json`. “We check the answer, the source and the decision to stop. This is a small test set.”
