using BlackoutMap.Clients;
using BlackoutMap.Dtos;
using Microsoft.Extensions.Caching.Memory;

namespace BlackoutMap.Services;

public interface IScheduleService
{
    Task<Dictionary<string, ScheduleResponse[]>> GetAllAsync(CancellationToken ct);
    Task<Dictionary<string, ScheduleResponse[]>> RefreshAsync(CancellationToken ct);
    Task<ScheduleResponse[]> GetQueueStatusAsync(string queue, CancellationToken ct);
}

public class ScheduleService(IScheduleClient client, IMemoryCache cache) : IScheduleService
{
    private static readonly string[] AllQueues =
    [
        "1.1", "1.2", "2.1", "2.2",
        "3.1", "3.2", "4.1", "4.2",
        "5.1", "5.2", "6.1", "6.2"
    ];

    private const string FreshCacheKey = "schedules:fresh";
    private const string StaleCacheKey = "schedules:stale";

    public async Task<Dictionary<string, ScheduleResponse[]>> GetAllAsync(CancellationToken ct)
    {
        if (cache.TryGetValue(FreshCacheKey, out Dictionary<string, ScheduleResponse[]>? cached) && cached is not null)
        {
            return cached;
        }

        return await RefreshAsync(ct);
    }

    public async Task<Dictionary<string, ScheduleResponse[]>> RefreshAsync(CancellationToken ct)
    {
        var fresh = await FetchAllSchedulesAsync(ct);
        var hasValidData = fresh.Values.Any(arr => arr.Length > 0);

        if (hasValidData)
        {
            cache.Set(FreshCacheKey, fresh, TimeSpan.FromMinutes(30));
            cache.Set(StaleCacheKey, fresh, TimeSpan.FromHours(12));
            return fresh;
        }

        if (cache.TryGetValue(StaleCacheKey, out Dictionary<string, ScheduleResponse[]>? stale) && stale is not null)
        {
            return stale;
        }

        return fresh;
    }

    public async Task<ScheduleResponse[]> GetQueueStatusAsync(string queue, CancellationToken ct)
    {
        var all = await GetAllAsync(ct);
        return all.TryGetValue(queue, out var schedule) ? schedule : [];
    }

    private async Task<Dictionary<string, ScheduleResponse[]>> FetchAllSchedulesAsync(CancellationToken ct)
    {
        var tasks = AllQueues.Select(async q =>
        {
            try
            {
                var data = await client.GetQueueStatusAsync(q, ct);
                return (Queue: q, Data: data);
            }
            catch
            {
                return (Queue: q, Data: Array.Empty<ScheduleResponse>());
            }
        });

        var results = await Task.WhenAll(tasks);
        return results.ToDictionary(x => x.Queue, x => x.Data);
    }
}