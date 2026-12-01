using Common;

namespace Runner;

public abstract record Command;

/// <summary>Solve the last day of the newest year.</summary>
public sealed record SolveLatest : Command;

public sealed record SolveAll : Command;

/// <param name="Days">Empty means every solved day of the year.</param>
public sealed record Solve(int Year, int[] Days) : Command;

/// <summary>Solve one day on a file other than the real input, e.g. the example from the puzzle text.</summary>
public sealed record SolveFile(int Year, int Day, string Path) : Command;

public sealed record Fetch(int Year, int Day) : Command;

public sealed record Submit(int Year, int Day, int Part, string Answer) : Command;

public sealed record Visualize(int Year, int Day, int? DelayMs) : Command;

public sealed record Help(string? Error) : Command;

public static class CommandLine
{
    public const string Usage = """
        Användning (från repo-roten):
          dotnet run --project src/Runner                          senaste dagen
          dotnet run --project src/Runner -- all                   alla år
          dotnet run --project src/Runner -- <år> [dag ...]        ett år, eller utvalda dagar
          dotnet run --project src/Runner -- <år> <dag> --input <fil>
                                                                   kör en dag på en annan fil, t.ex. pusslets exempel
          dotnet run --project src/Runner -- fetch <år> <dag>      hämta indata (en gång, cachas)
          dotnet run --project src/Runner -- submit <år> <dag> <del> <svar>
                                                                   skicka ett svar (bara efter kaptenens ja)
          dotnet run --project src/Runner -- visualize <år> <dag> [--delay-ms N]
        Saknad indata hämtas automatiskt innan en dag löses.
        """;

    public static Command Parse(string[] args)
    {
        try
        {
            return args switch
            {
                [] => new SolveLatest(),
                ["all"] => new SolveAll(),
                ["help" or "--help" or "-h"] => new Help(null),
                ["fetch", var year, var day] => Checked(Number(year), Number(day), (y, d) => new Fetch(y, d)),
                ["submit", var year, var day, var part, var answer] => Checked(Number(year), Number(day), (y, d) =>
                    Number(part) is 1 or 2 ? new Submit(y, d, Number(part), answer) : new Help("Del måste vara 1 eller 2.")),
                ["visualize", var year, var day] => Checked(Number(year), Number(day), (y, d) => new Visualize(y, d, null)),
                ["visualize", var year, var day, "--delay-ms", var delay] when Number(delay) >= 0 =>
                    Checked(Number(year), Number(day), (y, d) => new Visualize(y, d, Number(delay))),
                [var year, var day, "--input", var path] =>
                    Checked(Number(year), Number(day), (y, d) => new SolveFile(y, d, path)),
                [var year, .. var days] when int.TryParse(year, out _) =>
                    SolveCommand(Number(year), [.. days.Select(Number)]),
                _ => new Help($"Okänt kommando: {string.Join(' ', args)}"),
            };
        }
        catch (FormatException e)
        {
            return new Help(e.Message);
        }
        catch (ArgumentOutOfRangeException e)
        {
            return new Help(e.Message);
        }
    }

    private static Command SolveCommand(int year, int[] days)
    {
        foreach (var day in days)
        {
            AocCalendar.Validate(year, day);
        }

        return new Solve(year, days);
    }

    private static Command Checked(int year, int day, Func<int, int, Command> create)
    {
        AocCalendar.Validate(year, day);
        return create(year, day);
    }

    private static int Number(string text) =>
        int.TryParse(text, out var number) ? number : throw new FormatException($"'{text}' är inget heltal.");
}
