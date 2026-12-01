namespace AoC2026;

/// <summary>Dusty Shed</summary>
public class Day01 : Base2026Day
{
    public Day01() { }

    public Day01(string input) : base(input) { }

    // Gruppera id:na, sortera grupperna på antal förekomster, ta de tre vanligaste och multiplicera id:na.
    public override ValueTask<string> Solve_1() => new(
        Lines.Select(long.Parse)
            .GroupBy(id => id)
            .OrderByDescending(g => g.Count())
            .Take(3)
            .Aggregate(1L, (product, g) => product * g.Key)
            .ToString());

    public override ValueTask<string> Solve_2() => throw new NotImplementedException();
}
