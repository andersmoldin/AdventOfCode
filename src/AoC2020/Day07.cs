using System.Text.RegularExpressions;

namespace AoC2020;

/// <summary>Handy Haversacks. Only part 1 was solved.</summary>
public partial class Day07 : Base2020Day
{
    private const string MyBag = "shiny gold";

    public Day07() { }

    public Day07(string input) : base(input) { }

    /// <summary>Bag colour to the colours it directly contains.</summary>
    private Dictionary<string, string[]> Rules => Lines
        .Select(line => line.Split(" bags contain "))
        .ToDictionary(parts => parts[0], parts => ContentPattern().Matches(parts[1]).Select(m => m.Groups[1].Value).ToArray());

    /// <summary>Grows the set of bags that can hold the gold bag until no new bag joins.</summary>
    public override ValueTask<string> Solve_1()
    {
        var rules = Rules;
        var holders = new HashSet<string>();
        var frontier = new Queue<string>([MyBag]);

        while (frontier.TryDequeue(out var bag))
        {
            foreach (var (outer, contents) in rules)
            {
                if (contents.Contains(bag) && holders.Add(outer))
                {
                    frontier.Enqueue(outer);
                }
            }
        }

        return new(holders.Count.ToString());
    }

    public override ValueTask<string> Solve_2() => throw new NotImplementedException();

    [GeneratedRegex(@"\d+ ([a-z]+ [a-z]+) bags?")]
    private static partial Regex ContentPattern();
}
