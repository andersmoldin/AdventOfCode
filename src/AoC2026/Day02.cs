using MoreLinq;

namespace AoC2026;

/// <summary>Fulminating Farmland</summary>
public class Day02 : Base2026Day
{
    private const string Colors = "roygbv";

    public Day02() { }

    public Day02(string input) : base(input) { }

    // Varje grannpar (nu, mål) ger avståndet mål − nu, där d ≤ 0 blir d + 6: (mål − nu + 5) % 6 + 1.
    public override ValueTask<string> Solve_1() => new(
        Input.Where(Colors.Contains)
            .Select(c => Colors.IndexOf(c))
            .Prepend(0) // starten: röd
            .Pairwise((now, target) => (target - now + 5) % 6 + 1)
            .Sum().ToString());

    public override ValueTask<string> Solve_2() => throw new NotImplementedException();
}
