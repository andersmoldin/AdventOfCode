using Common;
using Microsoft.Extensions.Time.Testing;

namespace AdventOfCode.Test;

public class SubmissionLogTests
{
    private static readonly DateTimeOffset Start = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);

    private static SubmissionResponse Response(Verdict verdict, TimeSpan? wait = null) => new(verdict, verdict.ToString(), wait);

    [Test]
    public void A_fresh_answer_may_be_sent()
    {
        using var temp = new TempDirectory();
        var log = new SubmissionLog(Path.Combine(temp.Path, "05.answers.json"), new FakeTimeProvider(Start));

        Assert.That(log.WhyNot(1, "123"), Is.Null);
    }

    [Test]
    public void The_same_answer_is_never_sent_twice()
    {
        using var temp = new TempDirectory();
        var time = new FakeTimeProvider(Start);
        var log = new SubmissionLog(Path.Combine(temp.Path, "05.answers.json"), time);
        log.Record(1, "abc", Response(Verdict.Wrong, TimeSpan.FromMinutes(1)));
        time.Advance(TimeSpan.FromHours(1));

        Assert.That(log.WhyNot(1, "abc"), Does.Contain("redan"));
        Assert.That(log.WhyNot(2, "abc"), Is.Null);
    }

    [Test]
    public void Numbers_outside_known_bounds_are_refused()
    {
        using var temp = new TempDirectory();
        var time = new FakeTimeProvider(Start);
        var log = new SubmissionLog(Path.Combine(temp.Path, "05.answers.json"), time);
        log.Record(1, "100", Response(Verdict.TooHigh, TimeSpan.FromMinutes(1)));
        log.Record(1, "40", Response(Verdict.TooLow, TimeSpan.FromMinutes(1)));
        time.Advance(TimeSpan.FromHours(1));

        Assert.That(log.WhyNot(1, "150"), Does.Contain("för högt"));
        Assert.That(log.WhyNot(1, "12"), Does.Contain("för lågt"));
        Assert.That(log.WhyNot(1, "70"), Is.Null);
    }

    [Test]
    public void The_cooldown_from_the_site_is_respected()
    {
        using var temp = new TempDirectory();
        var time = new FakeTimeProvider(Start);
        var log = new SubmissionLog(Path.Combine(temp.Path, "05.answers.json"), time);
        log.Record(1, "1", Response(Verdict.Wrong, TimeSpan.FromMinutes(5)));

        time.Advance(TimeSpan.FromMinutes(4));
        Assert.That(log.WhyNot(1, "2"), Does.Contain("vänta"));
        time.Advance(TimeSpan.FromMinutes(1));
        Assert.That(log.WhyNot(1, "2"), Is.Null);
    }

    [Test]
    public void A_solved_part_takes_no_more_answers_and_the_log_survives_a_restart()
    {
        using var temp = new TempDirectory();
        var path = Path.Combine(temp.Path, "2026", "05.answers.json");
        var time = new FakeTimeProvider(Start);
        new SubmissionLog(path, time).Record(2, "777", Response(Verdict.Correct));

        var reopened = new SubmissionLog(path, time);

        Assert.That(reopened.CorrectAnswer(2), Is.EqualTo("777"));
        Assert.That(reopened.WhyNot(2, "778"), Does.Contain("777"));
    }

    [Test]
    public void An_answer_sent_too_soon_may_be_sent_again_later()
    {
        using var temp = new TempDirectory();
        var time = new FakeTimeProvider(Start);
        var log = new SubmissionLog(Path.Combine(temp.Path, "05.answers.json"), time);
        log.Record(1, "9", Response(Verdict.TooSoon, TimeSpan.FromSeconds(30)));

        time.Advance(TimeSpan.FromSeconds(30));

        Assert.That(log.WhyNot(1, "9"), Is.Null);
    }

    [Test]
    public void An_answer_the_site_never_judged_may_be_sent_again()
    {
        using var temp = new TempDirectory();
        var log = new SubmissionLog(Path.Combine(temp.Path, "05.answers.json"), new FakeTimeProvider(Start));
        log.Record(2, "9", Response(Verdict.AlreadySolvedOrLocked));

        Assert.That(log.WhyNot(2, "9"), Is.Null);
    }

    [TestCase("")]
    [TestCase("1 2")]
    public void Malformed_answers_are_refused(string answer)
    {
        using var temp = new TempDirectory();
        var log = new SubmissionLog(Path.Combine(temp.Path, "05.answers.json"), new FakeTimeProvider(Start));

        Assert.That(log.WhyNot(1, answer), Is.Not.Null);
    }
}
