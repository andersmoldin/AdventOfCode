using AoC2020;
using Common;
using static AdventOfCode.Test.Years.Solve;

namespace AdventOfCode.Test.Years;

/// <summary>Handwritten inputs with answers worked out by hand; no puzzle text or real input.</summary>
public class Year2020Tests
{
    [Test]
    public async Task Day01_two_and_three_entries_that_sum_to_2020()
    {
        Assert.That(await Part1(new Day01("1000\n500\n1020\n520\n")), Is.EqualTo("1020000"));
        Assert.That(await Part2(new Day01("1000\n500\n1020\n520\n")), Is.EqualTo("260000000"));
    }

    [Test]
    public async Task Day01_never_uses_the_same_entry_twice() =>
        Assert.That(await Part1(new Day01("1010\n2000\n20\n")), Is.EqualTo("40000"));

    [Test]
    public async Task Day02_counts_valid_passwords_under_both_policies()
    {
        const string input = "1-2 x: xxa\n2-3 y: yab\n1-3 z: zbz\n1-3 k: kbc\n";

        Assert.That(await Part1(new Day02(input)), Is.EqualTo("3"));
        Assert.That(await Part2(new Day02(input)), Is.EqualTo("1"));
    }

    [Test]
    public async Task Day03_counts_trees_on_each_slope()
    {
        const string input = "....\n#..#\n###.\n...#\n";

        Assert.That(await Part1(new Day03(input)), Is.EqualTo("2"));
        Assert.That(await Part2(new Day03(input)), Is.EqualTo("16"));
    }

    [Test]
    public async Task Day04_checks_fields_then_values()
    {
        const string input = """
            byr:1980 iyr:2015 eyr:2025 hgt:180cm hcl:#a1b2c3 ecl:brn pid:012345678

            byr:1980 iyr:2015 eyr:2025 hgt:180cm hcl:#a1b2c3 ecl:brn

            byr:2010 iyr:2015 eyr:2025 hgt:70in hcl:#ffffff ecl:grn pid:000000001 cid:5

            hgt:60in pid:123456789
            ecl:amb hcl:#000aaa eyr:2030 iyr:2010 byr:1920
            """;

        Assert.That(await Part1(new Day04(input)), Is.EqualTo("3"));
        Assert.That(await Part2(new Day04(input)), Is.EqualTo("2"));
    }

    [Test]
    public async Task Day05_highest_seat_and_the_gap()
    {
        const string input = "FFFFFFFLLR\nFFFFFFFLRR\nFFFFFFFRLL\nFFFFFFFLLL\n";

        Assert.That(await Part1(new Day05(input)), Is.EqualTo("4"));
        Assert.That(await Part2(new Day05(input)), Is.EqualTo("2"));
    }

    [Test]
    public async Task Day06_anyone_and_everyone_answered_yes()
    {
        const string input = "ab\nbc\n\nx\n\nmn\nnm\nn\n";

        Assert.That(await Part1(new Day06(input)), Is.EqualTo("6"));
        Assert.That(await Part2(new Day06(input)), Is.EqualTo("3"));
    }

    [Test]
    public async Task Day07_bags_that_can_hold_shiny_gold()
    {
        const string input = """
            light red bags contain 1 shiny gold bag.
            dark blue bags contain 2 light red bags, 1 dim tan bag.
            dim tan bags contain no other bags.
            shiny gold bags contain 3 dim tan bags.
            pale pink bags contain 1 dark blue bag.
            """;

        Assert.That(await Part1(new Day07(input)), Is.EqualTo("3"));
        await Assert.ThrowsAsync<NotImplementedException>(async () => await Part2(new Day07(input)));
    }

    [Test]
    public async Task Day08_accumulator_at_the_loop_and_after_the_repair()
    {
        const string input = "nop +0\nacc +5\njmp +2\nacc +100\njmp -3\nacc +7\n";

        Assert.That(await Part1(new Day08(input)), Is.EqualTo("5"));
        Assert.That(await Part2(new Day08(input)), Is.EqualTo("12"));
    }

    [Test]
    public async Task Day09_first_invalid_number_and_its_contiguous_range()
    {
        var input = string.Join('\n', Enumerable.Range(1, 25).Concat([26, 49, 100])) + "\n";

        Assert.That(await Part1(new Day09(input)), Is.EqualTo("100"));
        Assert.That(await Part2(new Day09(input)), Is.EqualTo("25"));
    }

    [Test]
    public async Task Day10_multiplies_one_and_three_jolt_differences_only()
    {
        Assert.That(await Part1(new Day10("1\n4\n5\n7\n9\n12\n")), Is.EqualTo("6"));
        await Assert.ThrowsAsync<NotImplementedException>(async () => await Part2(new Day10("1\n")));
    }

    [Test]
    public async Task Day11_seats_settle()
    {
        Assert.That(await Part1(new Day11("L.L\nLLL\nL.L\n")), Is.EqualTo("6"));
        await Assert.ThrowsAsync<NotImplementedException>(async () => await Part2(new Day11("L\n")));
    }

    [Test]
    public async Task Day11_visualization_draws_every_round_until_the_seats_settle()
    {
        var output = new StringWriter();

        await using (var animation = new TerminalAnimation(output, TimeSpan.Zero, TimeProvider.System))
        {
            await new Day11("L.L\nLLL\nL.L\n").VisualizeAsync(animation, CancellationToken.None);
        }

        var screen = output.ToString();
        Assert.That(screen, Does.Contain("Runda 0, upptagna: 0"));
        Assert.That(screen, Does.Contain("Runda 1, upptagna: 7"), "everyone sits down");
        Assert.That(screen, Does.Contain("Runda 2, upptagna: 6"), "the middle seat empties");
        Assert.That(screen, Does.Not.Contain("Runda 3"), "the seats have settled");
    }
}
