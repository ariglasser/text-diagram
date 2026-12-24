# text-diagram

Sequence, flow, state and simple class diagrams from plain text. **You** say where things go (`right of`, `below`), so the picture does not rearrange itself when you edit it.

- A web component, `<text-diagram>`: one script file, no dependencies, draws SVG in the browser.
- A terminal viewer, `tdview`: shows a Markdown file in iTerm2 with its diagrams as pictures.
- Works in [Claude artifacts](docs/claude-artifacts.md).

Syntax: [by example](docs/syntax.md) · [exact rules](RULES.md) · [feature tour](https://ariglasser.github.io/text-diagram/)

## Quick start: a web page

1. Download [`text-diagram.js`](text-diagram.js) and put it next to your page.
2. Save this as `page.html` and open it:

```html
<!doctype html>
<meta charset="utf-8">
<text-diagram><pre>
lifeline Alice
lifeline Bob
Alice calls Bob "login"
note "checks password"
Bob replies Alice "token"
</pre></text-diagram>
<script src="text-diagram.js"></script>
```

The **Text** button shows the source. Edit it and press **Diagram** to see the result. Edits are not saved: reloading the page brings back the original.

If the script does not load, readers still see the text.

In HTML, write a literal `<` followed by a letter as `&lt;`. The arrows `<->` and `<<->>` can be typed as they are.

## Quick start: Markdown in iTerm2

Needs [Node.js](https://nodejs.org) 18 or newer.

1. Install: `npm install -g github:ariglasser/text-diagram`
2. View a file: `tdview notes.md`

In the Markdown file, label the fence `diagram`:

````markdown
```diagram
box A "Start"
box B "Done" right of A
A -> B "go"
```
````

| Option | Does |
|---|---|
| `--png <dir>` | Also saves each diagram as a PNG file |
| `--force` | Sends images even if the terminal is not detected as iTerm2 |

In other terminals `tdview` shows the diagram text. Inside `tmux` images may not appear.

## The syntax in one minute

Every shape is written the same way: **shape, name, "label", position, style**. Blocks in braces hold styles, class members, longer text or a group's contents.

```
title "Repair flow"
start
box Repair below start
decision Parts "Parts?" below Repair
box Order right of Parts
box Fix "Fix it" below Parts
end below Fix

start -> Repair
Repair -> Parts
Parts -> Fix "yes"
Parts -> Order "no"
Order at top -> Repair at right "arrived" { border-color: #c00 }
Fix -> end
```

| You want | Write |
|---|---|
| Shapes | `box` `circle` `decision` `state` `class` `start` `end` `lifeline` `note` `title` `group` |
| Positions | `right of A` `left of A` `above A` `below A` `between A and B` `over A and B` |
| New row or column | `horizontal`, `vertical`, and with a line drawn: `horizontal line`, `vertical line` |
| Connections | `A [at side] arrow B [at side] [: Name] ["Label" [above\|below]]` |
| Arrows | `->` `-->` `->>` `<->` `<<->>`, lines `--` `-.-`, words `calls` `replies` `sends` `extends` `implements` `has` `uses` |
| Activation bars | `A ->+ B`, then `B -->- A`. End a lifeline with `A ->x B` |
| Blocks | `{ fill: red }`, `class User { + name; + login() }`, `box A { two\nlines }` |
| Groups | `group Retry "Retry loop" { ... } { shape: round }` |
| Extras | `numbers`, `styledef Name { ... }` |

A shape with no position goes right of the one written last. Only `above` puts a shape higher.

Shapes must be written before connections use them. Drawing stops at the first bad line and says which one. Examples are in [docs/syntax.md](docs/syntax.md), and the exact rules in [RULES.md](RULES.md).

## Use from JavaScript

```js
const { render } = require('./text-diagram.js'); // in a browser: window.TextDiagram
const { svg, width, height, error } = render('box A\nbox B\nA -> B');
// error is null, or { line, message }
```

## Limits

- Hebrew and other right-to-left text are not supported.
- Text width is estimated, so very wide characters may not fit their shape exactly.
- Arrow routing is simple. In a crowded diagram, move shapes or add `at left`, `at right`, `at top` or `at bottom` to either end.
- Not yet tested in a Confluence HTML macro.

## Development

`npm install`, then `npm test`. The feature tour is `index.html`.

No licence has been chosen yet, so all rights are reserved for now.
