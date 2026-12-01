namespace Common;

/// <summary>
/// The captain's adventofcode.com session cookie. It is read from <c>AOC_SESSION</c> or, failing that,
/// from the git-ignored file <c>.session</c> in the input store. It is never written anywhere.
/// </summary>
public static class SessionCookie
{
    public const string Variable = "AOC_SESSION";
    public const string FileName = ".session";

    public static string FromEnvironment(InputStore store) =>
        Resolve(Environment.GetEnvironmentVariable(Variable), Path.Combine(store.RootDirectory, FileName));

    public static string Resolve(string? environmentValue, string filePath)
    {
        var raw = !string.IsNullOrWhiteSpace(environmentValue)
            ? environmentValue
            : File.Exists(filePath) ? File.ReadAllText(filePath) : null;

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
