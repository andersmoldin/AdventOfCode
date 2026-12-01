namespace AoC2020;

/// <summary>Adapter Array. Only part 1 was solved.</summary>
public class Day10 : Base2020Day
{
    public Day10() { }

    public Day10(string input) : base(input) { }

    /// <summary>
    /// Chain every adapter from the outlet (0) to the device (highest + 3), sorted, and multiply the number of
    /// 1-jolt steps by the number of 3-jolt steps.
    /// </summary>
    public override ValueTask<string> Solve_1()
    {
        var adapters = Lines.Select(int.Parse).Order().ToList();
        int[] chain = [0, .. adapters, adapters[^1] + 3];
        var steps = chain.Zip(chain.Skip(1), (low, high) => high - low).ToList();

        return new((steps.Count(step => step == 1) * steps.Count(step => step == 3)).ToString());
    }

    public override ValueTask<string> Solve_2() => throw new NotImplementedException();
}
