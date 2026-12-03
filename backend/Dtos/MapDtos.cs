namespace BlackoutMap.Dtos;

public record LocationSearchResult(
    long OsmId,
    string City,
    string Street,
    string House,
    string DisplayName,
    double Lon,
    double Lat
);