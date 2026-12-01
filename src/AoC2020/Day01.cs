namespace AoC2020;

/// <summary>Report Repair.</summary>
public class Day01 : Base2020Day
{
    private const int Sum = 2020;

    public Day01() { }

    public Day01(string input) : base(input) { }

    private int[] Entries => [.. Lines.Select(int.Parse)];

    public override ValueTask<string> Solve_1()
    {
        var entries = Entries;

        for (var first = 0; first < entries.Length; first++)
        {
            for (var second = first + 1; second < entries.Length; second++)
            {
                if (entries[first] + entries[second] == Sum)
                {
                    return new((entries[first] * entries[second]).ToString());
                }
            }
        }

        throw new InvalidOperationException($"Inga två poster summerar till {Sum}.");
    }

    public override ValueTask<string> Solve_2()
    {
        var entries = Entries;

        for (var first = 0; first < entries.Length; first++)
        {
            for (var second = first + 1; second < entries.Length; second++)
            {
                for (var third = second + 1; third < entries.Length; third++)
                {
                    if (entries[first] + entries[second] + entries[third] == Sum)
                    {
                        return new(((long)entries[first] * entries[second] * entries[third]).ToString());
                    }
                }
            }
        }

        throw new InvalidOperationException($"Inga tre poster summerar till {Sum}.");
    }
}
