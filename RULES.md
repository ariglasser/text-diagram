# text-diagram: exact rules

This file defines the text-diagram language. Part 1 gives the grammar in EBNF, which fixes what each statement may look like. Part 2 gives the rules a grammar cannot express. [docs/syntax.md](docs/syntax.md) shows the same language by example. If the two disagree, this file is right.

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
(* ================= Statements ================= *)

(* The whole text: statements, comments and blank lines.
   A statement is one line, plus any blocks in braces, which may
   run over several lines. *)
diagram        = { line, newline }, [ line ] ;

(* One line: a statement, a comment, or nothing (a blank line). *)
line           = [ statement | comment ] ;

(* A comment: # and any text. It is not drawn. *)
comment        = "#", text ;

(* Everything a statement can do. *)
statement      = shape line | connection | styledef | divider | "numbers" ;


(* ================= Shapes ================= *)

(* The common form: what it is, then optional name, label,
   position and style, then any blocks. *)
shape line     = shape, [ name ], [ label ], [ position ], [ name ], { block } ;

(* The shapes. A group is a shape that holds other statements. *)
shape          = "box" | "circle" | "decision" | "state" | "lifeline"
               | "note" | "start" | "end" | "title" | "class" | "group" ;


(* ================= Connections ================= *)

(* A connection: start, optional side, arrow, end, optional side,
   then an optional name after a colon, label, label position and style. *)
connection     = name, [ at ], arrow, name, [ at ],
                 [ ":", name ], [ label, [ label position ] ], [ name ], { block } ;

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
bar            = [ "+" | "-" | "+-" | "-+" ], [ "x" ] ;

(* Where a connection's label goes, relative to the line. *)
label position = "above" | "below" ;


(* ================= Positions ================= *)

(* Where a shape goes, relative to a shape already written. *)
position       = ( "right of" | "left of" | "above" | "below" ), name
               | "over", name, [ "and", name ]
               | "between", name, "and", name ;


(* ================= Other statements ================= *)

(* A style defined once, to use by name. *)
styledef       = "styledef", name, block ;

(* horizontal and vertical split the diagram into sections.
   Adding line also draws the divider, which may have a name. *)
divider        = ( "horizontal" | "vertical" ), [ "line", [ name ] ], [ block ] ;


(* ================= Labels and blocks ================= *)

(* A label: text in double quotes, on one line.
   at puts it outside the shape, on that side. *)
label          = '"', { character - ( '"' | newline ) }, '"', [ at ] ;

(* A block: braces around content, which may run over several lines.
   An optional type word says what it is. Without one, the content
   decides (section 6). *)
block          = "{", [ block type, ":" ], { character }, "}" ;
block type     = "style" | "class" | "text" ;

(* In a style block: settings, separated by ; or a line break.
   A new setting may also start after a space. *)
setting        = property, ":", value | name ;

(* The properties a style may set. *)
property       = "background" | "border-color" | "border-width"
               | "border-style" | "color" | "width" | "height"
               | "fill" | "stroke" | "stroke-width" | "stroke-dasharray"
               | "stroke-linecap" | "opacity" | "fill-opacity"
               | "stroke-opacity" | "rx" | "ry"
               | "font-size" | "font-weight" | "font-style" | "font-family"
               | "shape" ;

(* In a class block: members, separated by ; or a line break.
   + public, - private, # protected. *)
member         = ( "+" | "-" | "#" ), text ;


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

1. The text is read one statement at a time, from the top.
2. Drawing stops at the first statement that cannot be read. Everything above it is drawn, and the error gives the line number.
3. Indentation does not matter.
4. A line that starts with `{` continues the statement above it.

### 4. Names

1. Names are case sensitive.
2. Each name is used once, by one shape, connection, divider or group.
3. A name must be defined before anything refers to it.
4. `right`, `left`, `above`, `below`, `over`, `between`, `and`, `at` and `of` cannot be names.
5. A `start` or `end` with no name is called `start` or `end`, if that name is free.

### 5. Labels

1. Without a label, a shape shows its name. `start`, `end` and dividers show nothing.
2. A label in quotes is one line. For more lines, put the text in a block.
3. A shape has one label: in quotes or in a text block.
4. `at side` after a label puts it outside the shape, on that side.
5. A connection's label goes above a flat line and right of an upright one. `above` and `below` change this. On an upright line, `above` means left and `below` means right.

### 6. Blocks

1. A block starting with `style:`, `class:` or `text:` is that kind.
2. Otherwise its content decides, tested in this order:
   1. **Style:** every entry is a word followed by `:`, or the name of a styledef.
   2. **Class members:** every entry starts with `+`, `-` or `#`.
   3. **Text:** anything else.
3. In a group, a block that is not a style holds the group's statements.
4. Members are allowed only on a `class`. A connection's block is a style or text.
5. To show text that looks like a style, such as `color: red`, write `{ text: color: red }`.

### 7. Styles

1. `background` becomes `fill`, `border-color` becomes `stroke`, and `border-width` becomes `stroke-width`.
2. `border-style` is `solid`, `dashed`, `dotted` or `none`.
3. `color` and the `font-` properties apply to text.
4. `width` and `height` apply only to dividers.
5. `shape` applies only to groups. It is `square` (the default), `round`, `circle` or `diamond`.
6. A style name, written alone or as a setting, uses the styledef of that name.
7. `url(...)` and backslashes in a value are errors.

### 8. Connections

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
4. Between two lifelines, a connection is a message (section 10). Otherwise it is routed around shapes.
5. Bar marks work only on messages, and are ignored elsewhere:
   1. `+` starts an activation bar on the end point.
   2. `-` ends the latest bar on the starting point.
   3. `x` ends the end point's lifeline with a cross. It must be followed by a space.
6. `numbers` numbers every connection except UML relations, from 1, in the order written.

### 9. Placement

Shapes sit on a grid of columns and rows. Dividers split the grid into sections.

1. The first shape goes in column 0, row 0.
2. The current row is the row of the shape written last.
3. With no position, a shape goes one column right of the shape written last, on the current row.
4. `right of X` puts the shape beside X, on X's row. `left of X` does the same on the left.
5. `below X` puts the shape under X. `above X` puts it over X. **Only `above` puts a shape higher.** Later shapes carry on from the new shape's row.
6. **Inserting:** if the spot is taken, the new shape goes there and only the shapes in the way move one step along:
   1. With no position, `right of` or `left of`: the shapes on that row, from the spot on, move one column right.
   2. With `below` or `above`: the shapes in that column, from the spot on, move one row down.
   3. `left of X` and `above X` never move anything left or up. If the spot is taken, or is outside the section, the new shape takes X's place and X moves along.
7. The grid is shared. Each row is as tall as its tallest shape, and each column as wide as its widest shape, so shapes on one row line up.
8. `between X and Y` centres the shape halfway between X and Y, at its own size. It may overlap shapes in the middle.
9. `over X and Y` stretches the shape across X and Y. `over X` covers X alone.
10. Shapes placed `between` or `over` take no place in the grid and are drawn on top of everything. Nothing can be placed beside them. Lifelines cannot be placed this way.
11. A group's position applies to the first shape inside it.

#### Sections

1. `horizontal` adds a row across the whole diagram, below everything. The next shape goes in the row after it, in the leftmost column.
2. `vertical` adds a column after every shape in the current band (the rows since the last `horizontal`). The next shape goes right of it, on the current row. The row does not go back to the top.
3. A section is the area after the last `horizontal`, and after the last `vertical` written since then. Every shape stays in the section it is written in.
4. A position that would put a shape outside its section is an error. So after a divider, `right of`, `left of` and `above` cannot name a shape written before it.
5. `below X`, where X is above the last `horizontal`, puts the shape in the first row after the line, in X's column.
6. Without `line`, a divider is a gap that is not drawn.

### 10. Lifelines and messages

1. All lifelines share the row of the first lifeline.
2. A lifeline with no position goes right of the rightmost lifeline.
3. A lifeline starts at the point in time where it is written, and runs to the end of the diagram, or until a message with `x` reaches it.
4. Messages, notes, groups and dividers stack downward in the order written.

### 11. Notes

A note needs a label. It goes in the first case that fits:

1. **It names lifelines:** `over` spans them and `between` centres it, at the current point in time. `right of` or `left of` one lifeline puts it beside that lifeline.
2. **It names a connection:** it goes by that connection, on the side its position gives.
3. **It names a grid shape:** it is placed as in section 9, and stays in its section.
4. **No position, with lifelines:** right of the last lifeline, at the current point in time.
5. **No position, otherwise:** placed like a shape with no position.

### 12. Groups

1. A group's statements go in a block after it. The frame grows to hold everything inside.
2. Groups can be nested.
3. The frame shows the label, or the name if there is no label.
4. Nothing can be placed relative to a group, and connections cannot reach it. Name a shape inside it instead.

### 13. Classes

1. A class shows its name at the top, then its members.
2. Members containing `(` are methods, drawn below the fields.

### 14. Title and dividers

1. `title` shows its label centred above the diagram, and takes no place in the grid.
2. `horizontal line` spans the diagram, or the group it is in. `vertical line` runs from the `horizontal` above it to the one below it. `width` and `height` shorten them.
3. With lifelines, `horizontal line` goes across at the current point in time.

### 15. Not supported

1. Hebrew and other right-to-left text.
2. Saving edits made on a web page.
