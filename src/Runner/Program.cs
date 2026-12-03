using AoCHelper;
using Common;
using Runner;

var assemblies = new Dictionary<int, System.Reflection.Assembly>
{
    [2018] = typeof(AoC2018.Base2018Day).Assembly,
    [2019] = typeof(AoC2019.Base2019Day).Assembly,
    [2020] = typeof(AoC2020.Base2020Day).Assembly,
    [2021] = typeof(AoC2021.Base2021Day).Assembly,
    [2022] = typeof(AoC2022.Base2022Day).Assembly,
    [2026] = typeof(AoC2026.Base2026Day).Assembly,
};

var catalog = DayCatalog.FromAssemblies(assemblies);
var store = InputStore.FromEnvironment();
using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
AocClient? client = null;
AocClient Client() => client ??= AocClient.FromEnvironment(store, http);

try
{
    return await (CommandLine.Parse(args) switch
    {
        SolveLatest => SolveAsync([catalog.Days[^1]]),
        SolveAll => SolveAsync(catalog.Days),
        Solve(var year, []) => SolveAsync(DaysOf(year)),
        Solve(var year, var days) => SolveAsync([.. days.Select(day => Find(year, day))]),
        SolveFile(var year, var day, var path) => SolveFileAsync(year, day, path),
        Fetch(var year, var day) => FetchAsync(year, day),
        Puzzle puzzle => PuzzleAsync(puzzle),
        Submit submit => SubmitAsync(submit),
        Visualize visualize => VisualizeAsync(visualize),
        Help(null) => Task.FromResult(PrintUsage()),
        Help(var error) => Task.FromResult(PrintUsage(error)),
        var other => throw new InvalidOperationException($"Kommandot {other} saknar hantering."),
    });
}
catch (Exception e) when (e is InvalidOperationException or HttpRequestException or ArgumentOutOfRangeException)
{
    Console.Error.WriteLine(e.Message);
    return 1;
}

IReadOnlyList<DayEntry> DaysOf(int year)
{
    var days = catalog.Days.Where(d => d.Year == year).ToList();
    return days.Count > 0 ? days : throw new InvalidOperationException($"Inga lösta dagar för {year} än.");
}

DayEntry Find(int year, int day) =>
    catalog.Days.SingleOrDefault(d => d.Year == year && d.Day == day)
    ?? throw new InvalidOperationException($"{year} dag {day} är inte löst än (ingen klass Day{day:D2} i AoC{year}).");

Task<string> Download(int year, int day, CancellationToken cancellationToken) =>
    Client().DownloadInputAsync(year, day, cancellationToken);

async Task EnsureInputAsync(DayEntry entry) => await store.GetOrDownloadAsync(entry.Year, entry.Day, Download);

async Task<int> SolveAsync(IReadOnlyList<DayEntry> days)
{
    foreach (var day in days)
    {
        await EnsureInputAsync(day);
    }

    // AoCHelper's live table is cropped to the console height. Without a real terminal (cloud session,
    // CI, piped output) Spectre sees a 0×0 console: the crop throws and the table collapses. Give it room.
    var profile = Spectre.Console.AnsiConsole.Profile;
    if (profile.Height < 10) profile.Height = 1000;
    if (profile.Width < 40) profile.Width = 120;

    // AoCHelper labels rows "Day N" without the year, so each year gets its own heading and table.
    foreach (var year in days.GroupBy(d => d.Year))
    {
        Console.WriteLine($"Advent of Code {year.Key}");
        await Solver.Solve(year.Select(d => d.Type), options =>
        {
            options.ClearConsole = false;
            options.ShowConstructorElapsedTime = true;
            options.ShowTotalElapsedTimePerDay = true;
            // AoCHelper only solves the given types if it also finds them in these assemblies.
            options.ProblemAssemblies = [year.First().Type.Assembly];
        });
    }

    return 0;
}

async Task<int> SolveFileAsync(int year, int day, string path)
{
    var entry = Find(year, day);
    var input = await File.ReadAllTextAsync(path);

    // Every day has a (string input) constructor next to the parameterless one; see BaseLibraryDay.
    var instance = Activator.CreateInstance(entry.Type, input) as BaseProblem
        ?? throw new InvalidOperationException($"{entry.Type.FullName} kunde inte skapas med en indatasträng.");

    Console.WriteLine($"{year} dag {day} på {path}:");
    foreach (var (part, solve) in new (int, Func<ValueTask<string>>)[] { (1, instance.Solve_1), (2, instance.Solve_2) })
    {
        try
        {
            Console.WriteLine($"  Del {part}: {await solve()}");
        }
        catch (NotImplementedException)
        {
            Console.WriteLine($"  Del {part}: inte löst än");
        }
    }

    return 0;
}

async Task<int> FetchAsync(int year, int day)
{
    var existed = File.Exists(store.PathFor(year, day));
    var path = await store.GetOrDownloadAsync(year, day, Download);
    Console.WriteLine(existed ? $"Redan hämtad: {path}" : $"Hämtad: {path}");
    return 0;
}

async Task<int> PuzzleAsync(Puzzle command)
{
    var (year, day, part1Solved) = command;
    var log = SubmissionLog.For(store, year, day, TimeProvider.System);
    var saved = await store.GetOrDownloadPuzzleAsync(
        year, day, part1Solved || log.CorrectAnswer(1) is not null,
        (y, d, cancellationToken) => Client().DownloadPuzzlePageAsync(y, d, cancellationToken));

    // Only the path and the part count are printed: the text itself is read from the file.
    var parts = saved.Parts == 1 ? "del 1" : "del 1 och 2";
    Console.WriteLine($"{(saved.Downloaded ? "Hämtad" : "Redan hämtad")} ({parts}): {saved.Path}");
    return 0;
}

async Task<int> SubmitAsync(Submit submit)
{
    var (year, day, part, answer) = submit;
    var log = SubmissionLog.For(store, year, day, TimeProvider.System);

    if (log.WhyNot(part, answer) is { } reason)
    {
        Console.Error.WriteLine($"Skickar inte: {reason}");
        return 1;
    }

    var response = await Client().SubmitAnswerAsync(year, day, part, answer);
    log.Record(part, answer, response);

    Console.WriteLine($"{year} dag {day} del {part}, svar {answer}: {SubmissionLog.Describe(response.Verdict)}.");
    Console.WriteLine(response.Message);
    if (response.Wait is { } wait)
    {
        Console.WriteLine($"Nästa svar tidigast om {wait.TotalSeconds:0} s.");
    }

    return response.Verdict == Verdict.Correct ? 0 : 1;
}

async Task<int> VisualizeAsync(Visualize command)
{
    var entry = Find(command.Year, command.Day);
    object? instance;
    if (command.InputPath is { } path)
    {
        instance = Activator.CreateInstance(entry.Type, await File.ReadAllTextAsync(path));
    }
    else
    {
        await EnsureInputAsync(entry);
        instance = Activator.CreateInstance(entry.Type);
    }

    if (instance is not IVisualizedDay visualized)
    {
        throw new InvalidOperationException($"{entry.Type.FullName} har ingen visualisering (implementerar inte IVisualizedDay).");
    }

    var delay = command.DelayMs is { } ms ? TimeSpan.FromMilliseconds(ms) : visualized.DefaultFrameDelay;
    await using var animation = new TerminalAnimation(Console.Out, delay, TimeProvider.System);
    await visualized.VisualizeAsync(animation, CancellationToken.None);
    return 0;
}

int PrintUsage(string? error = null)
{
    if (error is not null)
    {
        Console.Error.WriteLine(error);
        Console.Error.WriteLine();
    }

    (error is null ? Console.Out : Console.Error).WriteLine(CommandLine.Usage);
    return error is null ? 0 : 2;
}
