# Changelog

## [1.0.0](https://github.com/kurapikac2/Salanman/releases/tag/v1.0.0)

First release of Salanman for a single flour mill.

### Sales and inventory

- Register customers with contract prices and credit limits. Freeze the price when creating an order.
- Require approval from a different director when an order exceeds the limit.
- Record lot receipts, quality holds and releases. Putting a lot on hold revokes its reservations.
- Track partial reservations, vehicle departures and customer handovers independently.

### Finance and reporting

- Calculate receivables per handover and apply payments to the oldest open amounts in the order.
- Record advances, reject duplicate payment references and correct payments with reversing entries.
- Print orders and download CSV reports for stock and sales.

### Operations

- Start with an empty database. Create the first director locally, then grant employees role-based write access.
- Inspect recent operations in the journal and invalidate active sessions when disabling an account.
- Run the HTTP integration test against a dedicated PostgreSQL test database.

### Limits

The release uses 50 kg bags, one lot per order and whole UZS. All signed-in staff can read commercial data. The packaged application requires the ASP.NET Core 10 runtime and PostgreSQL.
