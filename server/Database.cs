using Microsoft.EntityFrameworkCore;

namespace Salanman;

public sealed class Staff
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Login { get; set; }
    public required string Role { get; set; }
    public string Hash { get; set; } = "";
    public bool Disabled { get; set; }
    public Guid Stamp { get; set; } = Guid.NewGuid();
}

public sealed class Customer
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public string City { get; set; } = "";
    public string Phone { get; set; } = "";
    public long Price { get; set; }
    public long Limit { get; set; }
}

public sealed class Lot
{
    public int Id { get; set; }
    public required string Code { get; set; }
    public required string Grade { get; set; }
    public int Initial { get; set; }
    public bool Held { get; set; } = true;
}

public sealed class Sale
{
    public int Id { get; set; }
    public int CustomerId { get; set; }
    public int LotId { get; set; }
    public int CreatedBy { get; set; }
    public int Qty { get; set; }
    public int Reserved { get; set; }
    public bool Interrupted { get; set; }
    public bool Approved { get; set; }
    public int Day { get; set; }
    public string Stage { get; set; } = "draft";
    public long Price { get; set; }
    public List<Trip> Trips { get; set; } = [];
    public List<Payment> Payments { get; set; } = [];

    public int Shipped => Trips.Sum(t => t.Qty);
    public long Paid => Payments.Sum(p => p.Amount);
    public long Exposure => Math.Max(0L, Qty * Price - Paid);
    public long Balance => Trips.Where(t => t.Delivered.HasValue).Sum(t => t.Qty * Price) - Paid;
    public bool Overdue(int day) => Trips.Where(t => t.Delivered < day - 14).Sum(t => t.Qty * Price) > Paid;
}

public sealed class Trip
{
    public int Id { get; set; }
    public int SaleId { get; set; }
    public int Qty { get; set; }
    public int Day { get; set; }
    public int? Delivered { get; set; }
    public string Vehicle { get; set; } = "";
    public string Recipient { get; set; } = "";
}

public sealed class Payment
{
    public int Id { get; set; }
    public int SaleId { get; set; }
    public int Day { get; set; }
    public long Amount { get; set; }
    public string Reference { get; set; } = "";
    public int? Reverses { get; set; }
}

public sealed class Entry
{
    public int Id { get; set; }
    public Guid RequestId { get; set; }
    public int StaffId { get; set; }
    public required string Fingerprint { get; set; }
    public DateTimeOffset At { get; set; } = DateTimeOffset.UtcNow;
    public required string Description { get; set; }
    public int? SaleId { get; set; }
}

public sealed class MillDb(DbContextOptions<MillDb> options) : DbContext(options)
{
    public DbSet<Staff> Team => Set<Staff>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Lot> Lots => Set<Lot>();
    public DbSet<Sale> Sales => Set<Sale>();
    public DbSet<Trip> Trips => Set<Trip>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Entry> Journal => Set<Entry>();

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<Staff>().HasIndex(u => u.Login).IsUnique();
        m.Entity<Lot>().HasIndex(l => l.Code).IsUnique();
        m.Entity<Lot>().ToTable(t => t.HasCheckConstraint("positive_lot", "\"Initial\" > 0"));
        var sale = m.Entity<Sale>();
        sale.HasOne<Customer>().WithMany().HasForeignKey(o => o.CustomerId);
        sale.HasOne<Lot>().WithMany().HasForeignKey(o => o.LotId);
        sale.HasOne<Staff>().WithMany().HasForeignKey(o => o.CreatedBy);
        sale.HasIndex(o => o.Stage);
        sale.ToTable(t => t.HasCheckConstraint("valid_stock", "\"Qty\" > 0 AND \"Price\" > 0 AND \"Reserved\" BETWEEN 0 AND \"Qty\""));
        m.Entity<Payment>().HasIndex(p => p.Reverses).IsUnique();
        m.Entity<Payment>().HasIndex(p => p.Reference).IsUnique();
        m.Entity<Entry>().HasOne<Staff>().WithMany().HasForeignKey(e => e.StaffId);
        m.Entity<Entry>().HasIndex(e => e.RequestId).IsUnique();
        m.Entity<Entry>().HasIndex(e => e.SaleId);
    }
}
