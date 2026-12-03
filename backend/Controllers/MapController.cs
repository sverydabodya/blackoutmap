using BlackoutMap.Services;
using Microsoft.AspNetCore.Mvc;

namespace BlackoutMap.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MapController(IMapService service) : ControllerBase
{
    [HttpGet("sections")]
    public async Task<IActionResult> GetSections(CancellationToken ct)
    {
        var res = await service.GetSections(ct);
        return Content(res, "application/json");
    }

    [HttpGet("location")]
    public async Task<IActionResult> GetLocation([FromQuery] string? location, CancellationToken ct)
    {
        var res = await service.GetLocation(location, ct);
        return Ok(res);
    }
}