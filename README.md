![Salanman · Flour mill CRM for sales, stock and dispatch](docs/banner.png)

<p align="center">
  <a href="https://github.com/kurapikac2/Salanman/releases/latest"><strong>Download release</strong></a> &nbsp; · &nbsp;
  <a href="#run-locally">Quick start</a> &nbsp; · &nbsp;
  <a href="#inside-the-application">Architecture</a> &nbsp; · &nbsp;
  <a href="docs/guide.md">User guide</a> &nbsp; · &nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

**Salanman** helps a flour mill track which bags are available, which truck took them and how much the customer owes. Sales, warehouse and finance staff work from the same order in a Russian-language interface.

[![Salanman product film. A partial delivery moves 300 of 500 bags from reserved to delivered.](docs/demo.gif)](https://github.com/kurapikac2/Salanman/releases/download/v1.0.0/Salanman.mp4)

**[Download the 22-second film](https://github.com/kurapikac2/Salanman/releases/download/v1.0.0/Salanman.mp4)** · MP4 · 1080p · 60 fps · [Static screenshots](#from-the-mill-to-the-customer)

The film uses an animated reconstruction with test data. The customer receives 300 bags at 220,000 UZS each, then pays 40 million UZS. That leaves 26 million UZS due. A new installation starts empty.

<p align="center"><img src="docs/stack.png" width="690" alt="ASP.NET Core 10, EF Core 10, PostgreSQL, React 19, TypeScript and xUnit"></p>

## From the mill to the customer

A truck can leave the warehouse hours before the customer accepts the flour. Salanman records both events. **Dispatch reduces stock. Handover creates a receivable.** One order can travel on several trucks, each with its own payment deadline.

[![Empty workspace with shortcuts to the first customer, inventory and orders](docs/overview.png)](docs/overview.png)

| [Add a customer](docs/customer.png) | [Receive a lot](docs/intake.png) |
| :---: | :---: |
| [![Customer terms and credit limit](docs/customer.png)](docs/customer.png) | [![Flour grade, lot code and bag count](docs/intake.png)](docs/intake.png) |

[First-run setup](docs/setup.png) · [Mobile workspace](docs/mobile.png) · [Walk through the first order](docs/guide.md#first-transaction)

## Inside the application

![React exchanges HTTP requests with ASP.NET Core. EF Core persists changes in PostgreSQL. Each write checks permissions, request ID and revision before committing changes with a journal entry.](docs/architecture.png)

| Question | Design decision | Code |
| --- | --- | --- |
| Can two clerks reserve the same bags? | The server serializes writes with a transaction-scoped advisory lock. A stale workspace revision gets HTTP 409. | [Command handler](server/Operations.cs) |
| What if a payment is submitted twice? | Replaying a recorded payment command with the same ID and payload leaves the balance unchanged. A unique payment reference also protects against a second submission under a new ID. | [Database constraints](server/Database.cs) |
| Can a partially shipped order be overdue? | Each confirmed handover starts a 14-day term. Receipts settle earlier handovers first within the order. Corrections use reversing entries. | [Order calculations](src/model.ts) |
| How does the dashboard stay consistent? | A repeatable-read transaction loads one snapshot of customers, lots, orders and journal entries. | [Workspace query](server/Workspace.cs) |

**Trade-off.** One write lock and a full workspace snapshot keep the single-site model simple. At higher write volumes, measure lock contention and snapshot size before introducing finer-grained locks or paginated reads.

## Run locally

Use the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0), Node.js 24 and PostgreSQL. On Windows, open PowerShell 7 at the repository root with PostgreSQL’s bin directory on PATH.

```powershell
npm ci
./scripts/start.ps1
```

Open [localhost on port 5188](http://127.0.0.1:5188) and create the first director account. The database starts empty. The helper creates an isolated PostgreSQL cluster on the loopback interface.

For a custom PostgreSQL path, an existing database, or frontend hot reload, see the [setup guide](docs/guide.md). The [compiled release](https://github.com/kurapikac2/Salanman/releases/latest) includes the web client and runs without Node.js.

## Verify the workflow

The [xUnit suite](server.tests/WorkflowTests.cs) checks the payment deadline boundary and exercises the HTTP API against PostgreSQL. Its integration test sends two competing reservation requests and expects exactly one success and one conflict. It also checks quarantine, split delivery, duplicate payments, reversals and revoked access.

```powershell
./scripts/postgres.ps1
npm run build
dotnet test Salanman.slnx -c Release
```

When using your own database server, set `SALANMAN_TEST_DB` to a separate database ending in `_test`. The test creates a unique schema and removes that schema when it finishes.

## Scope

One mill, one lot per order, 50 kg bags, whole UZS and Asia/Tashkent trading dates. All employees can read commercial data. Roles limit writes. The [access matrix and operating limits](docs/guide.md#data-and-access) describe what to review before using real company data or connecting a network.

[API examples](server/Salanman.http) · [Verification workflow](.github/workflows/verify.yml) · [Third-party notices](THIRD-PARTY.txt)
