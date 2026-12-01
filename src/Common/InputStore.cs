namespace Common;

/// <summary>
/// Puzzle inputs on the local disk, one folder per year: <c>{root}/{year}/{day:D2}.txt</c>.
/// <para>
/// Advent of Code asks that inputs are never published, so the default root is the git-ignored
/// <c>inputs/</c> folder in the repository root. <c>AOC_INPUT_DIR</c> points it somewhere else.
/// </para>
/// </summary>
public sealed class InputStore(string rootDirectory)
{
    public const string OverrideVariable = "AOC_INPUT_DIR";
    private const string RepositoryMarker = "AdventOfCode.slnx";

    public string RootDirectory { get; } = rootDirectory;

    public static InputStore FromEnvironment() =>
        Resolve(Environment.GetEnvironmentVariable(OverrideVariable), AppContext.BaseDirectory);

    public static InputStore Resolve(string? overrideDirectory, string startDirectory)
    {
        if (!string.IsNullOrWhiteSpace(overrideDirectory))
        {
            return new InputStore(overrideDirectory);
        }

        for (var directory = new DirectoryInfo(startDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, RepositoryMarker)))
            {
                return new InputStore(Path.Combine(directory.FullName, "inputs"));
            }
        }

        throw new InvalidOperationException(
            $"Hittar inte repo-roten ({RepositoryMarker}) ovanför {startDirectory}. Sätt {OverrideVariable} till mappen med indata.");
    }

    public string PathFor(int year, int day)
    {
        AocCalendar.Validate(year, day);
        return Path.Combine(RootDirectory, year.ToString(), $"{day:D2}.txt");
    }

    /// <summary>
    /// Returns the path to the day's input, downloading it first if it is not on disk yet.
    /// A cached input is never downloaded again.
    /// </summary>
    public async Task<string> GetOrDownloadAsync(
        int year, int day, Func<int, int, CancellationToken, Task<string>> download, CancellationToken cancellationToken = default)
    {
        var path = PathFor(year, day);
        if (File.Exists(path))
        {
            return path;
        }

        var content = await download(year, day, cancellationToken);

        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var partial = path + ".partial";
        await File.WriteAllTextAsync(partial, content, cancellationToken);
        File.Move(partial, path, overwrite: false);

        return path;
    }
}
