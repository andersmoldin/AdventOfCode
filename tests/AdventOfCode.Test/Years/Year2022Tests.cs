using AoC2022;
using static AdventOfCode.Test.Years.Solve;

namespace AdventOfCode.Test.Years;

/// <summary>Handwritten inputs with answers worked out by hand; no puzzle text or real input.</summary>
public class Year2022Tests
{
    [Test]
    public async Task Day01_most_calories_and_top_three()
    {
        const string input = "1\n2\n\n10\n\n4\n4\n\n3\n";

        Assert.That(await Part1(new Day01(input)), Is.EqualTo("10"));
        Assert.That(await Part2(new Day01(input)), Is.EqualTo("21"));
    }

    [Test]
    public async Task Day02_scores_both_readings_of_the_strategy()
    {
        const string input = "A X\nC Y\nB Z\n";

        Assert.That(await Part1(new Day02(input)), Is.EqualTo("15"));
        Assert.That(await Part2(new Day02(input)), Is.EqualTo("18"));
    }

    [Test]
    public async Task Day03_shared_item_and_group_badge_priorities()
    {
        const string input = "xyZx\nAZcA\nmZnm\n";

        Assert.That(await Part1(new Day03(input)), Is.EqualTo("64"));
        Assert.That(await Part2(new Day03(input)), Is.EqualTo("52"));
    }

    /// <summary>"1-3,3-6" only touches at 3: it overlaps but neither range contains the other.</summary>
    [Test]
    public async Task Day04_full_containment_and_any_overlap()
    {
        const string input = "1-5,2-3\n2-3,1-5\n1-3,3-6\n1-2,4-5\n3-7,5-9\n";

        Assert.That(await Part1(new Day04(input)), Is.EqualTo("2"));
        Assert.That(await Part2(new Day04(input)), Is.EqualTo("4"));
    }

    [Test]
    public async Task Day05_moves_crates_one_by_one_and_all_at_once()
    {
        const string input = """
            [E] [B] [F]
            [A] [C] [D]
             1   2   3 

            move 2 from 2 to 1
            move 1 from 3 to 2
            """;

        Assert.That(await Part1(new Day05(input)), Is.EqualTo("CFD"));
        Assert.That(await Part2(new Day05(input)), Is.EqualTo("BFD"));
    }

    [Test]
    public async Task Day06_start_of_packet_and_start_of_message_markers()
    {
        Assert.That(await Part1(new Day06("aaabcdefghijklmnop\n")), Is.EqualTo("6"));
        Assert.That(await Part2(new Day06("aaabcdefghijklmnop\n")), Is.EqualTo("16"));
    }
}
