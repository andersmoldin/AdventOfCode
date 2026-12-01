using Common;

namespace AdventOfCode.Test;

public class DayCatalogTests
{
    private abstract class FakeDay : BaseLibraryDay
    {
        protected override int Year => 2000;
        public override ValueTask<string> Solve_1() => new("");
        public override ValueTask<string> Solve_2() => new("");
    }

    private sealed class Day01 : FakeDay;
    private sealed class Day_07 : FakeDay;
    private sealed class Day12 : FakeDay;
    private sealed class Day13 : FakeDay;
    private sealed class Helper;
    private sealed class Wrongly_Named : FakeDay;

    [Test]
    public void Days_are_found_by_class_name_and_sorted()
    {
        var catalog = DayCatalog.From(new Dictionary<int, IEnumerable<Type>>
        {
            [2026] = [typeof(Day12), typeof(Helper), typeof(Day01), typeof(FakeDay)],
            [2018] = [typeof(Day_07)],
        });

        Assert.That(
            catalog.Days.Select(d => (d.Year, d.Day, d.Type)),
            Is.EqualTo(new[] { (2018, 7, typeof(Day_07)), (2026, 1, typeof(Day01)), (2026, 12, typeof(Day12)) }));
    }

    [Test]
    public void A_day_class_with_an_unreadable_name_fails_visibly()
    {
        var error = Assert.Throws<InvalidOperationException>(() =>
            DayCatalog.From(new Dictionary<int, IEnumerable<Type>> { [2026] = [typeof(Wrongly_Named)] }));

        Assert.That(error!.Message, Does.Contain(nameof(Wrongly_Named)));
    }

    [Test]
    public void A_day_that_does_not_exist_that_year_fails_visibly()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            DayCatalog.From(new Dictionary<int, IEnumerable<Type>> { [2026] = [typeof(Day13)] }));
    }
}
