using System.Text.RegularExpressions;

namespace AoC2020;

/// <summary>Password Philosophy.</summary>
public partial class Day02 : Base2020Day
{
    public Day02() { }

    public Day02(string input) : base(input) { }

    private sealed record Entry(int First, int Second, char Letter, string Password);

    private IEnumerable<Entry> Entries => Lines.Select(line =>
    {
        var groups = EntryPattern().Match(line).Groups;
        return new Entry(int.Parse(groups[1].Value), int.Parse(groups[2].Value), groups[3].Value[0], groups[4].Value);
    });

    /// <summary>The letter occurs between First and Second times.</summary>
    public override ValueTask<string> Solve_1() =>
        new(Entries.Count(e => e.Password.Count(c => c == e.Letter) is var n && n >= e.First && n <= e.Second).ToString());

    /// <summary>Exactly one of the 1-based positions First and Second holds the letter.</summary>
    public override ValueTask<string> Solve_2() =>
        new(Entries.Count(e => (e.Password[e.First - 1] == e.Letter) ^ (e.Password[e.Second - 1] == e.Letter)).ToString());

    [GeneratedRegex(@"^(\d+)-(\d+) ([a-z]): ([a-z]+)$")]
    private static partial Regex EntryPattern();
}
