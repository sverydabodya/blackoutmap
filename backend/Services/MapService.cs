using BlackoutMap.Dtos;
using BlackoutMap.Repositories;
using Microsoft.Extensions.Caching.Memory;

namespace BlackoutMap.Services;

public interface IMapService
{
    Task<string> GetSections(CancellationToken ct);
    Task<List<LocationSearchResult>> GetLocation(string? location, CancellationToken ct);
}

public class MapService(IMapRepository repo, IMemoryCache cache) : IMapService
{
    private const string SectionsCacheKey = "map:sections";
    private const string EmptyFeatureCollection = """{"type":"FeatureCollection","features":[]}""";
    private static readonly SemaphoreSlim SectionsLock = new(1, 1);

    public async Task<string> GetSections(CancellationToken ct)
    {
        if (cache.TryGetValue(SectionsCacheKey, out string? cached) && !string.IsNullOrEmpty(cached))
        {
            return cached;
        }

        await SectionsLock.WaitAsync(ct);
        try
        {
            if (cache.TryGetValue(SectionsCacheKey, out cached) && !string.IsNullOrEmpty(cached))
            {
                return cached;
            }

            var geoJson = await repo.GetSections(ct);
            
            if (geoJson.Length > EmptyFeatureCollection.Length)
            {
                cache.Set(SectionsCacheKey, geoJson, TimeSpan.FromHours(6));
            }

            return geoJson;
        }
        finally
        {
            SectionsLock.Release();
        }
    }

    public async Task<List<LocationSearchResult>> GetLocation(string? location, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(location))
        {
            return [];
        }

        var normalizedKey = $"map:loc:{location.Trim().ToLowerInvariant()}";
        if (cache.TryGetValue(normalizedKey, out List<LocationSearchResult>? cached) && cached is not null)
        {
            return cached;
        }

        var results = await repo.GetLocation(location, ct);

        if (results.Count > 0)
        {
            cache.Set(normalizedKey, results, TimeSpan.FromMinutes(15));
        }

        return results;
    }
}