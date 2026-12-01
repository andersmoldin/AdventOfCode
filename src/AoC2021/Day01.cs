namespace AoC2021;

/// <summary>Sonar Sweep.</summary>
public class Day01 : Base2021Day
{
    public Day01() { }

    public Day01(string input) : base(input) { }

    private int[] Depths => [.. Lines.Select(int.Parse)];

    private static int Increases(IReadOnlyList<int> values) =>
        values.Zip(values.Skip(1), (previous, next) => next > previous).Count(increased => increased);

    public override ValueTask<string> Solve_1() => new(Increases(Depths).ToString());

    /// <summary>Sums of sliding windows of three measurements.</summary>
    public override ValueTask<string> Solve_2()
    {
        var depths = Depths;
        return new(Increases([.. depths.Zip(depths.Skip(1), depths.Skip(2)).Select(w => w.First + w.Second + w.Third)]).ToString());
    }
}
