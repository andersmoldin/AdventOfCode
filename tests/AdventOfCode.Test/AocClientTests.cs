using System.Net;
using Common;
using Microsoft.Extensions.Time.Testing;

namespace AdventOfCode.Test;

public class AocClientTests
{
    private static readonly DateTimeOffset LongAfterUnlock = new(2026, 12, 24, 12, 0, 0, TimeSpan.Zero);

    private static (AocClient Client, FakeHttp Http, FakeTimeProvider Time, TempDirectory Temp) Create(
        HttpStatusCode status = HttpStatusCode.OK, string body = "1\n2\n", DateTimeOffset? now = null)
    {
        var temp = new TempDirectory();
        var http = new FakeHttp(status, body);
        var time = new FakeTimeProvider(now ?? LongAfterUnlock);
        var throttle = new RequestThrottle(Path.Combine(temp.Path, ".last-request"), TimeSpan.FromSeconds(5), time);
        var client = new AocClient(new HttpClient(http), "secret123", throttle, time);
        return (client, http, time, temp);
    }

    [Test]
    public async Task DownloadInput_sends_the_session_cookie_and_a_generic_user_agent()
    {
        var (client, http, _, temp) = Create();
        using var _t = temp;

        var input = await client.DownloadInputAsync(2026, 3);

        var request = http.Requests.Single().Request;
        Assert.That(input, Is.EqualTo("1\n2\n"));
        Assert.That(request.RequestUri, Is.EqualTo(new Uri("https://adventofcode.com/2026/day/3/input")));
        Assert.That(request.Headers.GetValues("Cookie").Single(), Is.EqualTo("session=secret123"));
        Assert.That(request.Headers.UserAgent.ToString(), Is.EqualTo(AocClient.DefaultUserAgent));
    }

    [Test]
    public async Task Without_a_session_no_cookie_is_sent_so_the_proxy_can_add_it()
    {
        using var temp = new TempDirectory();
        var http = new FakeHttp(HttpStatusCode.OK, "7\n");
        var time = new FakeTimeProvider(LongAfterUnlock);
        var throttle = new RequestThrottle(Path.Combine(temp.Path, ".last-request"), TimeSpan.FromSeconds(5), time);
        var client = new AocClient(new HttpClient(http), session: null, throttle, time);

        Assert.That(await client.DownloadInputAsync(2026, 3), Is.EqualTo("7\n"));
        Assert.That(http.Requests.Single().Request.Headers.Contains("Cookie"), Is.False);
    }

    [Test]
    public async Task Without_a_session_a_refusal_points_at_the_network_secret()
    {
        using var temp = new TempDirectory();
        var http = new FakeHttp(HttpStatusCode.BadRequest, "Puzzle inputs differ by user.  Please log in to get your puzzle input.\n");
        var time = new FakeTimeProvider(LongAfterUnlock);
        var throttle = new RequestThrottle(Path.Combine(temp.Path, ".last-request"), TimeSpan.FromSeconds(5), time);
        var client = new AocClient(new HttpClient(http), session: null, throttle, time);

        var error = await Assert.ThrowsAsync<HttpRequestException>(() => client.DownloadInputAsync(2026, 3));

        Assert.That(error!.Message, Does.Contain("Please log in").And.Contain("nätverkshemlighet"));
    }

    [Test]
    public async Task DownloadInput_refuses_before_the_puzzle_unlocks_without_asking_the_server()
    {
        var (client, http, _, temp) = Create(now: new DateTimeOffset(2026, 12, 3, 4, 59, 0, TimeSpan.Zero));
        using var _t = temp;

        var error = await Assert.ThrowsAsync<InvalidOperationException>(() => client.DownloadInputAsync(2026, 3));

        Assert.That(error!.Message, Does.Contain("låses upp"));
        Assert.That(http.Requests, Is.Empty);
    }

    [Test]
    public async Task DownloadInput_reports_the_servers_explanation_on_failure()
    {
        var (client, _, _, temp) = Create(HttpStatusCode.BadRequest, "Puzzle inputs differ by user.  Please log in to get your puzzle input.\n");
        using var _t = temp;

        var error = await Assert.ThrowsAsync<HttpRequestException>(() => client.DownloadInputAsync(2026, 3));

        Assert.That(error!.Message, Does.Contain("400").And.Contain("Please log in"));
    }

    [Test]
    public async Task Requests_are_spaced_out_even_across_processes()
    {
        var (client, http, time, temp) = Create();
        using var _t = temp;
        await client.DownloadInputAsync(2026, 1);

        // A second client sharing the same stamp file plays the role of a new process.
        var throttle = new RequestThrottle(Path.Combine(temp.Path, ".last-request"), TimeSpan.FromSeconds(5), time);
        var second = new AocClient(new HttpClient(http), "secret123", throttle, time);
        var pending = second.DownloadInputAsync(2026, 2);

        time.Advance(TimeSpan.FromSeconds(4));
        Assert.That(pending.IsCompleted, Is.False);
        time.Advance(TimeSpan.FromSeconds(1));
        await pending;
        Assert.That(http.Requests, Has.Count.EqualTo(2));
    }

    [Test]
    public async Task DownloadPuzzlePage_asks_for_the_days_page_with_the_same_cookie_and_user_agent()
    {
        var (client, http, _, temp) = Create(body: "<main></main>");
        using var _t = temp;

        var page = await client.DownloadPuzzlePageAsync(2026, 3);

        var request = http.Requests.Single().Request;
        Assert.That(page, Is.EqualTo("<main></main>"));
        Assert.That(request.RequestUri, Is.EqualTo(new Uri("https://adventofcode.com/2026/day/3")));
        Assert.That(request.Headers.GetValues("Cookie").Single(), Is.EqualTo("session=secret123"));
        Assert.That(request.Headers.UserAgent.ToString(), Is.EqualTo(AocClient.DefaultUserAgent));
    }

    [Test]
    public async Task DownloadPuzzlePage_refuses_before_the_puzzle_unlocks_without_asking_the_server()
    {
        var (client, http, _, temp) = Create(now: new DateTimeOffset(2026, 12, 3, 4, 59, 0, TimeSpan.Zero));
        using var _t = temp;

        await Assert.ThrowsAsync<InvalidOperationException>(() => client.DownloadPuzzlePageAsync(2026, 3));

        Assert.That(http.Requests, Is.Empty);
    }

    [Test]
    public async Task SubmitAnswer_posts_level_and_answer_and_reads_the_verdict()
    {
        var (client, http, _, temp) = Create(body: "<main><article><p>That's the right answer!  You are one gold star closer.</p></article></main>");
        using var _t = temp;

        var response = await client.SubmitAnswerAsync(2026, 3, part: 2, answer: "42");

        var (request, body) = http.Requests.Single();
        Assert.That(request.Method, Is.EqualTo(HttpMethod.Post));
        Assert.That(request.RequestUri, Is.EqualTo(new Uri("https://adventofcode.com/2026/day/3/answer")));
        Assert.That(body, Is.EqualTo("level=2&answer=42"));
        Assert.That(response.Verdict, Is.EqualTo(Verdict.Correct));
        Assert.That(response.Message, Does.StartWith("That's the right answer!"));
    }
}
