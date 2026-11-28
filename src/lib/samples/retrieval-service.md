---
title: Retrieval service
status: draft
owner: platform team
updated: 2026-11-20
---

# Retrieval service: design notes

The retrieval service finds the passages of our internal documents that are most relevant to a question, so that the assistant can answer from them instead of from memory. This note describes how documents are split, how they are searched, and where we are still unsure.

## Goals

The service has to be fast enough to sit inside a chat turn, accurate enough that a wrong passage is rare, and cheap enough to re-index the whole corpus every night. A user should see the first token of an answer within two seconds, which leaves roughly 300 ms for retrieval at the 95th percentile.

> [!IMPORTANT]
> Answers must cite their sources. A passage that cannot be traced back to a document and a heading is dropped before it reaches the model.

## Chunking

We split by heading first and only then by length, so that every chunk begins with the title of the section it came from. Splitting by length alone cuts sentences in half and loses that context, which hurt recall in every experiment we ran.

```python
def chunk(section, max_tokens=400, overlap=64):
    buf, chunks = [], []
    for sent in sentences(section.text):
        if len(buf) + len(sent) > max_tokens:
            chunks.append(" ".join(buf))
            buf = buf[-overlap:]
        buf.extend(sent)
    if buf:
        chunks.append(" ".join(buf))
    return [section.title + "\n" + c for c in chunks]
```

Chunks overlap so that a sentence near a boundary appears whole in at least one of them. Tables are never split; a table longer than the limit becomes a single oversized chunk.

## Search

Every query runs two searches in parallel and merges the results.

```mermaid
sequenceDiagram
  participant C as Chat service
  participant R as Retrieval
  participant V as Vector index
  participant K as Keyword index
  C->>R: question
  par
    R->>V: embed and search
    R->>K: BM25 search
  end
  V-->>R: top 50
  K-->>R: top 50
  R->>R: merge, rerank, cite
  R-->>C: top 6 passages
```

The merge uses reciprocal rank fusion, which needs no tuning between the two scores:

$$
\mathrm{score}(d) = \sum_{r \in R} \frac{1}{k + \mathrm{rank}_r(d)}
$$

with $k = 60$. A cross-encoder then reranks the top fifty and we keep six.

### Latency budget

| Stage | Budget (ms) | Measured p95 (ms) |
| --- | ---: | ---: |
| Embed query | 40 | 31 |
| Vector search | 80 | 64 |
| Keyword search | 50 | 38 |
| Rerank | 100 | 142 |
| Assemble and cite | 30 | 12 |

The reranker is over budget. Everything else has room.

## Evaluation

We track recall at six on a set of 400 questions written by the people who own the documents. The current build reaches 0.87. Most of the misses are questions that need two documents at once, which no single chunk can answer.

## Open questions

- [x] Decide between heading-first and length-first chunking
- [x] Add the keyword index alongside the vector index
- [ ] Bring the reranker under 100 ms
- [ ] Handle questions that need more than one document
- [ ] Decide how long a deleted document stays in the index

We have not yet decided whether to quantize the reranker or to rerank fewer candidates. Quantizing is less work, but we have not measured what it costs in accuracy.
