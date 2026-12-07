# Safe AI: Service usage dashboard

A dashboard for an operations lead. It shows 30 days of usage data for 8 services
and points out the services that need attention.

## Start the dashboard

You must have **Node.js 24 or later**.

```bash
make
```

This command installs the dependencies, builds the page and starts the server.
Open **http://127.0.0.1:4173** in a browser.

If you do not have `make`, use npm:

```bash
npm install && npm start
```

To use a different port:

```bash
make PORT=8080
```

## Other commands

| Command | What it does |
|---|---|
| `make` | Installs, builds and starts the dashboard on port 4173. |
| `make dev` | Starts the API in watch mode and the Vite dev server on http://localhost:5173 (with hot reload). |
| `make test` | Runs the tests. |
| `make build` | Runs the typecheck and builds the frontend. |
| `make clean` | Removes the dependencies and the build output. |
| `make help` | Shows this list. |

## Stack

- **Backend:** Node.js and Express (`backend/`). The API is `GET /api/usage`.
- **Frontend:** React and Vite (`frontend/`).
- **Shared types:** `shared/types.ts`. The backend and the frontend use the same types.
- **Data:** `backend/data/services.json`. This file is the only source of data.
  The API finds the regions, the services and the dates in this file.

## How the data is cleaned

| Problem in the data | What the code does |
|---|---|
| A service name has different letter case (`Payments-API`). | It changes the name to lowercase. |
| The same row is in the file 2 times. | It keeps 1 copy. |
| 2 rows for the same day, region and service have different values. | It removes both rows and shows "Conflicting records". |
| A day has no row for a service. | It shows "Missing record". |
| A cost is less than 0. | It does not use the cost and shows "Unverified cost". |
| A row has no service or region, a date that does not exist, or requests or errors that are not numbers of 0 or more. | It skips the row. The page and the server log show the row number and the reason. |

## Project structure

```text
Makefile               One command to install, build and run
backend/
  config.ts            Settings: port, file paths, thresholds, period options
  server.ts            Express server: the API and the built page
  usage.ts             Data cleaning, filters, totals and highlights
  usage.test.ts        Tests
  data/services.json   Usage data
shared/types.ts        API types
frontend/
  vite.config.ts       React plugin and the /api proxy for development
  src/
    main.tsx, App.tsx
    api/  hooks/  components/  helpers/  constants/  types/  styles/
```
