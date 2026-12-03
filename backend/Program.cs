using System.IO.Compression;
using BlackoutMap.Clients;
using BlackoutMap.Repositories;
using BlackoutMap.Services;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Net.Http.Headers;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();

builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.Providers.Add<BrotliCompressionProvider>();
    options.Providers.Add<GzipCompressionProvider>();
});

builder.Services.Configure<BrotliCompressionProviderOptions>(options =>
{
    options.Level = CompressionLevel.Fastest;
});

builder.Services.Configure<GzipCompressionProviderOptions>(options =>
{
    options.Level = CompressionLevel.Fastest;
});

var connString = builder.Configuration.GetConnectionString("DefaultConnection")
                 ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");

builder.Services.AddNpgsqlDataSource(connString);

builder.Services.AddHttpClient<IScheduleClient, ScheduleClient>(client =>
{
    client.BaseAddress = new Uri("https://be-svitlo.oe.if.ua/");
    client.Timeout = TimeSpan.FromSeconds(15);
    client.DefaultRequestHeaders.Add("User-Agent", "BlackoutMap/1.0");
});

builder.Services.AddMemoryCache();

builder.Services.AddScoped<IScheduleService, ScheduleService>();
builder.Services.AddScoped<IMapRepository, MapRepository>();
builder.Services.AddScoped<IMapService, MapService>();

builder.Services.AddHostedService<CacheWarmupService>();

var app = builder.Build();

app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
});

app.UseResponseCompression();

var contentTypeProvider = new FileExtensionContentTypeProvider();
contentTypeProvider.Mappings[".pmtiles"] = "application/vnd.pmtiles";
contentTypeProvider.Mappings[".pbf"] = "application/x-protobuf";
contentTypeProvider.Mappings[".mjs"] = "application/javascript";

app.UseDefaultFiles();

app.UseStaticFiles(new StaticFileOptions
{
    ContentTypeProvider = contentTypeProvider,
    OnPrepareResponse = ctx =>
    {
        var path = ctx.Context.Request.Path.Value ?? string.Empty;
        
        if (path.EndsWith("index.html", StringComparison.OrdinalIgnoreCase))
        {
            ctx.Context.Response.Headers[HeaderNames.CacheControl] = "no-cache, no-store, must-revalidate";
            return;
        }
        
        if (path.EndsWith(".pmtiles", StringComparison.OrdinalIgnoreCase) ||
            path.EndsWith(".pbf", StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith("/assets/", StringComparison.OrdinalIgnoreCase))
        {
            ctx.Context.Response.Headers[HeaderNames.CacheControl] = "public,max-age=2592000,immutable";
        }
    }
});

if (app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

/*if (app.Environment.IsDevelopment())
{
    app.MapPost("/seed", async (CancellationToken ct) =>
    {
        var filePath = Path.Combine(app.Environment.ContentRootPath, "queues", "queues.xlsx");

        if (!File.Exists(filePath))
            return Results.NotFound($"Файл не знайдено за шляхом: {filePath}");

        await ExcelToPostgresImporter.ImportIvanoFrankivskAsync(filePath, connString, ct);

        return Results.Ok(new { message = "Дані успішно імпортовано в staging_excel" });
    });
}*/

app.MapGet("/health", () => Results.Ok(new { status = "healthy" }));

app.MapFallback(context =>
{
    var path = context.Request.Path.Value ?? string.Empty;
    if (path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/tiles/", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/fonts/", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/assets/", StringComparison.OrdinalIgnoreCase))
    {
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        return Task.CompletedTask;
    }

    context.Response.ContentType = "text/html; charset=utf-8";
    return context.Response.SendFileAsync(Path.Combine(app.Environment.WebRootPath, "index.html"));
});

app.UseAuthorization();

app.MapControllers();

app.Run();