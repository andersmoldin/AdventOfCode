namespace AoC2020;

/// <summary>Toboggan Trajectory.</summary>
public class Day03 : Base2020Day
{
    public Day03() { }

    public Day03(string input) : base(input) { }

    /// <summary>The map repeats to the right, hence the modulo.</summary>
    private long TreesOnSlope(int right, int down)
    {
        var trees = 0L;

        for (int row = 0, column = 0; row < Lines.Count; row += down, column += right)
        {
            if (Lines[row][column % Lines[row].Length] == '#')
            {
                trees++;
            }
        }

        return trees;
    }

    public override ValueTask<string> Solve_1() => new(TreesOnSlope(3, 1).ToString());

    public override ValueTask<string> Solve_2() =>
        new(new[] { (1, 1), (3, 1), (5, 1), (7, 1), (1, 2) }
            .Aggregate(1L, (product, slope) => product * TreesOnSlope(slope.Item1, slope.Item2))
            .ToString());
}
