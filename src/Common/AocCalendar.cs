namespace Common;

/// <summary>Which puzzles exist and when they unlock.</summary>
public static class AocCalendar
{
    public const int FirstYear = 2015;

    /// <summary>From 2025 on, Advent of Code has 12 puzzles instead of 25.</summary>
    public static int DaysIn(int year) => year >= 2025 ? 12 : 25;

    public static void Validate(int year, int day)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(year, FirstYear);
        ArgumentOutOfRangeException.ThrowIfLessThan(day, 1);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(day, DaysIn(year));
    }

    /// <summary>Puzzles unlock at midnight US Eastern Standard Time (UTC-5).</summary>
    public static DateTimeOffset UnlocksAt(int year, int day)
    {
        Validate(year, day);
        return new DateTimeOffset(year, 12, day, 5, 0, 0, TimeSpan.Zero);
    }
}
