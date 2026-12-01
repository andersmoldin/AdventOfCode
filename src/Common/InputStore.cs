namespace Common;

/// <param name="Parts">How many parts the saved text holds.</param>
public sealed record SavedPuzzle(string Path, int Parts, bool Downloaded);

/// <summary>
/// Puzzle inputs and puzzle texts on the local disk, one folder per year: <c>{root}/{year}/{day:D2}.txt</c>.
/// <para>
/// Advent of Code asks that neither is ever published, so the default root is the git-ignored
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

        AtomicFile.WriteAllText(path, await download(year, day, cancellationToken), overwrite: false);
        return path;
    }

    /// <summary>
    /// Returns the day's puzzle text, saved as markdown in <c>{root}/{year}/{day:D2}.puzzle.md</c>. The page is
    /// downloaded when nothing is saved yet, or when part 1 is solved and the saved text lacks part 2.
    /// </summary>
    /// <param name="downloadPage">Returns the day's HTML page.</param>
    public async Task<SavedPuzzle> GetOrDownloadPuzzleAsync(
        int year, int day, bool part1Solved,
        Func<int, int, CancellationToken, Task<string>> downloadPage, CancellationToken cancellationToken = default)
    {
        var path = Path.ChangeExtension(PathFor(year, day), ".puzzle.md");
        var wanted = part1Solved ? 2 : 1;
        if (File.Exists(path) && SavedParts(path) is var saved && saved >= wanted)
        {
            return new(path, saved, Downloaded: false);
        }

        var puzzle = PuzzleText.FromPage(await downloadPage(year, day, cancellationToken));
        if (puzzle.Parts < wanted)
        {
            throw new InvalidOperationException(
                $"{year} dag {day}: sidan visar inte del 2, fast del 1 ska vara löst. Troligen är sessionskakan ogiltig eller utgången, eller så godkändes inte svaret på del 1. Inget sparades.");
        }

        AtomicFile.WriteAllText(path, $"{PartsMarker(puzzle.Parts)}\n\n{puzzle.Markdown}", overwrite: true);
        return new(path, puzzle.Parts, Downloaded: true);
    }

    // The first line of a saved puzzle text says how many parts it holds, independent of the site's wording.
    private static string PartsMarker(int parts) => $"<!-- delar: {parts} -->";

    private static int SavedParts(string path)
    {
        var firstLine = File.ReadLines(path).FirstOrDefault();
        return firstLine == PartsMarker(2) ? 2
            : firstLine == PartsMarker(1) ? 1
            : 0;
    }
}
