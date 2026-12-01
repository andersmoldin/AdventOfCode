using Runner;

namespace AdventOfCode.Test;

public class CommandLineTests
{
    [Test]
    public void No_arguments_solves_the_latest_day() =>
        Assert.That(CommandLine.Parse([]), Is.EqualTo(new SolveLatest()));

    [Test]
    public void All_solves_every_year() =>
        Assert.That(CommandLine.Parse(["all"]), Is.EqualTo(new SolveAll()));

    [Test]
    public void A_year_alone_solves_that_whole_year()
    {
        var command = (Solve)CommandLine.Parse(["2020"]);

        Assert.That((command.Year, command.Days), Is.EqualTo((2020, Array.Empty<int>())));
    }

    [Test]
    public void A_year_and_days_solves_those_days()
    {
        var command = (Solve)CommandLine.Parse(["2020", "3", "11"]);

        Assert.That((command.Year, command.Days), Is.EqualTo((2020, new[] { 3, 11 })));
    }

    [Test]
    public void A_day_can_run_on_another_input_file_such_as_the_puzzle_example() =>
        Assert.That(
            CommandLine.Parse(["2026", "3", "--input", "inputs/2026/03.example.txt"]),
            Is.EqualTo(new SolveFile(2026, 3, "inputs/2026/03.example.txt")));

    [Test]
    public void Fetch_takes_year_and_day() =>
        Assert.That(CommandLine.Parse(["fetch", "2026", "4"]), Is.EqualTo(new Fetch(2026, 4)));

    [Test]
    public void Puzzle_takes_year_and_day_and_can_be_told_that_part_1_is_solved()
    {
        Assert.That(CommandLine.Parse(["puzzle", "2026", "4"]), Is.EqualTo(new Puzzle(2026, 4, Part1Solved: false)));
        Assert.That(CommandLine.Parse(["puzzle", "2026", "4", "--part1-solved"]), Is.EqualTo(new Puzzle(2026, 4, Part1Solved: true)));
    }

    [Test]
    public void Submit_takes_year_day_part_and_answer() =>
        Assert.That(CommandLine.Parse(["submit", "2026", "4", "2", "abc"]), Is.EqualTo(new Submit(2026, 4, 2, "abc")));

    [Test]
    public void Visualize_takes_an_optional_frame_delay_and_input_file()
    {
        Assert.That(CommandLine.Parse(["visualize", "2026", "4"]), Is.EqualTo(new Visualize(2026, 4, null, null)));
        Assert.That(CommandLine.Parse(["visualize", "2026", "4", "--delay-ms", "20"]), Is.EqualTo(new Visualize(2026, 4, 20, null)));
        Assert.That(CommandLine.Parse(["visualize", "2026", "4", "--input", "inputs/ex.txt"]), Is.EqualTo(new Visualize(2026, 4, null, "inputs/ex.txt")));
        Assert.That(CommandLine.Parse(["visualize", "2026", "4", "--input", "e.txt", "--delay-ms", "5"]), Is.EqualTo(new Visualize(2026, 4, 5, "e.txt")));
    }

    [TestCase("submit", "2026", "4", "3", "abc")]
    [TestCase("submit", "2026", "4", "1")]
    [TestCase("fetch", "2026")]
    [TestCase("puzzle", "2026")]
    [TestCase("puzzle", "2026", "4", "--refresh")]
    [TestCase("2026", "x")]
    [TestCase("hello")]
    [TestCase("visualize", "2026", "4", "--input")]
    [TestCase("visualize", "2026", "4", "--delay-ms", "-1")]
    [TestCase("visualize", "2026", "4", "--delay-ms", "1", "--delay-ms", "2")]
    [TestCase("visualize", "2026", "4", "--fast")]
    [TestCase("2026", "13")]
    public void Anything_else_is_explained_instead_of_guessed(params string[] args)
    {
        var command = CommandLine.Parse(args);

        Assert.That(command, Is.TypeOf<Help>());
        Assert.That(((Help)command).Error, Is.Not.Null);
    }
}
