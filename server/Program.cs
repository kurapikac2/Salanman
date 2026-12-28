using System.Net;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Salanman;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddDbContext<MillDb>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Mill")));
builder.Services.AddScoped<IOperations, Operations>();
builder.Services.AddScoped<IPasswordHasher<Staff>, PasswordHasher<Staff>>();
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("login", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 12, Window = TimeSpan.FromMinutes(1) }));
});
builder.Services.AddAuthentication("session").AddCookie("session", options =>
{
    options.Cookie.Name = "Salanman.Session";
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.HttpOnly = true;
    options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
    options.ExpireTimeSpan = TimeSpan.FromHours(8);
    options.Events.OnValidatePrincipal = async context =>
    {
        var db = context.HttpContext.RequestServices.GetRequiredService<MillDb>();
        var id = Actor(context.Principal!);
        var stamp = Guid.Parse(context.Principal!.FindFirstValue("stamp")!);
        if (!await db.Team.AnyAsync(x => x.Id == id && x.Stamp == stamp && !x.Disabled, context.HttpContext.RequestAborted))
            context.RejectPrincipal();
    };
});
builder.Services.AddAuthorization();
var app = builder.Build();
if (!EF.IsDesignTime)
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<MillDb>().Database.MigrateAsync();
}
app.UseExceptionHandler();
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["Content-Security-Policy"] = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
    if (ctx.Request.Path.StartsWithSegments("/api"))
    {
        ctx.Response.Headers.CacheControl = "no-store";
        if (ctx.Request.Method != "GET" && (ctx.Request.Headers["X-Salanman"] != "1"
            || ctx.Request.Headers["Sec-Fetch-Site"] == "cross-site"))
        {
            await Results.Problem(statusCode: 403, detail: "Проверьте источник запроса.").ExecuteAsync(ctx);
            return;
        }
    }
    try { await next(); }
    catch (Rejected ex) { await Results.Problem(statusCode: ex.Status, detail: ex.Message).ExecuteAsync(ctx); }
});
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapOpenApi().RequireAuthorization();
var api = app.MapGroup("/api");
api.MapGet("/session", async (ClaimsPrincipal principal, MillDb db, CancellationToken ct) =>
    TypedResults.Ok(new SessionResponse(principal.Identity?.IsAuthenticated == true, !await db.Team.AnyAsync(ct))))
    .WithSummary("Check session and whether initial setup is required");

api.MapPost("/session", async (LoginRequest request, HttpContext ctx, MillDb db,
    IPasswordHasher<Staff> hasher, CancellationToken ct) =>
{
    var login = Policy.Text(request.Login, 80).ToLowerInvariant();
    await using var tx = await db.Database.BeginTransactionAsync(ct);
    await Policy.Lock(db, ct);
    Staff user;
    if (request.Setup)
    {
        if (ctx.Connection.RemoteIpAddress is { } ip && !IPAddress.IsLoopback(ip))
            throw new Rejected("Настройте систему на локальном компьютере.", 403);
        if (await db.Team.AnyAsync(ct)) throw new Rejected("Настройка уже завершена. Войдите в систему.", 409);
        user = Policy.NewUser(login, request.Name, Policy.Director, request.Password, hasher);
        db.Team.Add(user);
        await db.SaveChangesAsync(ct);
    }
    else
    {
        var member = await db.Team.SingleOrDefaultAsync(s => s.Login == login, ct);
        if (member == null || member.Disabled || request.Password is not { Length: <= 128 }
            || hasher.VerifyHashedPassword(member, member.Hash, request.Password) == PasswordVerificationResult.Failed)
            throw new Rejected("Проверьте логин и пароль.", 401);
        user = member;
    }
    await tx.CommitAsync(ct);
    var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new Claim("stamp", user.Stamp.ToString())], "session");
    await ctx.SignInAsync("session", new ClaimsPrincipal(identity));
    return TypedResults.Ok(new SessionResponse(true, false));
}).RequireRateLimiting("login").WithSummary("Sign in or create the first director locally");

api.MapPost("/logout", async (HttpContext ctx) =>
{
    await ctx.SignOutAsync("session");
    return TypedResults.NoContent();
}).WithSummary("End the current session");

api.MapGet("/workspace", async (ClaimsPrincipal p, MillDb db, CancellationToken ct) =>
    TypedResults.Ok(await Workspace.Read(db, Actor(p), ct)))
    .RequireAuthorization().WithSummary("Read the consistent operating snapshot");

api.MapPost("/commands", async (Command input, ClaimsPrincipal p, IOperations operations, CancellationToken ct) =>
{
    await operations.Execute(input, Actor(p), ct);
    return TypedResults.NoContent();
}).RequireAuthorization().WithSummary("Validate and execute a versioned business operation");

app.Run();

static int Actor(ClaimsPrincipal principal) => int.Parse(principal.FindFirstValue(ClaimTypes.NameIdentifier)!);

/// <summary>Sign-in credentials, with a name only during first setup.</summary>
public sealed record LoginRequest(string Login, string Password, bool Setup = false, string? Name = null);
/// <summary>Current authentication and provisioning state.</summary>
public sealed record SessionResponse(bool SignedIn, bool Setup);
public partial class Program { }
