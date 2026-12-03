using AoCHelper;
using Common;

namespace AdventOfCode.Test.Years;

/// <summary>
/// Answers for the captain's own inputs. Inputs are never committed, so these tests run only where the
/// input is in the local input store (run <c>fetch</c> first) and are skipped everywhere else, CI included.
/// A <c>null</c> answer means that part was never solved.
/// </summary>
public class RealInputTests
{
    [TestCase(typeof(AoC2018.Day01), "437", "655")]
    [TestCase(typeof(AoC2018.Day02), "7808", "efmyhuckqldtwjyvisipargno")]
    [TestCase(typeof(AoC2018.Day03), "118223", "412")]
    [TestCase(typeof(AoC2018.Day04), "3212", "4966")]
    [TestCase(typeof(AoC2018.Day05), "11242", "5492")]
    [TestCase(typeof(AoC2019.Day01), "3239890", "4856963")]
    [TestCase(typeof(AoC2019.Day02), "4462686", "5936")]
    [TestCase(typeof(AoC2020.Day01), "138379", "85491920")]
    [TestCase(typeof(AoC2020.Day02), "607", "321")]
    [TestCase(typeof(AoC2020.Day03), "209", "1574890240")]
    [TestCase(typeof(AoC2020.Day04), "254", "184")]
    [TestCase(typeof(AoC2020.Day05), "838", "714")]
    [TestCase(typeof(AoC2020.Day06), "6775", "3356")]
    [TestCase(typeof(AoC2020.Day07), "296", null)]
    [TestCase(typeof(AoC2020.Day08), "1548", "1375")]
    [TestCase(typeof(AoC2020.Day09), "26796446", "3353494")]
    [TestCase(typeof(AoC2020.Day10), "2046", null)]
    [TestCase(typeof(AoC2020.Day11), "2344", null)]
    [TestCase(typeof(AoC2021.Day01), "1374", "1418")]
    [TestCase(typeof(AoC2021.Day02), "1924923", "1982495697")]
    [TestCase(typeof(AoC2021.Day03), "3277364", "5736383")]
    [TestCase(typeof(AoC2021.Day04), "50008", "17408")]
    [TestCase(typeof(AoC2022.Day01), "67658", "200158")]
    [TestCase(typeof(AoC2022.Day02), "12586", "13193")]
    [TestCase(typeof(AoC2022.Day03), "7997", "2545")]
    [TestCase(typeof(AoC2022.Day04), "450", "837")]
    [TestCase(typeof(AoC2022.Day05), "RTGWZTHLD", "STHGRZZFR")]
    [TestCase(typeof(AoC2022.Day06), "1707", "3697")]
    [TestCase(typeof(AoC2026.Day01), "64195560", "294123312")]
    [TestCase(typeof(AoC2026.Day02), "3681", "5935")]
    [TestCase(typeof(AoC2026.Day03), "349", "1862")]
    public async Task Solves_the_real_input(Type type, string? part1, string? part2)
    {
#pragma warning disable IL2067 // The test project is not trimmed; every day class has a public parameterless constructor.
        var day = (BaseLibraryDay)Activator.CreateInstance(type)!;
#pragma warning restore IL2067
        if (!File.Exists(day.InputFilePath))
        {
            Assert.Ignore($"Indata saknas lokalt: {day.InputFilePath}");
        }

        await AssertPart(day.Solve_1, part1);
        await AssertPart(day.Solve_2, part2);
    }

    private static async Task AssertPart(Func<ValueTask<string>> solve, string? expected)
    {
        if (expected is null)
        {
            await Assert.ThatAsync(async () => await solve(), Throws.TypeOf<NotImplementedException>());
        }
        else
        {
            Assert.That(await solve(), Is.EqualTo(expected));
        }
    }
}
