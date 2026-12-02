namespace AoC2026;

/// <summary>Fulminating Farmland</summary>
public class Day02 : Base2026Day
{
    private const string Colors = "roygbv";

    public Day02() { }

    public Day02(string input) : base(input) { }

    // d = mål − nu, och d ≤ 0 blir d + 6. Aggregate bär med sig (nu, summa) genom programmet.
    public override ValueTask<string> Solve_1() => new(
        Input.Where(Colors.Contains)
            .Select(c => Colors.IndexOf(c))
            .Aggregate((Now: 0, Sum: 0L), (s, target) =>
                (target, s.Sum + (target - s.Now <= 0 ? target - s.Now + 6 : target - s.Now)))
            .Sum.ToString());

    public override ValueTask<string> Solve_2() => throw new NotImplementedException();
}
