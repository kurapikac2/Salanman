using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Salanman;

/// <summary>One operation on the current mill. The server supplies the actor and day.</summary>
public sealed record Command(Guid RequestId, int Revision, string Action, int Id = 0,
    int Client = 0, int Sku = 0, int Index = 0, long Amount = 0, long Price = 0,
    long Limit = 0, string? Name = null, string? City = null, string? Phone = null,
    string? Note = null, string? Login = null, string? Role = null, string? Password = null,
    string? CurrentPassword = null);

public sealed class Rejected(string message, int status = 422) : Exception(message)
{
    public int Status { get; } = status;
}

public static class Policy
{
    public const string Director = "Директор";
    public static string RoleFor(string action) => action switch
    {
        "client" or "edit" or "create" or "confirm" or "reserve" or "unreserve" or "cancel" => "Менеджер",
        "ship" or "lot" => "Кладовщик",
        "deliver" => "Логист",
        "hold" or "release" => "Лаборант",
        "pay" or "reverse" => "Бухгалтер",
        "user" or "disable" or "approve" => Director,
        "password" => "",
        _ => throw new Rejected("Неизвестное действие.")
    };

    public static string Text(string? value, int max, bool optional = false)
    {
        var s = value?.Trim() ?? "";
        if ((!optional && s.Length == 0) || s.Length > max || s.Any(char.IsControl))
            throw new Rejected($"Проверьте текстовые поля. Максимум {max} символов.");
        return s;
    }

    public static string Password(string? password) => password is { Length: >= 12 and <= 128 }
        && !string.IsNullOrWhiteSpace(password) ? password : throw new Rejected("Пароль должен содержать от 12 до 128 символов.");

    public static Staff NewUser(string? login, string? name, string? role, string? password, IPasswordHasher<Staff> hasher)
    {
        if (role is not (Director or "Менеджер" or "Кладовщик" or "Логист" or "Бухгалтер" or "Лаборант"))
            throw new Rejected("Неизвестная роль.");
        var user = new Staff { Login = Text(login, 80).ToLowerInvariant(), Name = Text(name, 100), Role = role };
        user.Hash = hasher.HashPassword(user, Password(password));
        return user;
    }

    public static int Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeBySystemTimeZoneId(
        DateTimeOffset.UtcNow, "Asia/Tashkent").DateTime).DayNumber - DateOnly.FromDateTime(DateTime.UnixEpoch).DayNumber;

    // All writers take the same transaction-scoped lock before reading availability or the credit balance.
    public static Task Lock(MillDb db, CancellationToken ct) =>
        db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(72419061)", ct);
}

public interface IOperations
{
    Task Execute(Command command, int actor, CancellationToken ct);
}

public sealed class Operations(MillDb db, IPasswordHasher<Staff> hasher) : IOperations
{
    private static int Quantity(long n) => n is > 0 and <= 1_000_000 ? (int)n : throw new Rejected("Проверьте количество мешков.");
    private static Rejected Missing() => new("Объект не найден.", 404);
    private static Rejected Conflict(string message) => new(message, 409);

    public async Task Execute(Command c, int actor, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await Policy.Lock(db, ct);
        var user = await db.Team.SingleOrDefaultAsync(u => u.Id == actor && !u.Disabled, ct) ?? throw new Rejected("Сеанс завершён.", 401);
        var role = Policy.RoleFor(c.Action);
        if (role != "" && user.Role != Policy.Director && user.Role != role)
            throw new Rejected($"Требуется роль «{role}».", 403);
        if (c.RequestId == Guid.Empty) throw new Rejected("Нет идентификатора операции.");
        var fingerprint = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(
            c with { Password = null, CurrentPassword = null })));
        var prior = await db.Journal.SingleOrDefaultAsync(e => e.RequestId == c.RequestId, ct);
        if (prior != null)
        {
            if (prior.StaffId != actor || prior.Fingerprint != fingerprint || c.Action is "password" or "user")
                throw Conflict("Ключ операции уже использован.");
            return;
        }
        if ((await db.Journal.MaxAsync(e => (int?)e.Id, ct) ?? 0) != c.Revision)
            throw Conflict("Данные изменились. Обновите страницу и проверьте остатки перед повтором.");

        var (description, order) = c.Action switch
        {
            "user" or "disable" or "password" => (await Account(c, user, ct), (Sale?)null),
            "client" or "edit" => (await Client(c, ct), null),
            "lot" or "hold" or "release" => (await Inventory(c, ct), null),
            _ => await Order(c, actor, ct)
        };
        await db.SaveChangesAsync(ct);
        db.Journal.Add(new Entry
        {
            RequestId = c.RequestId,
            StaffId = actor,
            Fingerprint = fingerprint,
            Description = description,
            SaleId = order?.Id
        });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    private async Task<string> Account(Command c, Staff user, CancellationToken ct)
    {
        if (c.Action == "password")
        {
            if (hasher.VerifyHashedPassword(user, user.Hash, c.CurrentPassword ?? "") == PasswordVerificationResult.Failed)
                throw new Rejected("Неверный текущий пароль.");
            user.Hash = hasher.HashPassword(user, Policy.Password(c.Password));
            user.Stamp = Guid.NewGuid();
            return "Изменён пароль";
        }
        if (c.Action == "disable")
        {
            if (c.Id == user.Id) throw new Rejected("Нельзя отключить себя.");
            var target = await db.Team.FindAsync([c.Id], ct) ?? throw Missing();
            target.Disabled = !target.Disabled;
            target.Stamp = Guid.NewGuid();
            return (target.Disabled ? "Доступ закрыт · " : "Доступ открыт · ") + target.Name;
        }
        var member = Policy.NewUser(c.Login, c.Name, c.Role, c.Password, hasher);
        if (await db.Team.AnyAsync(u => u.Login == member.Login, ct)) throw new Rejected("Логин уже занят.");
        db.Team.Add(member);
        return $"Сотрудник · {member.Name} · {member.Role}";
    }

    private async Task<string> Client(Command c, CancellationToken ct)
    {
        if (c.Price is < 1 or > 100_000_000 || c.Limit is < 0 or > 100_000_000_000)
            throw new Rejected("Проверьте цену и лимит.");
        var name = Policy.Text(c.Name, 100);
        var x = c.Action == "client" ? new Customer { Name = name } : await db.Customers.FindAsync([c.Id], ct) ?? throw Missing();
        if (await db.Customers.AnyAsync(v => v.Id != x.Id && v.Name.ToLower() == name.ToLower(), ct))
            throw new Rejected("Клиент с таким названием уже есть.");
        if (x.Id == 0) db.Customers.Add(x);
        x.Name = name;
        x.City = Policy.Text(c.City, 80);
        x.Phone = Policy.Text(c.Phone, 40, true);
        x.Limit = c.Limit;
        x.Price = c.Price;
        return $"Клиент · {x.Name} · цена {x.Price} · лимит {x.Limit}";
    }

    private async Task<string> Inventory(Command c, CancellationToken ct)
    {
        if (c.Action == "lot")
        {
            var code = Policy.Text(c.Note, 48).ToUpperInvariant();
            if (await db.Lots.AnyAsync(l => l.Code == code, ct)) throw new Rejected("Партия уже существует.");
            db.Lots.Add(new Lot { Code = code, Grade = Policy.Text(c.Name, 64), Initial = Quantity(c.Amount) });
            return $"Приход · {code} · {c.Amount} меш. · карантин";
        }
        var lot = await db.Lots.FindAsync([c.Sku], ct) ?? throw Missing();
        if (lot.Held == (c.Action == "hold")) throw Conflict("Проверьте статус партии.");
        lot.Held = !lot.Held;
        if (lot.Held)
        {
            var orders = await db.Sales.Where(o => o.LotId == lot.Id && o.Reserved > 0).ToListAsync(ct);
            foreach (var order in orders) { order.Reserved = 0; order.Interrupted = true; }
        }
        return (lot.Held ? "Карантин" : "Допуск") + $" · {lot.Code} · {Policy.Text(c.Note, 150)}";
    }

    private IQueryable<Sale> Sales => db.Sales.Include(o => o.Trips).Include(o => o.Payments).AsSplitQuery();

    private async Task<(string, Sale?)> Order(Command c, int actor, CancellationToken ct)
    {
        int day = Policy.Today;
        if (c.Action == "create")
        {
            var customer = await db.Customers.FindAsync([c.Client], ct) ?? throw Missing();
            var batch = await db.Lots.FindAsync([c.Sku], ct) ?? throw Missing();
            var created = new Sale
            {
                CustomerId = customer.Id,
                LotId = batch.Id,
                Price = customer.Price,
                Qty = Quantity(c.Amount),
                Day = day,
                CreatedBy = actor
            };
            db.Sales.Add(created);
            return ($"Создан заказ · {customer.Name} · {batch.Code} · {c.Amount} меш.", created);
        }
        var o = await Sales.SingleOrDefaultAsync(x => x.Id == c.Id, ct) ?? throw Missing();
        var client = await db.Customers.FindAsync([o.CustomerId], ct) ?? throw Missing();
        var lot = await db.Lots.FindAsync([o.LotId], ct) ?? throw Missing();
        if (c.Action == "cancel" && o.Stage != "cancelled" && o.Trips.Count == 0)
        {
            o.Stage = "cancelled"; o.Reserved = 0; o.Interrupted = false;
            return ("Заказ отменён · " + Policy.Text(c.Note, 150), o);
        }
        if (c.Action == "approve" && o.Stage == "review")
        {
            if (o.CreatedBy == actor) throw new Rejected("Согласование должен выполнить другой директор.", 403);
            o.Stage = "active"; o.Approved = true;
            return ("Превышение лимита согласовано", o);
        }
        if (c.Action is "confirm" or "ship")
        {
            var others = await Sales.Where(x => x.CustomerId == client.Id && x.Stage == "active" && x.Id != o.Id).ToListAsync(ct);
            var excess = others.Sum(x => x.Exposure) + o.Exposure > client.Limit;
            if (c.Action == "confirm" && o.Stage == "draft")
            {
                o.Stage = excess ? "review" : "active";
                return (excess ? "Запрошено согласование лимита" : "Заказ подтверждён", o);
            }
            if (c.Action == "ship" && ((excess && !o.Approved) || o.Overdue(day) || others.Any(x => x.Overdue(day))))
                throw new Rejected("Выезд заблокирован. Проверьте просрочку и кредитный лимит.");
        }
        if (o.Stage != "active") throw Conflict("Заказ не активен.");
        if (lot.Held && c.Action is "reserve" or "ship" or "deliver") throw Conflict("Партия на карантине.");
        switch (c.Action)
        {
            case "reserve":
                var qty = Quantity(c.Amount);
                int used = await db.Sales.Where(x => x.LotId == lot.Id).SumAsync(x => x.Reserved, ct)
                    + await db.Trips.Where(t => db.Sales.Any(x => x.Id == t.SaleId && x.LotId == lot.Id)).SumAsync(t => t.Qty, ct);
                if (qty > lot.Initial - used || qty > o.Qty - o.Shipped - o.Reserved) throw Conflict("Недостаточный остаток.");
                o.Reserved += qty;
                o.Interrupted = false;
                return ($"Резерв · {qty} меш.", o);
            case "unreserve" when o.Reserved > 0:
                o.Reserved = 0;
                return ("Резерв снят", o);
            case "ship":
                var q = Quantity(c.Amount);
                if (q > o.Reserved) throw Conflict("Недостаточно резерва.");
                o.Reserved -= q;
                o.Trips.Add(new Trip { Day = day, Qty = q, Vehicle = Policy.Text(c.Note, 80) });
                return ($"Выезд · {q} меш. · {c.Note}", o);
            case "deliver":
                var trip = o.Trips.SingleOrDefault(t => t.Id == c.Index) ?? throw Missing();
                if (trip.Delivered != null) throw Conflict("Товар уже передан.");
                trip.Delivered = day;
                trip.Recipient = Policy.Text(c.Note, 100);
                return ($"Передача · {trip.Qty} меш. · {trip.Recipient}", o);
            case "pay":
                if (o.Balance <= 0 || c.Amount is <= 0 or > 100_000_000_000) throw new Rejected("Проверьте сумму и долг.");
                var reference = Policy.Text(c.Note, 80).ToUpperInvariant();
                if (reference.StartsWith("~") || await db.Payments.AnyAsync(p => p.Reference == reference, ct))
                    throw Conflict("Проверьте номер платежа. Повторное проведение запрещено.");
                o.Payments.Add(new Payment { Amount = c.Amount, Day = day, Reference = reference });
                return ($"Оплата · {reference} · {c.Amount} UZS", o);
            case "reverse":
                var payment = o.Payments.SingleOrDefault(p => p.Id == c.Index && p.Amount > 0) ?? throw Missing();
                if (o.Payments.Any(p => p.Reverses == payment.Id)) throw Conflict("Платёж уже отменён.");
                o.Payments.Add(new Payment { Amount = -payment.Amount, Day = day, Reverses = payment.Id, Reference = $"~{payment.Id}" });
                return ($"Сторно · {payment.Reference} · {Policy.Text(c.Note, 150)}", o);
            default: throw Conflict("Проверьте состояние заказа.");
        }
    }
}
