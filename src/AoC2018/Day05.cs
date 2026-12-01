namespace AoC2018;

/// <summary>Alchemical Reduction.</summary>
public class Day05 : Base2018Day
{
    public Day05() { }

    public Day05(string input) : base(input) { }

    /// <summary>
    /// The original solution removed one reacting pair at a time and started over (about 6 s).
    /// A stack gives the same result in one pass: each unit either cancels the unit on top or is pushed.
    /// </summary>
    private static int ReactedLength(IEnumerable<char> polymer)
    {
        var stack = new Stack<char>();

        foreach (var unit in polymer)
        {
            if (stack.TryPeek(out var top) && Math.Abs(top - unit) == 'a' - 'A')
            {
                stack.Pop();
            }
            else
            {
                stack.Push(unit);
            }
        }

        return stack.Count;
    }

    public override ValueTask<string> Solve_1() => new(ReactedLength(Input).ToString());

    public override ValueTask<string> Solve_2() =>
        new(Enumerable.Range('a', 26)
            .Select(type => ReactedLength(Input.Where(unit => char.ToLowerInvariant(unit) != type)))
            .Min()
            .ToString());
}
