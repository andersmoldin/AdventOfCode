using Common;

namespace AdventOfCode.Test;

public class SessionCookieTests
{
    [Test]
    public void Environment_variable_wins_over_the_file()
    {
        using var temp = new TempDirectory();
        var file = Path.Combine(temp.Path, ".session");
        File.WriteAllText(file, "fromfile");

        Assert.That(SessionCookie.Resolve("fromenv", file), Is.EqualTo("fromenv"));
    }

    [Test]
    public void File_is_used_when_the_variable_is_empty_and_is_trimmed()
    {
        using var temp = new TempDirectory();
        var file = Path.Combine(temp.Path, ".session");
        File.WriteAllText(file, "  abc123\n");

        Assert.That(SessionCookie.Resolve("", file), Is.EqualTo("abc123"));
    }

    [Test]
    public void A_pasted_cookie_header_value_is_accepted()
    {
        Assert.That(SessionCookie.Resolve("session=abc123", "/no/file"), Is.EqualTo("abc123"));
    }

    [Test]
    public void Missing_cookie_explains_where_to_put_it()
    {
        var error = Assert.Throws<InvalidOperationException>(() => SessionCookie.Resolve(null, "/no/such/file"));

        Assert.That(error!.Message, Does.Contain("AOC_SESSION").And.Contain("/no/such/file"));
    }

    [Test]
    public void In_a_cloud_session_a_missing_cookie_is_left_to_the_proxy() =>
        Assert.That(SessionCookie.Resolve(null, "/no/such/file", proxyProvidesCookie: true), Is.Null);

    [Test]
    public void In_a_cloud_session_an_explicit_cookie_is_still_used() =>
        Assert.That(SessionCookie.Resolve("abc123", "/no/such/file", proxyProvidesCookie: true), Is.EqualTo("abc123"));

    [Test]
    public void In_a_cloud_session_a_broken_cookie_is_still_rejected() =>
        Assert.Throws<InvalidOperationException>(() => SessionCookie.Resolve("ab c", "/no/such/file", proxyProvidesCookie: true));

    [TestCase("abc; other=1")]
    [TestCase("abc\r\nX-Evil: 1")]
    [TestCase("ab c")]
    public void Values_that_could_break_the_header_are_rejected(string value)
    {
        Assert.Throws<InvalidOperationException>(() => SessionCookie.Resolve(value, "/no/file"));
    }
}
