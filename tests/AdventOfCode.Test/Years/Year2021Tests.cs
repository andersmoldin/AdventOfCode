using AoC2021;
using static AdventOfCode.Test.Years.Solve;

namespace AdventOfCode.Test.Years;

/// <summary>Handwritten inputs with answers worked out by hand; no puzzle text or real input.</summary>
public class Year2021Tests
{
    [Test]
    public async Task Day01_counts_increases_single_and_in_windows_of_three()
    {
        Assert.That(await Part1(new Day01("5\n3\n4\n6\n2\n8\n")), Is.EqualTo("3"));
        Assert.That(await Part2(new Day01("5\n3\n4\n6\n2\n8\n")), Is.EqualTo("2"));
    }

    [Test]
    public async Task Day02_steers_the_submarine_with_and_without_aim()
    {
        const string input = "down 4\nforward 3\nup 1\nforward 2\n";

        Assert.That(await Part1(new Day02(input)), Is.EqualTo("15"));
        Assert.That(await Part2(new Day02(input)), Is.EqualTo("90"));
    }

    [Test]
    public async Task Day03_power_and_life_support_ratings()
    {
        const string input = "1100\n1010\n1001\n0110\n0011\n";

        Assert.That(await Part1(new Day03(input)), Is.EqualTo("50"));
        Assert.That(await Part2(new Day03(input)), Is.EqualTo("30"));
    }

    [Test]
    public async Task Day04_first_and_last_winning_board()
    {
        const string input = """
            1,6,11,16,50,21,2

             1  2  3  4  5
             6  7  8  9 10
            11 12 13 14 15
            16 17 18 19 20
            21 22 23 24 25

            26 27 28 29 30
            31 32 33 34 35
            36 37 38 39 40
            41 42 43 44 45
             1  6 11 16 50
            """;

        Assert.That(await Part1(new Day04(input)), Is.EqualTo("35500"));
        Assert.That(await Part2(new Day04(input)), Is.EqualTo("5670"));
    }
}
