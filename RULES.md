# text-diagram: exact rules

This file states precisely what `text-diagram.js` accepts and where it places things. [docs/syntax.md](docs/syntax.md) explains the same rules with examples. If the two disagree, this file and the code are right.

## 1. Lines and words

1. The text is read one line at a time, from the top. Windows line endings are treated as ordinary ones.
2. Spaces at the start and end of a line are ignored, except to recognise class members (section 9).
3. A blank line does nothing.
4. A line whose first character is `#` is a comment. Class members are the one exception (section 9).
5. Drawing stops at the first line that cannot be read. Everything above it is drawn, and the error gives that line's number.
6. A line that draws something has one of these forms. Square brackets mark optional parts:

```
shape [Name] ["Label"] [position] [{ style }]
line [Name] [position] [{ style }]
A [via side] arrow B [via side] [Name] ["Label"] [position] [{ style }]
```

Where:

1. `shape` is `box`, `circle`, `decision`, `state`, `class`, `lifeline`, `participant`, `start`, `end`, `note` or `destroy`.
2. `line` is `horizontalline` or `verticalline`.
3. `arrow` is `->`, `-->`, `->>`, `<->`, `<<->>`, `--` or `-.-`, or the word `calls`, `replies` or `sends`.
4. `A` and `B` are names of shapes already written.
5. `Name` is one word of letters, digits or underscores, used by no other shape or arrow.
6. `side` is `left`, `right`, `top` or `bottom`. After `A`, it is the side the arrow leaves A from. After `B`, it is the side the arrow arrives at B. Without it, that end picks the best side.
7. `position` for a shape or line is `right of X`, `left of X`, `above X`, `below X`, `next to X`, `between X and Y` or `over X [and Y]`. For an arrow, it is `above` or `below`, and places the label.
8. `style` is settings in braces, such as `{ background: #fdd; border-style: dashed }`.

### Names

1. A name is one or more letters, digits or underscores, in any alphabet. Examples: `A`, `Repair`, `step_2`.
2. Names are case sensitive: `A` and `a` are different shapes.
3. Each name can be used once, by one shape or one arrow.
4. A shape must be written before anything refers to it.
5. A group cannot be named `left`, `right`, `above`, `below`, `next`, `over` or `between`.

### Labels

1. A label is text in double quotes: `"Fix it"`. The first quoted text on the line is the label.
2. A label cannot contain a double quote.
3. `\n` inside a label starts a new line of text.
4. Without a label, a shape shows its name. `start`, `end`, `horizontalline` and `verticalline` show nothing.
5. An arrow's label goes in quotes after the arrow, as a shape's goes after its name: `A -> B "login"`.
6. `above` or `below` after an arrow's label places it. Without one, the label goes above a flat arrow and right of an upright one. On an upright arrow, `above` puts it on the left and `below` on the right.
7. The older form `A -> B : login` still works, and puts the label where the default does. Using both forms on one line is an error.
8. A loop, such as `A -> A`, ignores the label position.

### Styles in braces

1. Braces at the very end of a line hold its style: `{ background: #fdd; border-color: #c00 }`. Braces inside a label do not count.
2. Settings are separated by `;`. Each is either `property: value` or the name of a style defined earlier.
3. These properties are accepted:

| Write | Becomes in SVG |
|---|---|
| `background` | `fill` |
| `border-color` | `stroke` |
| `border-width` | `stroke-width` |
| `border-style: solid`, `dashed` or `dotted` | `stroke-dasharray` |
| `color` | Text colour |
| `width`, `height` | Length of a horizontal or vertical line |
| `fill`, `stroke`, `stroke-width`, `stroke-dasharray`, `stroke-linecap`, `opacity`, `fill-opacity`, `stroke-opacity`, `rx`, `ry` | Themselves |
| `font-size`, `font-weight`, `font-style`, `font-family` | Text in the shape |

4. Any other property is an error. So are `url(...)` and backslashes in a value.

## 2. Kinds of line

Each line is read as the first of these that fits:

| # | Form | Meaning |
|---|---|---|
| 1 | `new row` | The next shape placed without a position starts a new row (section 4) |
| 2 | `numbers` | Number the arrows (section 10) |
| 3 | `title Text` | Title at the top. Surrounding quotes are dropped |
| 4 | `style Name { settings }` | Defines a named style. Must fit on one line |
| 5 | `group Name` | Opens a group (section 8) |
| 6 | `end Name` | Closes the group with that name |
| 7 | Arrow | Section 5 |
| 8 | Class relation | Section 9 |
| 9 | Shape | Section 3 |

Anything else is an error.

## 3. Shapes

```
shape Name "Label" position { style }
```

The canonical order is shape, name, label, position, style. The label may stand anywhere after the shape word.

| Shape | Name | Draws |
|---|---|---|
| `box` | Required | Rectangle |
| `circle` | Required | Circle |
| `decision` | Required | Diamond |
| `state` | Required | Rounded rectangle |
| `class` | Required | UML class (section 9) |
| `lifeline` or `participant` | Required | Box with a dashed line down (section 6) |
| `start` | None: it is called `start` | Filled dot |
| `end` | None: it is called `end` | Ringed dot |
| `note` | None. The label is required | Note (section 7) |
| `horizontalline` | Optional | Horizontal divider line (section 11) |
| `verticalline` | Optional | Vertical divider line (section 11) |
| `destroy` | None | Cross ending a lifeline (section 6) |

1. `start` and `end` can each appear once, because their names are taken after one use.
2. `line`, `horizontal` and `vertical` are not shapes. Write `horizontalline` or `verticalline`, as one word.
3. `end` followed by a name closes a group. `end` alone, or followed by a position or style, is the ringed dot.

## 4. Positions

### Forms

| Form | Target |
|---|---|
| `right of A` | One column right of A |
| `left of A` | One column left of A |
| `below A` | One row below A, same column |
| `above A` | One row above A, same column |
| `next to A` | The first free spot beside A (rule 6) |
| `between A and B` | Halfway between A and B (rule 7) |
| `over A and B` | On top of A and B, covering both (rule 7) |
| `over A` | On top of A |

1. `and` is optional: `between A B` is the same as `between A and B`.
2. `between` needs two names.

### The grid

Shapes sit on a grid of columns and rows. Columns are as wide as their widest shape, and rows as tall as their tallest one.

1. **Only `above` puts a shape higher.** No other rule places a shape in a row higher than its target.
2. **The first shape** goes in column 0, row 0.
3. **No position:** one column right of the previous shape. The height follows rule 5.
4. **After `new row`, or when there is no previous shape:** in the leftmost column in use, one row below the lowest row in use.
5. **Writing order sets the height.** With `right of`, `left of` or no position, the shape goes in its target's row or the lowest row any shape has reached so far, whichever is lower. Notes, lines and lifelines are not affected.
6. **`next to A`** tries these spots in order and takes the first free one: right, left, below, below-right, below-left, two right, two left, two below. If none is free, it goes right of A. It never goes upward.
7. **`between` and `over`** take no place in the grid. Their position is worked out after everything else is placed:
   1. `between A and B`: the centre is halfway between the centres of A and B, across and down. The shape keeps its own size. It may overlap shapes in the middle.
   2. `over A and B`: the shape is stretched to cover from the left edge of the leftmost of A and B to the right edge of the other, at their height. It keeps its own height.
   3. Both are drawn on top of everything, text included.
   4. Nothing can be placed beside them with a position. Arrows can reach them.
   5. A lifeline cannot be placed `between` or `over` shapes.
8. **An occupied spot** makes room: every shape at or beyond that spot moves one step in the direction of the position. `below` moves shapes down, `above` moves them up, `left of` moves them left, and everything else moves them right.
9. **Bare `left`, `right`, `above` or `below`**, with no name, only works for notes and `destroy`. For other shapes it is an error.

## 5. Arrows

```
A [via side] arrow B [via side] [Name] ["Label"] [position] [{ style }]
```

| Arrow | Line | Head |
|---|---|---|
| `->` | Solid | Filled, at B |
| `-->` | Dashed | Filled, at B |
| `->>` | Solid | Open, at B |
| `<->` | Solid | Filled, both ends |
| `<<->>` | Solid | Open, both ends |
| `--` | Solid | None |
| `-.-` | Dashed | None |

1. Spaces around a symbol are optional: `A->B` works.
2. `A calls B` is `->`, `A replies B` is `-->`, and `A sends B` is `->>`. Words need spaces around them.
3. `A -> A` draws a loop.
4. `via left`, `via right`, `via top` or `via bottom` after A sets the side the arrow leaves A from. After B, it sets the side it arrives at B. Without one, that end picks the best side. It only applies between shapes on the grid.
5. `+` and `-` directly after a symbol start or end activation bars (section 6). They only work between two lifelines.
6. The label follows the rules in section 1, under Labels.
7. Between two lifelines, an arrow is a message (section 6). Otherwise it is routed around shapes on the grid.
8. An arrow's name cannot be `via`, `above` or `below`. Only a note can be placed by an arrow's name (section 7). Using it in any other position is an error.

## 6. Lifelines and messages

1. All lifelines share the row of the first lifeline.
2. A lifeline with no position goes right of the rightmost lifeline. With a position, the lifelines after it shift to make room.
3. A lifeline written after the first message starts at that point in time, with its box drawn there.
4. Messages, notes beside lifelines, `destroy`, groups and timeline dividers stack downward in the order written.
5. `A ->+ B` starts a bar on B. `B -->- A` ends the latest bar on B. Bars still open at the end run to the bottom.
6. `destroy` ends a lifeline with a cross:
   1. `destroy` alone ends the receiver of the last message.
   2. `destroy below A`, or any other position naming A, ends A. Only lifelines can be destroyed.
   3. The label goes right of the cross, or left of it with `left`.

## 7. Notes

A note goes in the first case that fits:

1. **It names lifelines:** `note "text" over A and B` spans both, at the current point in time. `between A and B` centres it there without stretching. With one lifeline, as in `right of A` or `left of A`, it sits beside that lifeline at the current point.
2. **It names an arrow**, as in `note "text" right of Login`: it goes by that arrow as rule 5 describes, as if written just after it. For a message, `below` is the exception, and puts the note at the point in time where it is written.
3. **It names a grid shape:** it is placed like any other shape (section 4).
4. **After `new row`, in a diagram with lifelines:** on its own line, at the far left.
5. **Just after an arrow:** beside it. For a message, it goes right of the message, or left with `left`. With `above` it goes above the message, and with `below` underneath. For an arrow on the grid, it sits by the arrow's label.
6. **Otherwise, in a diagram with lifelines:** right of the last lifeline.
7. **Otherwise:** placed like a shape with no position.

## 8. Groups

1. `group Name` opens a frame, and `end Name` closes it. Everything written between them is inside.
2. Groups can be nested. The inner one must close first, or it is an error.
3. Closing a group that is not open is an error.
4. A frame grows to hold its shapes, arrows and messages. Outer frames get more padding than inner ones.
5. Indentation does not matter.

## 9. Classes

1. Lines right after a `class` that start with a space or tab, then `+`, `-` or `#`, are its members. An indented `#` here is a protected member, not a comment.
2. Members containing `(` are methods, drawn below the fields under a second divider.
3. Relations:

| Line | Draws |
|---|---|
| `A extends B` | Solid line, hollow triangle at B |
| `A implements B` | Dashed line, hollow triangle at B |
| `A has B` | Solid line, hollow diamond at A |
| `A uses B` | Dashed line, open head at B |

4. A relation takes a label and position like an arrow: `Dog has Tail "1..*" below`.

## 10. Title and numbers

1. `title` text is centred above the diagram.
2. With `numbers`, every arrow and message except class relations is numbered from 1, in the order written: `1. login`.

## 11. Divider lines

1. `horizontalline` spans the whole diagram, or the group it is in. `verticalline` spans the whole height.
2. `width` shortens a horizontal line and `height` shortens a vertical one.
3. `horizontalline` with no position:
   1. In a diagram with lifelines, it is drawn across at the current point in time.
   2. Otherwise, it goes below everything written so far.
4. `verticalline` with no position goes where a shape with no position would.
5. With a position, both follow section 4, including `between`.

## 12. Not supported

1. Hebrew and other right-to-left text.
2. Saving edits made on a web page.
