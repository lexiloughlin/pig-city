---
title: How the Knowledge assistant (RAG) works
category: technical
feature: rag
status: implemented
updated: 2026-12-01
---

# How the Knowledge assistant (RAG) works

## What it is for
The Knowledge assistant answers how-to and how-it-works questions from the Pig City knowledge base, a folder of Markdown files. SQL Chat answers questions about a city's data. They are separate.

## Indexing
Each file has a header with its title, category, feature, status and date. The text is cleaned and split into passages at its headings, and long sections are split again at paragraph breaks. Each passage is turned into a vector by an embedding model and stored in ChromaDB, a vector database saved on disk, together with its document, section, category, feature, status, version and date. MySQL keeps one row per file in `knowledge_documents` with a hash of its content. Refreshing only re-indexes files whose hash changed, removes files that were deleted, and skips files that are exact copies of another file.

## Answering
The question is turned into a vector and the closest passages are fetched. If none is close enough, the assistant says the knowledge base does not cover the question and the model is not called. Otherwise the model is given the numbered passages and must answer only from them and cite them. The app shows each source with its document, section and similarity score.

## Planned versus working features
Every passage carries a status: implemented, partial or planned. The model is told to say so when a passage describes something planned.
