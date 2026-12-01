using System.Numerics;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Common;

/// <summary>
/// Every answer sent for one day, kept next to the input (git-ignored). It stops the tool from sending
/// an answer Advent of Code has already judged, a number outside a known too-high/too-low bound,
/// anything for a part that is already solved, or anything during the site's cooldown.
/// </summary>
public sealed class SubmissionLog
{
    private readonly string _path;
    private readonly TimeProvider _time;
    private readonly List<Attempt> _attempts;

    public SubmissionLog(string path, TimeProvider time)
    {
        _path = path;
        _time = time;
        _attempts = File.Exists(path)
            ? JsonSerializer.Deserialize(File.ReadAllText(path), SubmissionLogJson.Default.ListAttempt) ?? []
            : [];
    }

    public static SubmissionLog For(InputStore store, int year, int day, TimeProvider time) =>
        new(Path.ChangeExtension(store.PathFor(year, day), ".answers.json"), time);

    public IReadOnlyList<Attempt> Attempts => _attempts;

    public string? CorrectAnswer(int part) =>
        _attempts.FirstOrDefault(a => a.Part == part && a.Verdict == Verdict.Correct)?.Answer;

    /// <returns>Why the answer must not be sent, or <c>null</c> when it may be sent.</returns>
    public string? WhyNot(int part, string answer)
    {
        if (string.IsNullOrEmpty(answer) || answer.Any(char.IsWhiteSpace))
        {
            return "Svaret är tomt eller innehåller blanktecken.";
        }

        if (CorrectAnswer(part) is { } correct)
        {
            return $"Del {part} är redan löst med svaret {correct}.";
        }

        var notBefore = _attempts.Where(a => a.WaitUntil is not null).Select(a => a.WaitUntil!.Value).DefaultIfEmpty().Max();
        var now = _time.GetUtcNow();
        if (now < notBefore)
        {
            return $"Advent of Code bad oss vänta till {notBefore.ToLocalTime():HH:mm:ss} ({Math.Ceiling((notBefore - now).TotalSeconds)} s kvar).";
        }

        var judged = _attempts.Where(a => a.Part == part && a.Verdict is not (Verdict.TooSoon or Verdict.Unknown)).ToList();
        if (judged.FirstOrDefault(a => a.Answer == answer) is { } same)
        {
            return $"Svaret {answer} är redan skickat för del {part} och bedömdes {Describe(same.Verdict)}.";
        }

        if (BigInteger.TryParse(answer, out var number))
        {
            foreach (var attempt in judged)
            {
                if (!BigInteger.TryParse(attempt.Answer, out var bound))
                {
                    continue;
                }

                if (attempt.Verdict == Verdict.TooHigh && number >= bound)
                {
                    return $"{answer} kan inte stämma: {bound} var redan för högt.";
                }

                if (attempt.Verdict == Verdict.TooLow && number <= bound)
                {
                    return $"{answer} kan inte stämma: {bound} var redan för lågt.";
                }
            }
        }

        return null;
    }

    public void Record(int part, string answer, SubmissionResponse response)
    {
        var now = _time.GetUtcNow();
        _attempts.Add(new Attempt(part, answer, response.Verdict, now, response.Wait is { } wait ? now + wait : null));

        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(_path))!);
        var partial = _path + ".partial";
        File.WriteAllText(partial, JsonSerializer.Serialize(_attempts, SubmissionLogJson.Default.ListAttempt));
        File.Move(partial, _path, overwrite: true);
    }

    public static string Describe(Verdict verdict) => verdict switch
    {
        Verdict.Correct => "rätt",
        Verdict.Wrong => "fel",
        Verdict.TooHigh => "fel (för högt)",
        Verdict.TooLow => "fel (för lågt)",
        Verdict.TooSoon => "för tidigt skickat",
        Verdict.AlreadySolvedOrLocked => "redan löst eller inte upplåst",
        _ => "okänt svar från sajten",
    };

    public sealed record Attempt(int Part, string Answer, Verdict Verdict, DateTimeOffset At, DateTimeOffset? WaitUntil);
}

[JsonSourceGenerationOptions(WriteIndented = true, UseStringEnumConverter = true)]
[JsonSerializable(typeof(List<SubmissionLog.Attempt>))]
internal sealed partial class SubmissionLogJson : JsonSerializerContext;
