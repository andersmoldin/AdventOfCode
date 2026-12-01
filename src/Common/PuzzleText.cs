using System.Text;
using System.Text.RegularExpressions;
using AngleSharp.Dom;
using AngleSharp.Html.Parser;

namespace Common;

/// <summary>The puzzle description on a day's page, as markdown.</summary>
/// <param name="Parts">How many parts the page showed: part 2 appears only once part 1 is solved.</param>
public sealed partial record PuzzleText(string Markdown, int Parts)
{
    /// <summary>
    /// Takes the <c>article.day-desc</c> elements, one per visible part, and leaves out the rest of the page.
    /// Preformatted blocks, such as the puzzle's examples, are kept character for character.
    /// </summary>
    public static PuzzleText FromPage(string html)
    {
        var articles = new HtmlParser().ParseDocument(html).QuerySelectorAll("article.day-desc");
        if (articles.Length == 0)
        {
            throw new InvalidOperationException("Sidan från adventofcode.com innehåller ingen pusseltext (article.day-desc).");
        }

        if (articles.Length > 2)
        {
            throw new InvalidOperationException(
                $"Sidan från adventofcode.com har {articles.Length} delar med pusseltext; väntade en eller två. Sidans uppbyggnad kan ha ändrats.");
        }

        return new PuzzleText(string.Join("\n\n", articles.Select(Blocks)) + "\n", articles.Length);
    }

    /// <summary>The element's content as markdown blocks, separated by blank lines.</summary>
    private static string Blocks(IElement element)
    {
        var blocks = new List<string>();
        var text = new StringBuilder();

        void EndParagraph()
        {
            if (text.ToString().Trim() is { Length: > 0 } paragraph)
            {
                blocks.Add(paragraph);
            }

            text.Clear();
        }

        foreach (var node in element.ChildNodes)
        {
            if (node is IElement { LocalName: "h2" or "p" or "pre" or "ul" or "ol" or "div" } block)
            {
                EndParagraph();
                blocks.Add(block.LocalName switch
                {
                    "h2" => $"## {Inline(block)}",
                    "pre" => Fenced(block.TextContent),
                    "ul" or "ol" => List(block),
                    _ => Blocks(block),
                });
            }
            else
            {
                text.Append(Inline(node));
            }
        }

        EndParagraph();
        return string.Join("\n\n", blocks.Where(b => b.Length > 0));
    }

    private static string List(IElement list) =>
        string.Join('\n', list.Children.Select((item, index) =>
        {
            var marker = list.LocalName == "ol" ? $"{index + 1}. " : "- ";
            // Continuation lines are indented to stay inside the item; blank ones are left blank.
            return marker + string.Join('\n', Blocks(item).Split('\n').Select((line, i) =>
                i == 0 || line.Length == 0 ? line : new string(' ', marker.Length) + line));
        }));

    private static string Fenced(string content)
    {
        var fence = "```";
        while (content.Contains(fence, StringComparison.Ordinal))
        {
            fence += "`";
        }

        return $"{fence}\n{content.TrimEnd('\n')}\n{fence}";
    }

    private static string Inline(INode node) => node switch
    {
        IText text => WhitespaceRegex().Replace(text.Data, " "),
        IElement { LocalName: "br" } => "\n",
        IElement { LocalName: "code" } code => IsEmphasisedAsAWhole(code) ? $"**{CodeSpan(code)}**" : CodeSpan(code),
        IElement { LocalName: "em" } em => $"**{Children(em)}**",
        IElement { LocalName: "a" } link when link.GetAttribute("href") is { } href =>
            $"[{Children(link)}]({new Uri(AocClient.Site, href).AbsoluteUri})",
        IElement element => Children(element),
        _ => "",
    };

    private static string Children(IElement element) => string.Concat(element.ChildNodes.Select(Inline));

    // The site marks an example's answer as <code><em>…</em></code>; markdown needs the emphasis outside the code.
    // Inside an <em> the text is already emphasised.
    private static bool IsEmphasisedAsAWhole(IElement code) =>
        code.QuerySelector("em")?.TextContent == code.TextContent && code.Closest("em") is null;

    private static string CodeSpan(IElement code) =>
        code.TextContent.Contains('`') ? $"`` {code.TextContent} ``" : $"`{code.TextContent}`";

    [GeneratedRegex(@"\s+")]
    private static partial Regex WhitespaceRegex();
}
