# Salanman

A single-site flour mill CRM for Russian-speaking sales, warehouse and finance teams. An order connects a customer, a lot of flour, warehouse reservations, trips and receipts. Dispatch moves goods into transit. Only a confirmed handover creates a receivable.

**ASP.NET Core 10 · EF Core · PostgreSQL · React · TypeScript · Vite**

![First-run setup for an empty Salanman installation](docs/setup.png)

## Start on Windows

Install the .NET 10 SDK, Node.js 24, PowerShell 7 and the PostgreSQL server binaries. Run these commands from the project directory.

```powershell
npm ci
./scripts/start.ps1 -PgBin 'C:\Program Files\PostgreSQL\17\bin'
```

Use the path to your own PostgreSQL installation. When the binaries are already on PATH, omit -PgBin. Open [Salanman](http://127.0.0.1:5188) and create the first director account. No default login, customers, orders or inventory are installed.

The Windows helper starts an isolated loopback PostgreSQL cluster on port 55483. The data directory and Windows user-protected credential are under %LOCALAPPDATA%/Salanman/pg-55483, outside the source tree. The local helper uses a cluster administrator account and is intended for single-machine development. Ctrl+C stops the web app. To stop the local database, run pg_ctl stop with -D pointing to that cluster’s data directory.

## Use an existing PostgreSQL installation

Provide **ConnectionStrings__Mill** through the process environment or a local secret manager. Use a dedicated empty database. Startup applies the included EF Core migrations. The database user must be able to create tables in the target schema.

```sh
npm ci
npm run build
dotnet run --project server --no-launch-profile --urls http://127.0.0.1:5188
```

The frontend build writes to server/wwwroot. For hot reload, run npm start for the API on port 5189, then npm run dev in a second terminal. Vite proxies /api locally.

## First transaction

1. **Клиенты** — create a customer, enter their price per 50 kg bag and credit limit in whole UZS.
2. **Склад** — receive a lot by its unique code. New lots are quarantined. Record the basis for releasing a lot before reserving it.
3. **Заказы** — create and confirm the order. The price is frozen at creation. When the credit limit is exceeded, a director other than the order creator must approve it.
4. **Рейсы** — reserve bags and dispatch all or part of the reservation against a vehicle. Record the recipient at handover. Each handover has a 14-day payment term.
5. **Финансы** — enter a payment with its unique reference. Payments settle the oldest handovers within the order first. Surplus stays on that order as an advance. Reverse an erroneous receipt with a reason.
6. **Журнал** — review the last 200 recorded operations. Order printouts and CSV exports are available from the order, finance and stock screens.

The profile menu manages passwords and employee access. Ctrl+K searches by company, order or lot. Use the refresh button to retrieve changes made in another session.

## Data and access

All signed-in users share a single workspace and can **read commercial data**. Roles control the operations they can perform. Only directors see the staff roster. Disabling an account invalidates its existing sessions.

| Role | Write access |
| --- | --- |
| Директор | All operations, employee administration and credit approval |
| Менеджер | Customer terms, order creation, confirmation, cancellation before dispatch and reservations |
| Кладовщик | Lot receipt and dispatch |
| Лаборант | Release or quarantine a lot |
| Логист | Confirm physical handover |
| Бухгалтер | Post and reverse payments |

A command carries a request ID and a workspace revision. The server serializes writes per installation using a transaction-scoped PostgreSQL advisory lock. A stale revision requires a fresh read. A retry of a recorded business command with the same ID and payload cannot create a second movement. Stock, role, credit and document checks run on the server.

The authenticated schema is available at /openapi/v1.json. See [HTTP requests](server/Salanman.http), [business operations](server/Operations.cs) and [the database model](server/Database.cs).

## Verification

Set **SALANMAN_TEST_DB** to a separate PostgreSQL database whose name ends in _test. The Windows helper configures this for the current shell when run directly.

```powershell
./scripts/postgres.ps1 -PgBin 'C:\Program Files\PostgreSQL\17\bin'
npm run build
dotnet test Salanman.slnx -c Release
```

The HTTP integration test creates an isolated schema, exercises competing reservations, access restrictions, quarantine, partial deliveries, payments, reversals and session revocation, then drops only its own schema. The GitHub Actions workflow supports pull requests and manual runs.

## Operating limits

This release covers finished flour sold by one business, one lot per order, fixed 50 kg bags, whole UZS and Asia/Tashkent trading dates. Reports use confirmed transfers and recorded payments. The UI reads an operating snapshot, so validate data volumes before expanding beyond one site.

This is a local application. Before network use, provision the first account locally, restrict database privileges, configure HTTPS, persistent data-protection keys, backups and recovery tests, and review read access with the business. Grain procurement, milling, scale integration, statutory accounting and external messaging are outside this release.

[Third-party notices](THIRD-PARTY.txt)
