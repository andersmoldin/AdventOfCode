namespace Common;

/// <summary>
/// The captain's adventofcode.com session cookie. Locally it is read from <c>AOC_SESSION</c> or, failing that,
/// from the git-ignored file <c>.session</c> in the input store. It is never written anywhere.
/// <para>
/// In claude.ai/code the cookie is a network secret instead: Anthropic's agent proxy adds
/// <c>Cookie: session=…</c> to requests for adventofcode.com, so the cookie never exists inside the VM.
/// There, a missing cookie is not an error; the tool sends no Cookie header of its own.
/// </para>
/// </summary>
public static class SessionCookie
{
    public const string Variable = "AOC_SESSION";
    public const string FileName = ".session";

    /// <summary>Set to <c>true</c> by claude.ai/code in its cloud sessions.</summary>
    public const string CloudSessionVariable = "CLAUDE_CODE_REMOTE";

    /// <returns>The cookie, or <c>null</c> in a cloud session where the proxy provides it.</returns>
    public static string? FromEnvironment(InputStore store) =>
        Resolve(
            Environment.GetEnvironmentVariable(Variable),
            Path.Combine(store.RootDirectory, FileName),
            proxyProvidesCookie: Environment.GetEnvironmentVariable(CloudSessionVariable) == "true");

    /// <param name="proxyProvidesCookie">True in a cloud session, where a missing cookie is left to the proxy.</param>
    public static string? Resolve(string? environmentValue, string filePath, bool proxyProvidesCookie = false)
    {
        var raw = !string.IsNullOrWhiteSpace(environmentValue)
            ? environmentValue
            : File.Exists(filePath) ? File.ReadAllText(filePath) : null;

        if (string.IsNullOrWhiteSpace(raw) && proxyProvidesCookie)
        {
            return null;
        }

        if (string.IsNullOrWhiteSpace(raw))
        {
            throw new InvalidOperationException(
                $"Ingen sessionskaka. Sätt miljövariabeln {Variable} eller lägg kakan i {filePath}. Kakan får aldrig checkas in (inputs/ i repot är git-ignorerad).");
        }

        var value = raw.Trim();
        if (value.StartsWith("session=", StringComparison.Ordinal))
        {
            value = value["session=".Length..];
        }

        if (value.Length == 0 || value.Any(c => char.IsWhiteSpace(c) || char.IsControl(c) || c is ';' or ','))
        {
            throw new InvalidOperationException(
                $"Sessionskakan ser trasig ut (mellanslag, radbrytning, ';' eller ','). Kopiera bara värdet av kakan 'session'.");
        }

        return value;
    }
}
