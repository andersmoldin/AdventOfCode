using MoreLinq;

namespace AoC2026;

/// <summary>Fulminating Farmland</summary>
public class Day02 : Base2026Day
{
    private const string Colors = "roygbv";

    public Day02() { }

    public Day02(string input) : base(input) { }

    public override ValueTask<string> Solve_1() => new(TotalDistance(Program).ToString());

    // Längst först: avståndet från röd, fallande, ger ordningen r v b g y o.
    public override ValueTask<string> Solve_2() => new(
        TotalDistance(Program.OrderByDescending(target => Distance(0, target))).ToString());

    private IEnumerable<int> Program => Input.Where(Colors.Contains).Select(c => Colors.IndexOf(c));

    // Varje grannpar (nu, mål) ger ett steg; starten är röd.
    private static int TotalDistance(IEnumerable<int> program) =>
        program.Prepend(0).Pairwise(Distance).Sum();

    // mål − nu, där d ≤ 0 blir d + 6.
    private static int Distance(int now, int target) => (target - now + 5) % 6 + 1;
}
