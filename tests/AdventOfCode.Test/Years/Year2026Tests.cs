using AoC2026;
using static AdventOfCode.Test.Years.Solve;

namespace AdventOfCode.Test.Years;

/// <summary>Handwritten inputs with answers worked out by hand; no puzzle text or real input.</summary>
public class Year2026Tests
{
    /// <summary>2 appears four times, 5 three, 7 twice and 3 once: 2 * 5 * 7 = 70, and 3 * 7 * 5 = 105.</summary>
    [Test]
    public async Task Day01_product_of_three_most_and_least_common_ids()
    {
        const string input = "5\n2\n7\n5\n2\n3\n2\n5\n7\n2\n";

        Assert.That(await Part1(new Day01(input)), Is.EqualTo("70"));
        Assert.That(await Part2(new Day01(input)), Is.EqualTo("105"));
    }
}
