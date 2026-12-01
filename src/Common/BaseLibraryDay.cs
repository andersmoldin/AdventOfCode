using AoCHelper;

namespace Common;

/// <summary>
/// Base class for every day in every year.
/// <para>
/// Real runs use the parameterless constructor: the input is read from <see cref="InputFilePath"/>,
/// which points into the local input store (never into git, see <see cref="InputStore"/>).
/// Tests use the <c>(string input)</c> constructor to solve a small, handwritten input.
/// </para>
/// </summary>
public abstract class BaseLibraryDay : BaseDay
{
    private readonly string? _providedInput;
    private string? _input;
    private string[]? _lines;

    protected BaseLibraryDay() { }

    protected BaseLibraryDay(string input)
    {
        ArgumentNullException.ThrowIfNull(input);
        _providedInput = input;
    }

    protected abstract int Year { get; }

    /// <summary>The day's input file in the local input store.</summary>
    public override string InputFilePath => InputStore.FromEnvironment().PathFor(Year, (int)CalculateIndex());

    /// <summary>
    /// The whole input with <c>\r\n</c> turned into <c>\n</c> and trailing newlines removed.
    /// Leading whitespace and inner blank lines are kept.
    /// </summary>
    protected string Input => _input ??= Normalize(_providedInput ?? File.ReadAllText(InputFilePath));

    /// <summary><see cref="Input"/> split on <c>\n</c>.</summary>
    protected IReadOnlyList<string> Lines => _lines ??= Input.Split('\n');

    private static string Normalize(string raw) => raw.ReplaceLineEndings("\n").TrimEnd('\n');
}
