using System.Text.RegularExpressions;
using BlackoutMap.Dtos;
using Npgsql;

namespace BlackoutMap.Repositories;

public interface IMapRepository
{
    Task<string> GetSections(CancellationToken ct);
    Task<List<LocationSearchResult>> GetLocation(string? location, CancellationToken ct);
}

public partial class MapRepository(NpgsqlDataSource db) : IMapRepository
{
    private const string EmptyFeatureCollection = """{"type":"FeatureCollection","features":[]}""";

    public async Task<string> GetSections(CancellationToken ct)
    {
        const string sql = """
                           SELECT jsonb_build_object(
                               'type', 'FeatureCollection',
                               'features', COALESCE(jsonb_agg(
                                   jsonb_build_object(
                                       'type', 'Feature',
                                       'id', q.id,
                                       'properties', jsonb_build_object(
                                           'queue', q.queue,
                                           'settlement', s.name,
                                           'district', s.district_name
                                       ),
                                       'geometry', ST_AsGeoJSON(ST_SimplifyPreserveTopology(q.geom, 0.00015), 6)::jsonb
                                   )
                               ), '[]'::jsonb)
                           )::text
                           FROM test_map.queue_sections_cleaned q
                           LEFT JOIN public.settlements s ON s.id = q.settlement_id
                           WHERE q.geom IS NOT NULL;
                           """;

        await using var cmd = db.CreateCommand(sql);
        var geoJson = (string?)await cmd.ExecuteScalarAsync(ct);

        return string.IsNullOrWhiteSpace(geoJson) ? EmptyFeatureCollection : geoJson;
    }

    public async Task<List<LocationSearchResult>> GetLocation(string? location, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(location))
        {
            return [];
        }

        var normalized = location.Replace('’', '\'').ToLowerInvariant();
        var cleaned = LocationRegex.Replace(normalized, " ");

        var tokenList = cleaned
            .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Take(5)
            .ToArray();

        var rawQuery = string.Join(' ', tokenList);
        if (rawQuery.Length < 2)
        {
            return [];
        }
        
        var tsTokens = tokenList
            .SelectMany(t => t.Split(['-', '/'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Where(t => t.Length > 0)
            .Take(6)
            .ToArray();

        if (tsTokens.Length == 0)
        {
            return [];
        }

        var tsQueryString = string.Join(" & ", tsTokens.Select(t => $"{t}:*"));

        const string sql = """
            SELECT
                osm_id,
                COALESCE(city, '') AS city,
                COALESCE(street, '') AS street,
                COALESCE(house, '') AS house,
                CONCAT_WS(', ', NULLIF(city, ''), NULLIF(street, ''), NULLIF(house, '')) AS display_name,
                lon,
                lat
            FROM search_addresses
            WHERE lon IS NOT NULL
              AND lat IS NOT NULL
              AND (
                  fts_vector @@ to_tsquery('simple', @tsQuery)
                  OR (LENGTH(@rawQuery) >= 4 AND search_text % @rawQuery)
              )
            ORDER BY
                (fts_vector @@ to_tsquery('simple', @tsQuery)) DESC,
                similarity(search_text, @rawQuery) DESC,
                COALESCE(NULLIF(REGEXP_REPLACE(house, '[^0-9].*$', ''), ''), '999999999')::bigint ASC,
                LENGTH(COALESCE(house, '')) ASC,
                house ASC
            LIMIT 8;
            """;

        var results = new List<LocationSearchResult>(8);

        await using var cmd = db.CreateCommand(sql);
        cmd.Parameters.AddWithValue("tsQuery", tsQueryString);
        cmd.Parameters.AddWithValue("rawQuery", rawQuery);

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            results.Add(new LocationSearchResult(
                OsmId: reader.GetInt64(0),
                City: reader.GetString(1),
                Street: reader.GetString(2),
                House: reader.GetString(3),
                DisplayName: reader.GetString(4),
                Lon: reader.GetDouble(5),
                Lat: reader.GetDouble(6)
            ));
        }

        return results;
    }

    [GeneratedRegex(@"\b(вул\.?|вулиця|просп\.?|проспект|бульв\.?|бульвар|пл\.?|площа|пров\.?|провулок|м\.?|с\.?|смт\.?)\b|[^\p{L}\p{N}\s/-]", RegexOptions.IgnoreCase, "uk-UA")]
    private static partial Regex LocationRegex { get; }
}