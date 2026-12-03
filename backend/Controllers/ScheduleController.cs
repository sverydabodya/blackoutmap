using BlackoutMap.Services;
using Microsoft.AspNetCore.Mvc;

namespace BlackoutMap.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ScheduleController(IScheduleService service) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var res = await service.GetAllAsync(ct);
        return Ok(res);
    }

    [HttpGet("{queue}")]
    public async Task<IActionResult> GetByQueue([FromRoute] string queue, CancellationToken ct)
    {
        var res = await service.GetQueueStatusAsync(queue, ct);
        return Ok(res);
    }
}