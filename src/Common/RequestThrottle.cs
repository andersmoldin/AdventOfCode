using System.Globalization;

namespace Common;

/// <summary>
/// Keeps requests to adventofcode.com at least <c>minimumInterval</c> apart. The time of the last request is
/// stored in a file, so the spacing holds across separate runs of the tool, not only within one process.
/// </summary>
public sealed class RequestThrottle(string stampFile, TimeSpan minimumInterval, TimeProvider time)
{
    public async Task WaitAsync(CancellationToken cancellationToken = default)
    {
        if (TryReadLastRequest() is { } last)
        {
            var remaining = last + minimumInterval - time.GetUtcNow();
            if (remaining > TimeSpan.Zero)
            {
                await Task.Delay(remaining, time, cancellationToken);
            }
        }

        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(stampFile))!);
        await File.WriteAllTextAsync(stampFile, time.GetUtcNow().ToString("O", CultureInfo.InvariantCulture), cancellationToken);
    }

    private DateTimeOffset? TryReadLastRequest() =>
        File.Exists(stampFile)
        && DateTimeOffset.TryParse(File.ReadAllText(stampFile).Trim(), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var last)
            ? last
            : null;
}
