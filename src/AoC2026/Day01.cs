namespace AoC2026;

/// <summary>Dusty Shed</summary>
public partial class Day01 : Base2026Day
{
    public Day01() { }

    public Day01(string input) : base(input) { }

    private enum Frequency { MostCommon, LeastCommon }

    public override ValueTask<string> Solve_1() => new(ProductOfThree(Frequency.MostCommon).ToString());

    public override ValueTask<string> Solve_2() => new(ProductOfThree(Frequency.LeastCommon).ToString());

    // Gruppera id:na, sortera grupperna på antal förekomster, ta tre från rätt ände och multiplicera id:na.
    private long ProductOfThree(Frequency frequency)
    {
        var groups = Lines.Select(long.Parse).GroupBy(id => id);
        var sorted = frequency == Frequency.MostCommon
            ? groups.OrderByDescending(g => g.Count())
            : groups.OrderBy(g => g.Count());

        return sorted.Take(3).Aggregate(1L, (product, g) => product * g.Key);
    }
}
