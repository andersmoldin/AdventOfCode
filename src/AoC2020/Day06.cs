namespace AoC2020;

/// <summary>Custom Customs.</summary>
public class Day06 : Base2020Day
{
    public Day06() { }

    public Day06(string input) : base(input) { }

    private IEnumerable<string[]> Groups => Input.Split("\n\n").Select(group => group.Split('\n'));

    /// <summary>Questions anyone in the group answered: the union.</summary>
    public override ValueTask<string> Solve_1() =>
        new(Groups.Sum(group => group.SelectMany(person => person).Distinct().Count()).ToString());

    /// <summary>Questions everyone in the group answered: the intersection.</summary>
    public override ValueTask<string> Solve_2() =>
        new(Groups.Sum(group => group.Select(person => (IEnumerable<char>)person).Aggregate((a, b) => a.Intersect(b)).Count()).ToString());
}
