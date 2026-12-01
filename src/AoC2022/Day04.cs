namespace AoC2022;

/// <summary>Camp Cleanup.</summary>
public class Day04 : Base2022Day
{
    public Day04() { }

    public Day04(string input) : base(input) { }

    private IEnumerable<(int Start, int End, int OtherStart, int OtherEnd)> Pairs => Lines.Select(line =>
    {
        var n = line.Split(',', '-').Select(int.Parse).ToArray();
        return (n[0], n[1], n[2], n[3]);
    });

    /// <summary>
    /// One range fully contains the other. (The original solution also counted pairs where the first range only
    /// ended inside the second, which gave 643 instead of 450 on the real input.)
    /// </summary>
    public override ValueTask<string> Solve_1() =>
        new(Pairs.Count(p => (p.Start <= p.OtherStart && p.OtherEnd <= p.End) || (p.OtherStart <= p.Start && p.End <= p.OtherEnd)).ToString());

    public override ValueTask<string> Solve_2() =>
        new(Pairs.Count(p => p.Start <= p.OtherEnd && p.OtherStart <= p.End).ToString());
}
