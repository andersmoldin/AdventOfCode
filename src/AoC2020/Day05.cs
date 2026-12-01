namespace AoC2020;

/// <summary>Binary Boarding.</summary>
public class Day05 : Base2020Day
{
    public Day05() { }

    public Day05(string input) : base(input) { }

    /// <summary>
    /// Halving the rows and columns (F/L = lower half, B/R = upper half) is the same as reading the pass as a
    /// binary number, and row * 8 + column is exactly that number.
    /// </summary>
    private IEnumerable<int> SeatIds => Lines.Select(pass =>
        pass.Aggregate(0, (id, c) => id * 2 + (c is 'B' or 'R' ? 1 : 0)));

    public override ValueTask<string> Solve_1() => new(SeatIds.Max().ToString());

    public override ValueTask<string> Solve_2()
    {
        var ids = SeatIds.ToHashSet();
        return new(Enumerable.Range(ids.Min(), ids.Max() - ids.Min()).Single(id => !ids.Contains(id)).ToString());
    }
}
