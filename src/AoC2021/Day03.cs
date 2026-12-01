namespace AoC2021;

/// <summary>Binary Diagnostic.</summary>
public class Day03 : Base2021Day
{
    public Day03() { }

    public Day03(string input) : base(input) { }

    /// <summary>The most common bit at <paramref name="position"/>; a tie counts as '1'.</summary>
    private static char MostCommon(IReadOnlyCollection<string> numbers, int position) =>
        numbers.Count(n => n[position] == '1') * 2 >= numbers.Count ? '1' : '0';

    public override ValueTask<string> Solve_1()
    {
        var gamma = new string([.. Enumerable.Range(0, Lines[0].Length).Select(position => MostCommon(Lines, position))]);
        var epsilon = new string([.. gamma.Select(bit => bit == '1' ? '0' : '1')]);

        return new((Convert.ToInt32(gamma, 2) * Convert.ToInt32(epsilon, 2)).ToString());
    }

    /// <summary>
    /// Filter bit by bit, keeping the numbers that have the most common bit (oxygen) or the least common bit
    /// (CO2, a tie keeps '0'), until one number is left.
    /// </summary>
    public override ValueTask<string> Solve_2()
    {
        int Rating(bool keepMostCommon)
        {
            var candidates = Lines.ToList();

            for (var position = 0; candidates.Count > 1; position++)
            {
                var mostCommon = MostCommon(candidates, position);
                var keep = keepMostCommon ? mostCommon : mostCommon == '1' ? '0' : '1';
                candidates = [.. candidates.Where(n => n[position] == keep)];
            }

            return Convert.ToInt32(candidates.Single(), 2);
        }

        return new((Rating(keepMostCommon: true) * Rating(keepMostCommon: false)).ToString());
    }
}
