# Stellar Trace

A Soroban Testnet transaction debugger: paste a transaction hash to see what happened and why, with claims linked to on-chain evidence.

**Status: in development.** Transaction lookup is still a placeholder.

## Run locally

Needs Node.js 22 or later.

```bash
git clone https://github.com/destinydibia27-byte/stellar-trace
cd stellar-trace
npm ci
cp .env.example .env.local   # add your Groq API key
npm test
npm run dev                  # http://localhost:3000
```

Without `GROQ_API_KEY`, the AI explanation is unavailable.

## How the AI is checked

`POST /api/explain` with `{"hash": "..."}` returns three claims, each with evidence IDs. Code rejects an answer if a claim cites no evidence or a missing ID, or names a number or contract ID absent from the cited evidence. For what happened and likely cause, this also covers function names and identifiers. A rejected answer is retried once, then discarded.

These checks cannot prove that the evidence supports the reasoning. Read the cited records.
