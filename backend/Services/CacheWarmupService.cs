namespace BlackoutMap.Services;

public sealed class CacheWarmupService(
    IServiceScopeFactory scopeFactory,
    ILogger<CacheWarmupService> logger) : BackgroundService
{
    private static readonly TimeSpan RefreshInterval = TimeSpan.FromMinutes(30);

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await WarmupInitialAsync(ct);
        
        using var timer = new PeriodicTimer(RefreshInterval);

        try
        {
            while (await timer.WaitForNextTickAsync(ct))
            {
                await RefreshSchedulesAsync(ct);
            }
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            logger.LogInformation("Фоновий сервіс оновлення графіків зупинено.");
        }
    }

    private async Task WarmupInitialAsync(CancellationToken ct)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var mapService = scope.ServiceProvider.GetRequiredService<IMapService>();
            var scheduleService = scope.ServiceProvider.GetRequiredService<IScheduleService>();

            logger.LogInformation("Початок початкового прогріву кешу карти та графіків...");

            await Task.WhenAll(
                mapService.GetSections(ct),
                scheduleService.RefreshAsync(ct)
            );

            logger.LogInformation("Початковий кеш карти та графіків успішно прогріто.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Помилка під час початкового прогріву кешу.");
        }
    }

    private async Task RefreshSchedulesAsync(CancellationToken ct)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var scheduleService = scope.ServiceProvider.GetRequiredService<IScheduleService>();

            await scheduleService.RefreshAsync(ct);
            logger.LogDebug("Фонове оновлення графіків відключень виконано.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Не вдалося оновити графіки у фоновому циклі.");
        }
    }
}