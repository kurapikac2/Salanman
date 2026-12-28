using Microsoft.EntityFrameworkCore;

namespace Salanman;

public sealed record Person(int Id, string Name, string Role, bool Disabled);
public sealed record ClientRow(int Id, string Name, string City, string Phone, long Limit, long Price);
public sealed record LotRow(int Id, string Grade, string Code, int Initial, bool Held);
public sealed record TripRow(int Id, int Day, int Qty, int? Delivered, string Vehicle, string Recipient);
public sealed record PayRow(int Id, int Day, long Amount, string Reference, int? Reverses);
public sealed record OrderRow(int Id, int Client, int Sku, int Day, int Qty, int Reserved, long Price, string Stage,
    bool Interrupted, bool Approved, TripRow[] Trips, PayRow[] Payments);
public sealed record History(int Id, DateTimeOffset At, string Description, string Actor, int? SaleId);

/// <summary>One consistent read of the single-site workspace, including its revision.</summary>
public sealed record Workspace(Person Me, int Day, int Revision, Person[] Team, ClientRow[] Customers,
    LotRow[] Lots, OrderRow[] Orders, History[] Journal)
{
    public static async Task<Workspace> Read(MillDb db, int actor, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var team = await db.Team.OrderBy(x => x.Id).Select(x => new Person(x.Id, x.Name, x.Role, x.Disabled)).ToArrayAsync(ct);
        var me = team.Single(x => x.Id == actor);
        var clients = await db.Customers.OrderBy(x => x.Id).Select(x => new ClientRow(
            x.Id, x.Name, x.City, x.Phone, x.Limit, x.Price)).ToArrayAsync(ct);
        var lots = await db.Lots.OrderBy(x => x.Id).Select(x => new LotRow(x.Id, x.Grade, x.Code, x.Initial, x.Held)).ToArrayAsync(ct);
        var orders = await db.Sales.AsNoTracking().AsSplitQuery().OrderByDescending(x => x.Id)
            .Select(o => new OrderRow(o.Id, o.CustomerId, o.LotId, o.Day, o.Qty, o.Reserved, o.Price, o.Stage,
                o.Interrupted, o.Approved, o.Trips.OrderBy(t => t.Id)
                .Select(t => new TripRow(t.Id, t.Day, t.Qty, t.Delivered, t.Vehicle, t.Recipient)).ToArray(),
                o.Payments.OrderBy(p => p.Id)
                .Select(p => new PayRow(p.Id, p.Day, p.Amount, p.Reference, p.Reverses)).ToArray())).ToArrayAsync(ct);
        var journal = await (from e in db.Journal
                             join s in db.Team on e.StaffId equals s.Id
                             orderby e.Id descending
                             select new History(e.Id, e.At, e.Description, s.Name, e.SaleId)).Take(200).ToArrayAsync(ct);
        await tx.CommitAsync(ct);
        return new Workspace(me, Policy.Today, journal.FirstOrDefault()?.Id ?? 0, me.Role == Policy.Director ? team : [],
            clients, lots, orders, journal);
    }
}
