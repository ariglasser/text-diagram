# Using text-diagram in a Claude artifact

Notes for Claude, or for anyone asking Claude to draw with this library.

## What to ask

> Make an artifact with a diagram of ... using text-diagram from https://github.com/ariglasser/text-diagram. Read docs/claude-artifacts.md there first.

Claude may not be able to fetch the repository from every chat. If so, attach `text-diagram.js` and this file.

## Instructions for Claude

1. Read `RULES.md` and `docs/syntax.md`. Do not guess the syntax, and do not use Mermaid or Web Sequence Diagrams syntax.
2. Put the **whole** of `text-diagram.js` inline in a `<script>` element. Artifacts may block outside scripts, so do not link to it.
3. Copy the file byte for byte. Do not shorten or rewrite it.
4. Put each diagram's text in a `<pre>` inside `<text-diagram>`:

```html
<text-diagram><pre>
lifeline User
lifeline Claude
User calls Claude "draw this"
Claude replies User "diagram"
</pre></text-diagram>
<script>
/* contents of text-diagram.js */
</script>
```

5. Declare every shape before an arrow uses it.
6. Place shapes with `right of`, `below` and so on. There is no automatic layout. A shape with no position goes right of the one written last. Use `horizontal` to start a new row.
7. Write `<` followed by a letter as `&lt;`.
8. Diagrams are drawn on a white background in both light and dark themes.

## Check the result

Each diagram shows `Line N: ...` underneath if a line could not be read. Fix it before handing the artifact over.
