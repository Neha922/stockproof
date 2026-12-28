# StockProof

Inventory app that checks a supplier's bill against what was ordered and what actually arrived.

## Features
- Business registration and login (JWT, BCrypt), with data separated per business
- Products, stock in / out (stock cannot go below zero) and stock history
- Suppliers and purchase orders
- Goods receipt with partial delivery
- Three-way matching: purchase order, goods received and supplier invoice
- Approve or reject a mismatched invoice with a reason

## Tech stack
React, TypeScript, Spring Boot, PostgreSQL, MongoDB, Flyway, Docker

## Run locally
Requires JDK 21, Node.js and Docker.

1. Copy `.env.example` to `.env`. Set `DB_PASSWORD`, `MONGO_PASSWORD` and `JWT_SECRET` (32+ characters).
2. `docker compose up -d`
3. Start the backend with the VS Code launch configuration `StockProof Backend`.
4. `cd frontend`, then `npm install` and `npm run dev`
5. Open http://localhost:5173

## Not built yet
Automated tests, staff accounts, GST, customer orders and payments, deployment.