namespace AoC2018;

/// <summary>Inventory Management System.</summary>
public class Day02 : Base2018Day
{
    public Day02() { }

    public Day02(string input) : base(input) { }

    public override ValueTask<string> Solve_1()
    {
        bool HasLetterExactly(string id, int times) => id.GroupBy(c => c).Any(g => g.Count() == times);

        return new((Lines.Count(id => HasLetterExactly(id, 2)) * Lines.Count(id => HasLetterExactly(id, 3))).ToString());
    }

    /// <summary>Removing the same position from two ids that differ in exactly that position makes them equal.</summary>
    public override ValueTask<string> Solve_2()
    {
        var ids = Lines.Distinct().ToList();

        for (var i = 0; i < ids[0].Length; i++)
        {
            var pair = ids.Select(id => id.Remove(i, 1)).GroupBy(id => id).FirstOrDefault(g => g.Count() > 1);
            if (pair is not null)
            {
                return new(pair.Key);
            }
        }

        throw new InvalidOperationException("Hittade inga två id som skiljer sig på exakt en position.");
    }
}
