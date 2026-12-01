using System.Diagnostics.CodeAnalysis;
using System.Text.RegularExpressions;

namespace Common;

/// <param name="Type">The day class; its constructors are created through reflection.</param>
public sealed record DayEntry(
    int Year,
    int Day,
    [property: DynamicallyAccessedMembers(DynamicallyAccessedMemberTypes.PublicConstructors)] Type Type);

/// <summary>
/// Every solved day, found without creating any day object (a day reads its input when it is created).
/// The day number comes from the class name, <c>DayNN</c> or <c>Day_NN</c>, the same rule AoCHelper uses.
/// </summary>
public sealed partial class DayCatalog
{
    private DayCatalog(IReadOnlyList<DayEntry> days) => Days = days;

    public IReadOnlyList<DayEntry> Days { get; }

    [UnconditionalSuppressMessage("Trimming", "IL2067", Justification = "Day types come from Assembly.GetTypes() and the app is never trimmed.")]
    [UnconditionalSuppressMessage("Trimming", "IL2072", Justification = "Day types come from Assembly.GetTypes() and the app is never trimmed.")]
    public static DayCatalog From(IReadOnlyDictionary<int, IEnumerable<Type>> typesByYear)
    {
        var days = new List<DayEntry>();

        foreach (var (year, types) in typesByYear)
        {
            foreach (var type in types.Where(t => typeof(BaseLibraryDay).IsAssignableFrom(t) && !t.IsAbstract))
            {
                var match = DayName().Match(type.Name);
                if (!match.Success)
                {
                    throw new InvalidOperationException(
                        $"{type.FullName} ärver BaseLibraryDay men heter inte DayNN eller Day_NN, så dagen går inte att läsa ut.");
                }

                var day = int.Parse(match.Groups[1].Value);
                AocCalendar.Validate(year, day);
                days.Add(new DayEntry(year, day, type));
            }
        }

        var duplicate = days.GroupBy(d => (d.Year, d.Day)).FirstOrDefault(g => g.Count() > 1);
        if (duplicate is not null)
        {
            throw new InvalidOperationException(
                $"{duplicate.Key.Year} dag {duplicate.Key.Day} finns flera gånger: {string.Join(", ", duplicate.Select(d => d.Type.FullName))}.");
        }

        return new DayCatalog([.. days.OrderBy(d => d.Year).ThenBy(d => d.Day)]);
    }

    [UnconditionalSuppressMessage("Trimming", "IL2026", Justification = "The app is never trimmed, so every day type is still there.")]
    public static DayCatalog FromAssemblies(IReadOnlyDictionary<int, System.Reflection.Assembly> assemblies) =>
        From(assemblies.ToDictionary(pair => pair.Key, pair => (IEnumerable<Type>)pair.Value.GetTypes()));

    [GeneratedRegex(@"^Day_?(\d{1,2})$")]
    private static partial Regex DayName();
}
