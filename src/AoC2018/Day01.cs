namespace AoC2018;

/// <summary>Chronal Calibration.</summary>
public class Day01 : Base2018Day
{
    public Day01() { }

    public Day01(string input) : base(input) { }

    private IEnumerable<int> Changes => Lines.Select(int.Parse);

    public override ValueTask<string> Solve_1() => new(Changes.Sum().ToString());

    public override ValueTask<string> Solve_2()
    {
        var changes = Changes.ToList();
        var frequency = 0;
        var seen = new HashSet<int> { frequency };

        while (true)
        {
            foreach (var change in changes)
            {
                frequency += change;

                if (!seen.Add(frequency))
                {
                    return new(frequency.ToString());
                }
            }
        }
    }
}
