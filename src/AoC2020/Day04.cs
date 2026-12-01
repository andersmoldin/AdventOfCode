using System.Text.RegularExpressions;

namespace AoC2020;

/// <summary>Passport Processing.</summary>
public partial class Day04 : Base2020Day
{
    private static readonly string[] RequiredFields = ["byr", "iyr", "eyr", "hgt", "hcl", "ecl", "pid"];
    private static readonly string[] EyeColors = ["amb", "blu", "brn", "gry", "grn", "hzl", "oth"];

    public Day04() { }

    public Day04(string input) : base(input) { }

    /// <summary>Passports are separated by blank lines; fields by spaces or newlines.</summary>
    private IEnumerable<Dictionary<string, string>> Passports =>
        Input.Split("\n\n").Select(passport => passport
            .Split([' ', '\n'], StringSplitOptions.RemoveEmptyEntries)
            .Select(entry => entry.Split(':'))
            .ToDictionary(pair => pair[0], pair => pair[1]));

    private static bool HasRequiredFields(Dictionary<string, string> passport) => RequiredFields.All(passport.ContainsKey);

    private static bool IsValidValue(KeyValuePair<string, string> field) => field.Key switch
    {
        "byr" => int.Parse(field.Value) is >= 1920 and <= 2002,
        "iyr" => int.Parse(field.Value) is >= 2010 and <= 2020,
        "eyr" => int.Parse(field.Value) is >= 2020 and <= 2030,
        "hgt" => HeightPattern().IsMatch(field.Value),
        "hcl" => HairColorPattern().IsMatch(field.Value),
        "ecl" => EyeColors.Contains(field.Value),
        "pid" => PassportIdPattern().IsMatch(field.Value),
        "cid" => true,
        _ => throw new InvalidOperationException($"Okänt fält {field.Key}."),
    };

    public override ValueTask<string> Solve_1() => new(Passports.Count(HasRequiredFields).ToString());

    public override ValueTask<string> Solve_2() =>
        new(Passports.Count(p => HasRequiredFields(p) && p.All(IsValidValue)).ToString());

    [GeneratedRegex("^(1([5-8][0-9]|9[0-3])cm|(59|6[0-9]|7[0-6])in)$")]
    private static partial Regex HeightPattern();

    [GeneratedRegex("^#[0-9a-f]{6}$")]
    private static partial Regex HairColorPattern();

    [GeneratedRegex("^[0-9]{9}$")]
    private static partial Regex PassportIdPattern();
}
