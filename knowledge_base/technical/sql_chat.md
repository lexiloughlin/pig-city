---
title: How SQL Chat works
category: technical
feature: sql_chat
status: implemented
updated: 2026-12-01
---

# How SQL Chat works

## Steps
1. The user asks a question about their city in plain English.
2. The app reads the column lists of the approved views from MySQL and gives them to the model.
3. The model writes one MySQL SELECT, or says it cannot answer.
4. The safety checker validates the query and limits it to the user's city.
5. The query runs with the read-only account.
6. The model explains the returned rows in a few sentences.
7. The app shows the explanation, the rows, a chart when the shape fits, the SQL the model wrote, the SQL that ran, the time taken and the views used.

## What is logged
Each question, the generated SQL, the executed SQL, the status (ok, rejected, database error, model error or rate limited), the number of rows and the time are stored in `ai_messages` and `ai_query_executions`.

## What it cannot answer
Anything that is not in the analytics views, such as stock prices, hay prices or how game features work. Questions about how things work belong to the Knowledge assistant.
