# text-diagram by example

The exact rules are in [RULES.md](../RULES.md). This page shows them in use.

## 1. The common form

Every shape is written the same way. Only the shape word is required:

```
shape [Name] ["Label"] [position] [style] [{ block }]
```

```
box Repair "Repair it" below Start { background: #eef }
```

1. Names use the letters A to Z, digits and `_`. They are case sensitive.
2. Without a label, a shape shows its name.
3. `#` at the start of a line is a comment.
4. In Markdown, put the text in a fenced block labelled `diagram`.

## 2. Shapes

| Shape | Draws |
|---|---|
| `box` | Rectangle |
| `circle` | Circle |
| `decision` | Diamond |
| `state` | Rounded box |
| `class` | UML class |
| `start` | Filled dot |
| `end` | Ringed dot |
| `lifeline` | Participant box with a dashed line down |
| `note` | Comment box |
| `title` | Heading above the diagram |
| `group` | Frame around other statements |

A label can sit outside its shape:

```
circle Sync "Sync" at bottom
```

## 3. Positions

```
box A
box B right of A
box C below A
box D left of C
box E above D
box M between A and B
note "both" over A and B
```

1. With no position, a shape goes right of the shape written last, on its row.
2. Only `above` puts a shape higher.
3. If a spot is taken, only the shapes in the way move along: the rest of the row for `right of`, the rest of the column for `below`.
4. `horizontal` and `vertical` split the diagram into sections. Add `line` to draw the divider:

```
box A
box B
horizontal line
box C
box D
vertical line
box E
```

`horizontal` goes across everything, and C starts the row after it. `vertical` goes after C and D, and E goes right of it, on D's row. A shape stays in its section, so after the horizontal line, `right of A` is an error. `below B` is allowed: it goes in the first row after the line.

## 4. Connections

```
A [at side] arrow B [at side] [: Name] ["Label" [above|below]] [style]
```

```
A -> B
A at bottom -> B at top : Go "go" below { stroke: blue }
note "runs nightly" right of Go
```

| Arrow | Means |
|---|---|
| `->` or `calls` | Solid line, filled head |
| `-->` or `replies` | Dashed line, filled head |
| `->>` or `sends` | Solid line, open head |
| `<->` `<<->>` | Heads at both ends |
| `--` `-.-` | Plain solid and dashed lines |
| `extends` `implements` `has` `uses` | UML relations |

Sides are `left`, `right`, `top` and `bottom`, or `L`, `R`, `T` and `B`.

## 5. Sequence diagrams

```
title "Login"
numbers
lifeline Alice
lifeline Bob
Alice ->+ Bob : Login "login"
note "checks password" right of Login
Bob -->- Alice "token"
Alice ->x Bob "bye"
```

1. `+` after the arrow starts an activation bar, and `-` ends one.
2. `x` after the arrow ends the lifeline it reaches.
3. `numbers` numbers the messages.
4. A lifeline written later starts at that point in time.

## 6. Blocks in braces

A block holds a style, class members or text. What is inside decides which:

```
# A style
box A { fill: #eef }
# Class members
class User { + name; + login() }
# Text on two lines
box B {
  First line
  Second line
}
# Forced to be text
box C { text: color: red }
```

A comment is a line of its own. It cannot follow a statement.

1. Entries are separated by `;` or line breaks.
2. A block may start on the line after its statement.

## 7. Groups

A group is a shape whose block holds other statements:

```
group Retry "Retry loop"
{
  Alice -> Bob "login"
} { background: #fee; shape: round }
```

`shape` is `square`, `round`, `circle` or `diamond`.

## 8. Styles

```
styledef Urgent { background: #fdd; border-color: #c00 }
box A "Alarm" Urgent
box B { Urgent; border-style: dashed }
```

| Property | Does |
|---|---|
| `background`, `fill` | Fill colour |
| `border-color`, `stroke` | Outline colour |
| `border-width`, `stroke-width` | Outline width |
| `border-style` | `solid`, `dashed`, `dotted` or `none` |
| `color`, `font-size`, `font-weight`, `font-style`, `font-family` | Text |
| `width`, `height` | Length of a divider line |
| `shape` | Outline of a group |

## 9. Mistakes

Drawing stops at the first statement that cannot be read, and the error names its line. Words from earlier versions, such as `new row`, `destroy` or `via`, give an error that says what to write instead.
