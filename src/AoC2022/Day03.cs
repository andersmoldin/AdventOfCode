namespace AoC2022;

/// <summary>Rucksack Reorganization.</summary>
public class Day03 : Base2022Day
{
    public Day03() { }

    public Day03(string input) : base(input) { }

    /// <summary>a-z are 1-26, A-Z are 27-52.</summary>
    private static int Priority(char item) => char.IsLower(item) ? item - 'a' + 1 : item - 'A' + 27;

    public override ValueTask<string> Solve_1() =>
        new(Lines.Sum(sack => Priority(sack[..(sack.Length / 2)].Intersect(sack[(sack.Length / 2)..]).Single())).ToString());

    public override ValueTask<string> Solve_2() =>
        new(Lines.Chunk(3).Sum(group => Priority(group[0].Intersect(group[1]).Intersect(group[2]).Single())).ToString());
}
