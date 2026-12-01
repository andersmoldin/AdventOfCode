using Common;

namespace AdventOfCode.Test;

public class BaseLibraryDayTests
{
    private sealed class Echo : BaseLibraryDay
    {
        public Echo(string input) : base(input) { }

        protected override int Year => 2000;

        public override ValueTask<string> Solve_1() => new(Input);

        public override ValueTask<string> Solve_2() => new(string.Join("|", Lines));
    }

    [Test]
    public async Task Input_normalizes_line_endings_and_drops_trailing_newlines()
    {
        var day = new Echo("a\r\nb\n\n");

        Assert.That(await day.Solve_1(), Is.EqualTo("a\nb"));
    }

    [Test]
    public async Task Lines_keeps_inner_blank_lines_and_leading_spaces()
    {
        var day = new Echo("  x\n\ny\n");

        Assert.That(await day.Solve_2(), Is.EqualTo("  x||y"));
    }
}
