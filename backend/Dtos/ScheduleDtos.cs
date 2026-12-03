using System.Text.Json.Serialization;
using BlackoutMap.Clients;

namespace BlackoutMap.Dtos;

public record Outage
{
    public string ShutdownHours { get; init; } = string.Empty;
    public string From { get; init; } = string.Empty;
    public string To { get; init; } = string.Empty;
    public int Status { get; init; }
}

public record ScheduleResponse
{
    [JsonConverter(typeof(UaDateOnlyConverter))]
    public DateOnly EventDate { get; init; }

    public Dictionary<string, Outage[]> Queues { get; init; } = [];

    [JsonConverter(typeof(UaDateTimeConverter))]
    public DateTime CreatedAt { get; init; }

    [JsonConverter(typeof(UaDateTimeConverter))]
    public DateTime ScheduleApprovedSince { get; init; }
}