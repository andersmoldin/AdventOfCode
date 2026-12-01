using System.Net;

namespace AdventOfCode.Test;

/// <summary>Stands in for adventofcode.com: records every request and answers with a canned response.</summary>
internal sealed class FakeHttp(HttpStatusCode status, string body) : HttpMessageHandler
{
    public List<(HttpRequestMessage Request, string? Body)> Requests { get; } = [];

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var content = request.Content is null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
        Requests.Add((request, content));
        return new HttpResponseMessage(status) { Content = new StringContent(body) };
    }
}
