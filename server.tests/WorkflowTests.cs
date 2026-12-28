using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Hosting;
using Npgsql;
using Salanman;
using Xunit;

public class WorkflowTests
{
    [Fact]
    public void TermsIncludeFourteenthDayAndAccountForReversals()
    {
        var order = new Sale { Price = 100, Qty = 10, Trips = [new() { Delivered = 1, Qty = 10 }] };
        Assert.False(order.Overdue(15));
        Assert.True(order.Overdue(16));
        order.Payments.Add(new() { Amount = 1050 });
        Assert.Equal(-50, order.Balance);
        Assert.False(order.Overdue(16));
        order.Payments.Add(new() { Amount = -1050 });
        Assert.Equal(1000, order.Balance);
    }

    [Fact]
    public async Task EmptyInstallToSettlementViaHttp()
    {
        var connection = Environment.GetEnvironmentVariable("SALANMAN_TEST_DB")
            ?? throw new InvalidOperationException("Set SALANMAN_TEST_DB to a separate PostgreSQL database ending in _test.");
        var builder = new NpgsqlConnectionStringBuilder(connection);
        if (builder.Database?.EndsWith("_test", StringComparison.Ordinal) != true) throw new InvalidOperationException("Expected a test database.");
        var schema = "qa_" + Guid.NewGuid().ToString("N");
        await using var pg = new NpgsqlConnection(connection);
        await pg.OpenAsync();
        await new NpgsqlCommand($"CREATE SCHEMA {schema}", pg).ExecuteNonQueryAsync();
        try
        {
            builder.SearchPath = schema;
            await using var app = new WebApplicationFactory<Program>().WithWebHostBuilder(
                host => host.UseSetting("ConnectionStrings:Mill", builder.ConnectionString));
            using var browser = app.CreateClient();
            browser.DefaultRequestHeaders.Add("X-Salanman", "1");
            Assert.Equal(HttpStatusCode.Unauthorized, (await browser.GetAsync("/api/workspace")).StatusCode);
            var password = Guid.NewGuid().ToString("N");
            var login = new LoginRequest("operator", password, true, "Operator");
            (await browser.PostAsJsonAsync("/api/session", login)).EnsureSuccessStatusCode();
            Assert.Equal(HttpStatusCode.Conflict, (await browser.PostAsJsonAsync("/api/session", login)).StatusCode);
            async Task<Workspace> Read() => (await browser.GetFromJsonAsync<Workspace>("/api/workspace"))!;
            var state = await Read();
            Assert.Empty(state.Customers);
            Assert.Empty(state.Orders);
            Assert.Empty(state.Lots);

            Command Op(string action, long amount = 0, string? note = null, int index = 0) =>
                new(Guid.NewGuid(), state.Revision, action, Id: 1, Client: 1, Sku: 1, Amount: amount, Note: note, Index: index);
            async Task Apply(Command c, HttpStatusCode expected = HttpStatusCode.NoContent)
            {
                using var res = await browser.PostAsJsonAsync("/api/commands", c);
                Assert.Equal(expected, res.StatusCode);
                state = await Read();
            }
            await Apply(Op("client") with { Name = "Customer", City = "City", Price = 220000, Limit = 150000000 });
            await Apply(Op("lot", 500, "lot-1") with { Name = "Flour" });
            await Apply(Op("create", 500));
            await Apply(Op("confirm"));
            await Apply(Op("reserve", 500), HttpStatusCode.Conflict);
            await Apply(Op("release", note: "QA"));
            await Apply(Op("reserve", 501), HttpStatusCode.Conflict);
            var attempts = await Task.WhenAll(Enumerable.Range(0, 2).Select(_ => browser.PostAsJsonAsync("/api/commands", Op("reserve", 500))));
            Assert.Single(attempts, r => r.StatusCode == HttpStatusCode.NoContent);
            Assert.Single(attempts, r => r.StatusCode == HttpStatusCode.Conflict);
            state = await Read();
            await Apply(Op("hold", note: "QA"));
            Assert.Equal(0, state.Orders.Single().Reserved);
            await Apply(Op("release", note: "QA"));
            await Apply(Op("reserve", 500));
            await Apply(Op("ship", 300, "Truck"));
            Assert.Null(state.Orders[0].Trips[0].Delivered);
            await Apply(Op("deliver", note: "Buyer", index: 1));
            var receipt = Op("pay", 40000000, "payment-1");
            await Apply(receipt);
            await Apply(receipt);
            await Apply(receipt with { Amount = 2 }, HttpStatusCode.Conflict);
            await Apply(Op("pay", 40000000, "payment-1"), HttpStatusCode.Conflict);
            await Apply(Op("ship", 200, "Truck"));
            await Apply(Op("deliver", note: "Buyer", index: 2));
            await Apply(Op("pay", 80000000, "payment-2"));
            var order = state.Orders.Single();
            Assert.Equal(10000000, order.Payments.Sum(p => p.Amount) - order.Price * order.Trips.Sum(t => t.Qty));
            await Apply(Op("reverse", note: "Correction", index: 2));
            await Apply(Op("reverse", note: "Correction", index: 2), HttpStatusCode.Conflict);
            Assert.Equal(40000000, state.Orders.Single().Payments.Sum(p => p.Amount));
            await Apply(Op("client") with { Name = "Second customer", City = "City", Price = 220000, Limit = 1 });
            await Apply(Op("create", 10) with { Client = 2 });
            await Apply(Op("confirm") with { Id = 2 });
            Assert.Equal("review", state.Orders.First().Stage);
            await Apply(Op("approve") with { Id = 2 }, HttpStatusCode.Forbidden);
            await Apply(Op("cancel", note: "Cancelled") with { Id = 2 });
            Assert.Equal("cancelled", state.Orders.First().Stage);
            await Apply(Op("user") with { Login = "warehouse", Name = "Worker", Role = "Кладовщик", Password = password });
            using var worker = app.CreateClient();
            worker.DefaultRequestHeaders.Add("X-Salanman", "1");
            (await worker.PostAsJsonAsync("/api/session", new LoginRequest("warehouse", password))).EnsureSuccessStatusCode();
            Assert.Equal(HttpStatusCode.Forbidden, (await worker.PostAsJsonAsync("/api/commands", Op("pay", 1, "denied"))).StatusCode);
            await Apply(Op("disable") with { Id = state.Team.Single(x => x.Name == "Worker").Id });
            Assert.Equal(HttpStatusCode.Unauthorized, (await worker.GetAsync("/api/workspace")).StatusCode);
        }
        finally
        {
            await new NpgsqlCommand($"DROP SCHEMA {schema} CASCADE", pg).ExecuteNonQueryAsync();
        }
    }
}
