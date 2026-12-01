using Common;

namespace AdventOfCode.Test;

public class VerdictParsingTests
{
    private static SubmissionResponse Parse(string articleText) =>
        AocClient.ParseVerdict($"<html><main><article><p>{articleText}</p></article></main></html>");

    [Test]
    public void Too_high_is_recognised_with_its_cooldown()
    {
        var response = Parse("That's not the right answer; your answer is too high.  If you're stuck, make sure you're using the full input data; there are also some general tips on the <a href=\"/2026/about\">about page</a>, or you can ask for hints on the <a href=\"https://www.reddit.com/r/adventofcode/\" target=\"_blank\">subreddit</a>.  Please wait one minute before trying again. <a href=\"/2026/day/1\">[Return to Day 1]</a>");

        Assert.That(response.Verdict, Is.EqualTo(Verdict.TooHigh));
        Assert.That(response.Wait, Is.EqualTo(TimeSpan.FromMinutes(1)));
        Assert.That(response.Message, Does.Not.Contain("<a"));
    }

    [Test]
    public void Too_low_is_recognised()
    {
        Assert.That(Parse("That's not the right answer; your answer is too low.  Please wait one minute before trying again.").Verdict, Is.EqualTo(Verdict.TooLow));
    }

    [Test]
    public void A_wrong_answer_without_a_hint_keeps_the_longer_cooldown()
    {
        var response = Parse("That's not the right answer.  Because you have guessed incorrectly 4 times on this puzzle, please wait 5 minutes before trying again.");

        Assert.That(response.Verdict, Is.EqualTo(Verdict.Wrong));
        Assert.That(response.Wait, Is.EqualTo(TimeSpan.FromMinutes(5)));
    }

    [Test]
    public void Answering_too_soon_reports_the_time_left()
    {
        var response = Parse("You gave an answer too recently; you have to wait after submitting an answer before trying again.  You have 1m 14s left to wait.");

        Assert.That(response.Verdict, Is.EqualTo(Verdict.TooSoon));
        Assert.That(response.Wait, Is.EqualTo(TimeSpan.FromSeconds(74)));
    }

    [Test]
    public void Answering_a_solved_or_locked_part_is_recognised()
    {
        Assert.That(
            Parse("You don't seem to be solving the right level.  Did you already complete it?").Verdict,
            Is.EqualTo(Verdict.AlreadySolvedOrLocked));
    }

    [Test]
    public void Anything_else_is_unknown_and_keeps_the_text()
    {
        var response = AocClient.ParseVerdict("<html><body>Something new</body></html>");

        Assert.That(response.Verdict, Is.EqualTo(Verdict.Unknown));
        Assert.That(response.Message, Is.EqualTo("Something new"));
    }
}
