using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using BlackoutMap.Dtos;

namespace BlackoutMap.Clients;

public interface IScheduleClient
{
    Task<ScheduleResponse[]> GetQueueStatusAsync(string queue, CancellationToken ct = default);
}

public class ScheduleClient(HttpClient http) : IScheduleClient
{
    public async Task<ScheduleResponse[]> GetQueueStatusAsync(string queue, CancellationToken ct = default)
    {
        return await http.GetFromJsonAsync<ScheduleResponse[]>($"schedule-by-queue?queue={queue}", ct)
               ?? [];
    }
}

public sealed class UaDateOnlyConverter : JsonConverter<DateOnly>
{
    private const string Format = "dd.MM.yyyy";

    public override DateOnly Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        => DateOnly.ParseExact(reader.GetString()!, Format, CultureInfo.InvariantCulture);

    public override void Write(Utf8JsonWriter writer, DateOnly value, JsonSerializerOptions options)
        => writer.WriteStringValue(value.ToString(Format, CultureInfo.InvariantCulture));
}

public sealed class UaDateTimeConverter : JsonConverter<DateTime>
{
    private const string Format = "dd.MM.yyyy HH:mm";

    public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        => DateTime.ParseExact(reader.GetString()!, Format, CultureInfo.InvariantCulture);

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options)
        => writer.WriteStringValue(value.ToString(Format, CultureInfo.InvariantCulture));
}