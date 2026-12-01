using AoC2018;
using static AdventOfCode.Test.Years.Solve;

namespace AdventOfCode.Test.Years;

/// <summary>Handwritten inputs with answers worked out by hand; no puzzle text or real input.</summary>
public class Year2018Tests
{
    [Test]
    public async Task Day01_sums_changes_and_finds_the_first_repeat()
    {
        Assert.That(await Part1(new Day01("+3\n-1\n+2\n-5\n")), Is.EqualTo("-1"));
        Assert.That(await Part2(new Day01("+3\n-1\n+2\n-5\n")), Is.EqualTo("2"));
    }

    [Test]
    public async Task Day01_counts_the_starting_frequency_as_seen() =>
        Assert.That(await Part2(new Day01("+2\n-2\n")), Is.EqualTo("0"));

    [Test]
    public async Task Day02_checksum_and_common_letters()
    {
        Assert.That(await Part1(new Day02("aab\nbbb\nccd\nxyz\n")), Is.EqualTo("2"));
        Assert.That(await Part2(new Day02("abcd\nqrst\nabxd\n")), Is.EqualTo("abd"));
    }

    [Test]
    public async Task Day03_overlapping_fabric_and_the_intact_claim()
    {
        const string input = "#1 @ 0,0: 2x2\n#2 @ 1,1: 2x2\n#3 @ 5,5: 1x1\n";

        Assert.That(await Part1(new Day03(input)), Is.EqualTo("1"));
        Assert.That(await Part2(new Day03(input)), Is.EqualTo("3"));
    }

    [Test]
    public async Task Day04_sleepiest_guard_and_most_regular_minute()
    {
        const string input = """
            [1518-03-02 00:30] falls asleep
            [1518-03-01 00:00] Guard #10 begins shift
            [1518-03-01 00:05] falls asleep
            [1518-03-01 00:55] wakes up
            [1518-03-02 00:00] Guard #99 begins shift
            [1518-03-02 00:32] wakes up
            [1518-03-03 00:00] Guard #99 begins shift
            [1518-03-03 00:30] falls asleep
            [1518-03-03 00:32] wakes up
            [1518-03-04 23:58] Guard #99 begins shift
            [1518-03-05 00:30] falls asleep
            [1518-03-05 00:32] wakes up
            """;

        Assert.That(await Part1(new Day04(input)), Is.EqualTo("50"));
        Assert.That(await Part2(new Day04(input)), Is.EqualTo("2970"));
    }

    [Test]
    public async Task Day05_reacts_the_polymer()
    {
        Assert.That(await Part1(new Day05("abBAcdDe\n")), Is.EqualTo("2"));
        Assert.That(await Part2(new Day05("abBAcdDe\n")), Is.EqualTo("1"));
    }
}
