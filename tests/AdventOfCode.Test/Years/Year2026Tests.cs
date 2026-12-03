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

    /// <summary>r → o is 1, o → g is 2, g → r is 3 (wraps), r → r is 6: 1 + 2 + 3 + 6 = 12. Rearranged longest-first: 19.</summary>
    [Test]
    public async Task Day02_distance_along_repeating_colors()
    {
        Assert.That(await Part1(new Day02("ogrr")), Is.EqualTo("12"));
        // Part 2 rearranges to "rrgo": r → r 6, r → r 6, r → g 3, g → o 4 = 19.
        Assert.That(await Part2(new Day02("ogrr")), Is.EqualTo("19"));
    }

    /// <summary>From (0,0): side 1 has (0,1), (1,0), (1,1) and side 2 has (0,2), (2,0), (2,2). No other tree has three partners: 2.</summary>
    [Test]
    public async Task Day03_counts_grid_aligned_squares_of_trees()
    {
        const string input = "###\n##.\n#.#";

        Assert.That(await Part1(new Day03(input)), Is.EqualTo("2"));
    }

    /// <summary>A diamond (0,1) (1,2) (2,1) (1,0) plus a tree at (0,0): side (1,1) from (0,1) is the only square, so 1 rotated and 0 grid-aligned.</summary>
    [Test]
    public async Task Day03_counts_rotated_squares()
    {
        const string input = "##.\n#.#\n.#.";

        Assert.That(await Part1(new Day03(input)), Is.EqualTo("0"));
        Assert.That(await Part2(new Day03(input)), Is.EqualTo("1"));
    }
}
