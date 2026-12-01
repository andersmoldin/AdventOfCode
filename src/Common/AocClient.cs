using System.Text.RegularExpressions;

namespace Common;

public enum Verdict
{
    Correct,
    Wrong,
    TooHigh,
    TooLow,
    TooSoon,
    AlreadySolvedOrLocked,
    Unknown,
}

/// <param name="Wait">How long the site asks us to wait before the next answer, when it says so.</param>
public sealed record SubmissionResponse(Verdict Verdict, string Message, TimeSpan? Wait);

/// <summary>
/// The only code that talks to adventofcode.com. It follows the site's automation rules:
/// every request goes through <see cref="RequestThrottle"/>, inputs are never requested before they unlock
/// (and are cached by <see cref="InputStore"/>, so each is downloaded once), and the User-Agent is generic.
/// </summary>
public sealed partial class AocClient
{
    public const string DefaultUserAgent = "AdventOfCodeInputTool/1.0 (.NET; cached; throttled)";
    public const string UserAgentVariable = "AOC_USER_AGENT";

    private static readonly Uri Site = new("https://adventofcode.com/");

    private readonly HttpClient _http;
    private readonly string? _session;
    private readonly RequestThrottle _throttle;
    private readonly TimeProvider _time;
    private readonly string _userAgent;

    /// <param name="session">The session cookie, or <c>null</c> to send none (a proxy adds it, as in claude.ai/code).</param>
    public AocClient(HttpClient http, string? session, RequestThrottle throttle, TimeProvider time, string? userAgent = null)
    {
        _http = http;
        _session = session;
        _throttle = throttle;
        _time = time;
        _userAgent = string.IsNullOrWhiteSpace(userAgent) ? DefaultUserAgent : userAgent.Trim();
    }

    /// <summary>Everything from the environment: session cookie, optional User-Agent, throttle stamp in the input store.</summary>
    public static AocClient FromEnvironment(InputStore store, HttpClient http) =>
        new(
            http,
            SessionCookie.FromEnvironment(store),
            new RequestThrottle(Path.Combine(store.RootDirectory, ".last-request"), TimeSpan.FromSeconds(5), TimeProvider.System),
            TimeProvider.System,
            Environment.GetEnvironmentVariable(UserAgentVariable));

    public async Task<string> DownloadInputAsync(int year, int day, CancellationToken cancellationToken = default)
    {
        var unlocksAt = AocCalendar.UnlocksAt(year, day);
        if (_time.GetUtcNow() < unlocksAt)
        {
            throw new InvalidOperationException(
                $"{year} dag {day} låses upp {unlocksAt.ToLocalTime():yyyy-MM-dd HH:mm} lokal tid. Ingen förfrågan skickades.");
        }

        using var request = NewRequest(HttpMethod.Get, $"{year}/day/{day}/input");
        return await SendAsync(request, cancellationToken);
    }

    public async Task<SubmissionResponse> SubmitAnswerAsync(int year, int day, int part, string answer, CancellationToken cancellationToken = default)
    {
        AocCalendar.Validate(year, day);
        ArgumentOutOfRangeException.ThrowIfLessThan(part, 1);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(part, 2);

        using var request = NewRequest(HttpMethod.Post, $"{year}/day/{day}/answer");
        request.Content = new FormUrlEncodedContent([new("level", part.ToString()), new("answer", answer)]);

        return ParseVerdict(await SendAsync(request, cancellationToken));
    }

    public static SubmissionResponse ParseVerdict(string html)
    {
        var article = ArticleRegex().Match(html) is { Success: true } match ? match.Groups[1].Value : html;
        var text = WhitespaceRegex().Replace(System.Net.WebUtility.HtmlDecode(TagRegex().Replace(article, " ")), " ").Trim();

        if (text.Contains("That's the right answer", StringComparison.Ordinal))
        {
            return new(Verdict.Correct, text, null);
        }

        if (text.Contains("You gave an answer too recently", StringComparison.Ordinal))
        {
            var wait = LeftToWaitRegex().Match(text) is { Success: true } left
                ? TimeSpan.FromMinutes(left.Groups["m"].Success ? int.Parse(left.Groups["m"].Value) : 0)
                  + TimeSpan.FromSeconds(int.Parse(left.Groups["s"].Value))
                : (TimeSpan?)null;
            return new(Verdict.TooSoon, text, wait);
        }

        if (text.Contains("That's not the right answer", StringComparison.Ordinal))
        {
            var verdict = text.Contains("too high", StringComparison.Ordinal) ? Verdict.TooHigh
                : text.Contains("too low", StringComparison.Ordinal) ? Verdict.TooLow
                : Verdict.Wrong;
            return new(verdict, text, ParseWrongAnswerWait(text));
        }

        if (text.Contains("You don't seem to be solving the right level", StringComparison.Ordinal))
        {
            return new(Verdict.AlreadySolvedOrLocked, text, null);
        }

        return new(Verdict.Unknown, text, null);
    }

    private static TimeSpan ParseWrongAnswerWait(string text)
    {
        var match = WaitMinutesRegex().Match(text);
        if (!match.Success)
        {
            return TimeSpan.FromMinutes(1);
        }

        var amount = match.Groups[1].Value;
        var minutes = int.TryParse(amount, out var number)
            ? number
            : Array.IndexOf(["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], amount.ToLowerInvariant());
        return TimeSpan.FromMinutes(Math.Max(1, minutes));
    }

    private HttpRequestMessage NewRequest(HttpMethod method, string path)
    {
        var request = new HttpRequestMessage(method, new Uri(Site, path));
        if (_session is not null)
        {
            request.Headers.Add("Cookie", $"session={_session}");
        }

        request.Headers.TryAddWithoutValidation("User-Agent", _userAgent);
        return request;
    }

    private async Task<string> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        await _throttle.WaitAsync(cancellationToken);

        using var response = await _http.SendAsync(request, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            var explanation = body.Split('\n', 2)[0].Trim();
            var hint = _session is null
                ? " Ingen egen sessionskaka skickades: i claude.ai/code ska miljöns nätverkshemlighet för adventofcode.com lägga på 'Cookie: session=…'; lokalt behövs AOC_SESSION."
                : "";
            throw new HttpRequestException(
                $"adventofcode.com svarade {(int)response.StatusCode} {response.StatusCode}: {explanation}{hint}",
                inner: null,
                response.StatusCode);
        }

        return body;
    }

    [GeneratedRegex(@"<article[^>]*>(.*?)</article>", RegexOptions.Singleline)]
    private static partial Regex ArticleRegex();

    [GeneratedRegex(@"<[^>]+>")]
    private static partial Regex TagRegex();

    [GeneratedRegex(@"\s+")]
    private static partial Regex WhitespaceRegex();

    [GeneratedRegex(@"You have (?:(?<m>\d+)m )?(?<s>\d+)s left to wait")]
    private static partial Regex LeftToWaitRegex();

    [GeneratedRegex(@"wait (\w+) minutes?", RegexOptions.IgnoreCase)]
    private static partial Regex WaitMinutesRegex();
}
