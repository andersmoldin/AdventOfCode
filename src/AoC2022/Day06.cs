namespace AoC2022;

/// <summary>Tuning Trouble.</summary>
public class Day06 : Base2022Day
{
    public Day06() { }

    public Day06(string input) : base(input) { }

    /// <summary>How many characters are read when the last <paramref name="length"/> are all different.</summary>
    private string MarkerEnd(int length)
    {
        for (var end = length; end <= Input.Length; end++)
        {
            if (Input[(end - length)..end].Distinct().Count() == length)
            {
                return end.ToString();
            }
        }

        throw new InvalidOperationException($"Ingen markör med {length} olika tecken.");
    }

    public override ValueTask<string> Solve_1() => new(MarkerEnd(4));

    public override ValueTask<string> Solve_2() => new(MarkerEnd(14));
}
