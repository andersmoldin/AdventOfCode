using System.Globalization;

namespace AoC2018;

/// <summary>Repose Record.</summary>
public class Day04 : Base2018Day
{
    public Day04() { }

    public Day04(string input) : base(input) { }

    /// <summary>For each guard, how many nights they slept during each minute of the midnight hour.</summary>
    private Dictionary<int, int[]> SleepLog()
    {
        var records = Lines
            .Select(line => (Time: DateTime.ParseExact(line[1..17], "yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture), Note: line[19..]))
            .OrderBy(r => r.Time)
            .ToList();

        var log = new Dictionary<int, int[]>();
        var guard = -1;
        var fellAsleep = 0;

        foreach (var (time, note) in records)
        {
            if (note.StartsWith("Guard", StringComparison.Ordinal))
            {
                guard = int.Parse(note.Split(' ')[1].TrimStart('#'));
                log.TryAdd(guard, new int[60]);
            }
            else if (note == "falls asleep")
            {
                fellAsleep = time.Minute;
            }
            else if (note == "wakes up")
            {
                for (var minute = fellAsleep; minute < time.Minute; minute++)
                {
                    log[guard][minute]++;
                }
            }
        }

        return log;
    }

    private static string GuardTimesMinute(KeyValuePair<int, int[]> guard) =>
        (guard.Key * Array.IndexOf(guard.Value, guard.Value.Max())).ToString();

    public override ValueTask<string> Solve_1() => new(GuardTimesMinute(SleepLog().MaxBy(g => g.Value.Sum())));

    public override ValueTask<string> Solve_2() => new(GuardTimesMinute(SleepLog().MaxBy(g => g.Value.Max())));
}
