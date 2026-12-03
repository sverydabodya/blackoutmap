/*
using ClosedXML.Excel;
using Npgsql;

public static class ExcelToPostgresImporter
{
    public static async Task ImportIvanoFrankivskAsync(
        string excelFilePath,
        string connectionString,
        CancellationToken ct = default)
    {
        var rows = new List<(string Queue, string Subqueue, string District, string Settlement, string Street, string? Houses)>();
        
        using (var workbook = new XLWorkbook(excelFilePath))
        {
            var worksheet = workbook.Worksheets.First();
            foreach (var row in worksheet.RowsUsed().Skip(1))
            {
                string queue = row.Cell(1).GetString().Trim();
                string subqueue = row.Cell(2).GetString().Trim();
                string district = row.Cell(3).GetString().Trim();
                string settlement = row.Cell(4).GetString().Trim();
                string street = row.Cell(5).GetString().Trim();
                string housesRaw = row.Cell(6).GetString().Trim();

                if (!settlement.Equals("Івано-Франківськ", StringComparison.OrdinalIgnoreCase))
                    continue;

                rows.Add((
                    queue,
                    subqueue,
                    district,
                    settlement,
                    street,
                    string.IsNullOrWhiteSpace(housesRaw) ? null : housesRaw
                ));
            }
        }

        Console.WriteLine($"Знайдено записів для Івано-Франківська: {rows.Count}");
        
        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        await using (var truncateCmd = new NpgsqlCommand("TRUNCATE TABLE staging_excel RESTART IDENTITY;", conn))
        {
            await truncateCmd.ExecuteNonQueryAsync(ct);
        }

        await using (var writer = await conn.BeginBinaryImportAsync(
            "COPY staging_excel (queue, district, settlement, street, houses_raw) FROM STDIN (FORMAT BINARY)", ct))
        {
            foreach (var item in rows)
            {
                await writer.StartRowAsync(ct);
                await writer.WriteAsync($"{item.Queue}.{item.Subqueue}", NpgsqlTypes.NpgsqlDbType.Varchar, ct);
                await writer.WriteAsync(item.District, NpgsqlTypes.NpgsqlDbType.Varchar, ct);
                await writer.WriteAsync(item.Settlement, NpgsqlTypes.NpgsqlDbType.Varchar, ct);
                await writer.WriteAsync(item.Street, NpgsqlTypes.NpgsqlDbType.Varchar, ct);

                if (item.Houses is null)
                    await writer.WriteNullAsync(ct);
                else
                    await writer.WriteAsync(item.Houses, NpgsqlTypes.NpgsqlDbType.Text, ct);
            }

            await writer.CompleteAsync(ct);
        }

        Console.WriteLine("Імпорт у staging_excel завершено успішно.");
    }
}
*/