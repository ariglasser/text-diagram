# text-diagram: exact rules (draft 2)

This file defines the text-diagram language. Part 1 gives the grammar in EBNF, which fixes what each line may look like. Part 2 gives the rules a grammar cannot express. Part 3 lists what is still open.

## Part 1. Grammar

### 1. Notation

The grammar uses ISO/IEC 14977 EBNF:

| Symbol | Meaning |
|---|---|
| `a = b ;` | `a` is defined as `b` |
| `"word"` | Typed exactly as shown |
| `a , b` | `a` followed by `b` |
| `a \| b` | `a` or `b` |
| `[ a ]` | `a` is optional |
| `{ a }` | `a` repeated zero or more times |
| `( a )` | Grouping |
| `a - b` | `a`, but not `b` |
| `(* ... *)` | Comment |

Words are separated by spaces or tabs. Spaces around an arrow symbol and around `:` are optional.

### 2. Grammar

```ebnf
(* ================= Lines ================= *)

(* The whole text: any number of lines, each ending in a line break.
   The last line may have no line break after it. *)
diagram        = { line, newline }, [ line ] ;

(* One line: a statement, a comment, or nothing (a blank line). *)
line           = [ statement | comment ] ;

(* A comment: # and any text. It is not drawn. *)
comment        = "#", text ;

(* Everything a line can do. *)
statement      = shape line | connection | group | "endgroup"
               | divider | "numbers" ;


(* ================= Shapes ================= *)

(* The common form: what it is, then optional name, label,
   position and style. *)
shape line     = shape, [ name ], [ label ], [ position ], [ style ] ;

(* The shapes. *)
shape          = "box" | "circle" | "decision" | "state" | "lifeline"
               | "note" | "start" | "end" | "title" ;


(* ================= Connections ================= *)

(* A connection: start, optional side, arrow, end, optional side,
   then an optional name after a colon, label, label position and style. *)
connection     = name, [ at ], arrow, name, [ at ],
                 [ ":", name ], [ label, [ label position ] ], [ style ] ;

(* Picks the side of a shape the connection attaches to. *)
at             = "at", side ;

(* The four sides, in full or as one letter. *)
side           = "left" | "L" | "right" | "R" | "top" | "T" | "bottom" | "B" ;

(* An arrow: a symbol or a word, with optional bar marks. *)
arrow          = ( "->" | "-->" | "->>" | "<->" | "<<->>" | "--" | "-.-"
                 | "calls" | "replies" | "sends"
                 | "extends" | "implements" | "has" | "uses" ), [ bar ] ;

(* Marks right after an arrow, for lifelines:
   + starts a bar, - ends one, x ends the lifeline it reaches. *)
bar            = "+" | "-" | "x" ;

(* Where a connection's label goes, relative to the line. *)
label position = "above" | "below" ;


(* ================= Positions ================= *)

(* Where a shape goes, relative to a shape already written. *)
position       = ( "right of" | "left of" | "above" | "below"
                 | "over" | "between" ), anchor ;

(* One shape, or two joined by and. between needs two. *)
anchor         = name, [ "and", name ] ;


(* ================= Groups ================= *)

(* A group opens with group and its type, then the common form.
   The lines after it belong to it until endgroup. *)
group          = "group", group type, [ name ], [ label ], [ position ], [ style ] ;

(* The kinds of group. *)
group type     = "frame" | "class" | "multiline" | "transparent" | "styledef" ;

(* A member line inside a class group: + public, - private,
   # protected, then its text. *)
member         = ( "+" | "-" | "#" ), text ;


(* ================= Dividers ================= *)

(* horizontal starts a new row, and vertical a new column.
   Adding line also draws the divider. *)
divider        = ( "horizontal" | "vertical" ), [ "line" ], [ style ] ;


(* ================= Labels and styles ================= *)

(* A label: text in double quotes, on one line. at anchors it to a side. *)
label          = '"', { character - ( '"' | newline ) }, '"', [ at ] ;

(* A style: settings in braces, separated by ;
   or the name of a style defined in a styledef group. *)
style          = "{", setting, { ";", setting }, [ ";" ], "}" | name ;

(* One setting: a property and its value. *)
setting        = property, ":", value ;

(* The properties a style may set. *)
property       = "background" | "border-color" | "border-width"
               | "border-style" | "color" | "width" | "height"
               | "fill" | "stroke" | "stroke-width" | "stroke-dasharray"
               | "stroke-linecap" | "opacity" | "fill-opacity"
               | "stroke-opacity" | "rx" | "ry"
               | "font-size" | "font-weight" | "font-style" | "font-family" ;

(* A value: text up to the next ; or closing brace. *)
value          = { character - ( ";" | "}" | newline ) } ;


(* ================= Names and characters ================= *)

(* A name: English letters, digits and underscores, no spaces. *)
name           = name character, { name character } ;
name character = letter | digit | "_" ;
letter         = "A" | ... | "Z" | "a" | ... | "z" ;
digit          = "0" | ... | "9" ;

(* Any text to the end of the line. *)
text           = { character - newline } ;
newline        = ? a line break ? ;
character      = ? any character ? ;
```

## Part 2. Rules beyond the grammar

### 3. Reading

1. The text is read one line at a time, from the top.
2. Drawing stops at the first line that does not match. Everything above it is drawn, and the error gives that line's number.
3. Indentation does not matter.

### 4. Names

1. Names are case sensitive.
2. Each name is used once, by one shape, connection or group.
3. A name must be defined before anything refers to it.

### 5. Labels

1. Without a label, a shape shows its name. `start`, `end` and dividers show nothing.
2. A connection's label goes above a flat line and right of an upright one. `above` and `below` change this. On an upright line, `above` means left and `below` means right.
3. A loop, such as `A -> A`, ignores the label position.

### 6. Styles

1. `background` becomes `fill`, `border-color` becomes `stroke`, and `border-width` becomes `stroke-width`.
2. `border-style` is `solid`, `dashed` or `dotted`.
3. `color` and the `font-` properties apply to text.
4. `width` and `height` apply only to dividers.
5. A style given as a name uses the style defined in a `styledef` group of that name.
6. `url(...)` and backslashes in a value are errors.

### 7. Connections

| Arrow | Line | Head |
|---|---|---|
| `->`, `calls` | Solid | Filled, at the end |
| `-->`, `replies` | Dashed | Filled, at the end |
| `->>`, `sends` | Solid | Open, at the end |
| `<->` | Solid | Filled, both ends |
| `<<->>` | Solid | Open, both ends |
| `--` | Solid | None |
| `-.-` | Dashed | None |
| `extends` | Solid | Hollow triangle, at the end |
| `implements` | Dashed | Hollow triangle, at the end |
| `has` | Solid | Hollow diamond, at the start |
| `uses` | Dashed | Open, at the end |

1. The first name is the starting point and the second the end point.
2. `at` after the start sets the side the connection leaves from. After the end, it sets the side it arrives at. Without it, that end picks the best side.
3. `: name` names the connection. The name is not shown. Notes can refer to it.
4. Between two lifelines, a connection is a message (section 9). Otherwise it is routed around shapes.
5. Bar marks work only between lifelines, and are ignored elsewhere:
   1. `+` starts an activation bar on the end point.
   2. `-` ends the latest bar on the starting point.
   3. `x` ends the end point's lifeline with a cross.

### 8. Placement

Shapes sit on a grid of columns and rows.

1. The first shape goes in column 0, row 0.
2. There is a current row. It starts at row 0.
3. With no position, a shape goes one column right of the previous shape, on the current row.
4. `right of X` and `left of X` put the shape beside X, on X's row.
5. `below X` puts the shape under X, and makes that the current row.
6. `above X` puts the shape over X, and makes that the current row. **Only `above` puts a shape higher.** Later shapes carry on down from there.
7. `horizontal` makes the next row the current row, and the next shape starts in the leftmost column.
8. `vertical` starts a new column to the right.
9. If a spot is taken, the new shape is inserted there, and the shapes already there move one step along, in the direction of the position.
10. The grid is shared. Each row is as tall as its tallest shape, and each column as wide as its widest shape, so shapes on one row line up.
11. `between X and Y` centres the shape halfway between X and Y, at its own size. It may overlap shapes in the middle.
12. `over X and Y` stretches the shape across X and Y. `over X` covers X alone.
13. Shapes placed `between` or `over` take no place in the grid and are drawn on top of everything. Lifelines cannot be placed this way.

### 9. Lifelines and messages

1. All lifelines share the row of the first lifeline.
2. A lifeline with no position goes right of the rightmost lifeline.
3. A lifeline starts at the point in time where it is written, and runs to the end of the diagram, or until a message with `x` reaches it.
4. Messages, notes, groups and dividers stack downward in the order written. Each message is one step below the one before.

### 10. Notes

A note goes in the first case that fits:

1. **It names lifelines:** `over` spans them and `between` centres it, at the current point in time. One lifeline puts it beside that lifeline.
2. **It names a connection:** it goes by that connection, on the side its position gives.
3. **It names a grid shape:** it is placed as in section 8.
4. **No position, with lifelines:** right of the last lifeline, at the current point in time.
5. **No position, otherwise:** placed like a shape with no position.

### 11. Groups

1. Every line between a `group` line and its `endgroup` is inside that group.
2. Groups can be nested. The inner one must close first.
3. A `frame` grows to hold everything inside it.

### 12. Classes

1. Inside a `class` group, each line is a member (`member` in the grammar).
2. Members containing `(` are methods, drawn below the fields.
3. Inside a class, a line starting with `#` is a protected member, not a comment.

### 13. Title and numbers

1. `title` is a shape. It is centred above the diagram and takes no place in the grid.
2. `numbers` numbers every connection from 1, in the order written, so a label `login` shows as `1. login`.

### 14. Dividers

1. `horizontal line` spans the diagram, or the group it is in. `vertical line` spans the full height.
2. `width` and `height` shorten a divider.
3. With lifelines, a `horizontal` divider goes across at the current point in time.

### 15. Not supported

1. Hebrew and other right-to-left text.
2. Saving edits made on a web page.

## Part 3. Still open

1. **`multiline`:** is it a label longer than one line, where each line inside the group is one line of text and a shape uses the group's name as its label?
2. **`styledef`:** what goes inside it, for example one setting per line?
3. **`transparent`:** what it does. A group with no frame drawn?
4. **Divider names:** should a divider take an optional name, as agreed earlier for lines?
