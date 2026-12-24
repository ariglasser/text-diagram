# Text to diagram: syntax, draft 0.13

Items marked **(proposed)** have not been agreed yet.

## 1. Basics

1. One statement per line.
2. Names are single words, such as `A` or `Repair`. Names are case sensitive.
3. Text shown in a shape goes in quotes. Without quotes, the name is shown.
4. `#` at the start of a line is a comment.
5. In Markdown, the text goes in a fenced block labelled `diagram`. See section 15.
6. There is no diagram type to declare. The shapes tell the renderer what to draw, and they can be mixed in one diagram.

## 2. Shapes

General form:

```
shape Name ["Label"] [position] [{ style }]
```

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
| `horizontalline` | Horizontal divider line, see section 13 |
| `verticalline` | Vertical divider line, see section 13 |
| `destroy` | Cross that ends a lifeline, see section 9 |

`start` and `end` need no name. Their names are `start` and `end`.

## 3. Positions

| Position | Places the shape |
|---|---|
| `right of A` | To the right of A |
| `left of A` | To the left of A |
| `above A` | Above A |
| `below A` | Below A |
| `next to A` | In the nearest free spot beside A |
| `between A and B` | Halfway between A and B, at their level. It may overlap shapes in the middle |
| `over A and B` | On top of A and B, at their level, stretched to cover both. `over A` covers A alone |

1. Refer only to shapes already written. `and` between the two names may be left out.
2. `over` and `between` take no place in the grid, so nothing can be placed beside such a shape. Arrows can still reach it. They are drawn on top of everything else. To put something in the row above, write `above`.
3. A shape with no position goes to the right of the previous one.
4. `new row` on its own line starts the next shapes underneath.
5. Writing order sets the height. `right of`, `left of` and the default pick the column; the shape never sits higher than the lowest shape already written. To put it level with a shape, write it before going further down. Notes, lines and lifelines are not affected.
6. A new shape placed in an occupied spot pushes the others aside to make room. This applies to all shapes, including lifelines.

## 4. Arrows and lines

```
A -> B
A -> B "label"
A -> B "label" below
A via bottom -> B via top "label"
A -> B Login "login"
A -> B "label" { border-color: #c00 }
A -> B : label
```

| Type | Draws |
|---|---|
| `->` | Solid, filled head (call) |
| `-->` | Dashed, filled head (reply) |
| `->>` | Solid, open head (async) |
| `--` | Solid line |
| `-.-` | Dashed line |
| `<->` | Filled head at both ends (sync) |
| `<<->>` | Open head at both ends (async) |

The double-headed arrows have no word form. Three arrows can also be written as words. Each pair draws exactly the same.

| Arrow | Word | Meaning |
|---|---|---|
| `A -> B` | `A calls B` | Waits for a response |
| `B --> A` | `B replies A` | The response |
| `A ->> B` | `A sends B` | Does not wait |

```
Alice calls Bob : login
Bob replies Alice : token
Alice sends Bob : log it
```

An arrow may have a name before its label, so a note can refer to it: `note "checks" right of Login`. The label goes in quotes, then `above` or `below`. `: label` is the older form and still works.

Arrows route around shapes. `via left`, `via right`, `via top` or `via bottom` after either name chooses the side the arrow leaves or arrives at.

## 5. Styles

Looks always go inside braces. Define a style once with a name, then put the name in any shape's braces. Extra CSS can sit beside it.

```
style urgent { background: #fdd; border-color: #c00 }

box A "Start" { urgent }
box B "Cache" right of A { urgent; border-style: dashed }
circle C "Done" below A { background: #dfd }
```

The braces take familiar CSS names, and the library turns them into SVG.

| You write | SVG setting |
|---|---|
| `background` | `fill` |
| `border-color` | `stroke` |
| `border-style: dashed` or `dotted` | `stroke-dasharray` |

Real SVG names also work, for anything not listed. **(proposed)**

## 6. Flow example

```
start
box Repair "Repair" below start
decision Parts "Parts?" below Repair
box Order "Order" right of Parts
box Fix "Fix it" below Parts
end below Fix

start -> Repair
Repair -> Parts
Parts -> Fix : yes
Parts -> Order : no
Order -> Repair : arrived
Fix -> end
```

A decision can have any number of exits. **(proposed)**

## 7. State example

```
start
state Open below start
state Cancelled right of Open
state Closed below Open
end below Closed

start -> Open
Open -> Closed : done
Open -> Cancelled : cancel
Closed -> end
```

## 8. Class diagrams

Members are indented under the class.

```
class Animal
  +name: String
  +eat()

class Dog below Animal
  +bark()

Dog extends Animal
```

| Member mark | Meaning |
|---|---|
| `+` | Public |
| `-` | Private |
| `#` | Protected |

An indented `#` is a protected member, not a comment.

Relations are written as words. Anything else is an ordinary arrow.

| Relation | UML meaning |
|---|---|
| `Dog extends Animal` | Inheritance |
| `Dog implements Pet` | Realization |
| `Car has Wheel` | Composition or aggregation |
| `Driver uses Car` | Dependency |

## 9. Lifelines and notes

`participant` is another word for `lifeline`; either one can be typed.

Lifelines run left to right in the order written. Messages between them stack downward.

```
lifeline Alice
lifeline Bob

Alice -> Bob : login
note "checks password"
Bob --> Alice : token
note "expires soon" below
```

### Notes

A note follows the same pattern as other shapes. Arrows do not need names.

1. A note with no position sits beside the arrow just before it.
2. `left`, `below` or `above` with no target refers to that same arrow.
3. `new row` before a note puts it on its own row, starting at the far left.
4. A note can also go `above`, `below`, `left of` or `right of` any shape or lifeline.
5. `note "text" over Alice and Bob` spans both lifelines, at the current point in the timeline. `between Alice and Bob` centres it between them without stretching.

### Lifelines added midway

A lifeline starts at the height where it is written. To place it between others, give a position, and the lifelines after it shift right.

```
lifeline Six
lifeline Seven
Six -> Seven : check
lifeline Extra right of Six
Six -> Extra : ask
```

### Ending a lifeline

`destroy` draws a cross and ends the lifeline there. It takes the usual label, position and braces.

```
destroy "gone" below B { color: blue }
destroy
```

1. With no position, it ends the lifeline of the last arrow's receiver.
2. A label shows next to the cross, on its right by default.

### Activation bars

A bar on a lifeline shows that it is busy. This works as in Web Sequence Diagrams.

```
Alice ->+ Bob : login
Bob -->- Alice : token
```

1. `+` after the arrow starts a bar on the receiver.
2. `-` after the arrow ends the bar on the sender.
3. `+` and `-` go on arrows only, not on the word forms. **(proposed)**

## 10. Groups

`group Name` opens a box, and `end Name` closes it. Everything between them is inside the box. One word covers alternatives, options, loops and parallel steps.

```
lifeline Alice
lifeline Bob

group Retry
  Alice -> Bob : login
  group Check
    Bob -> Bob : verify
  end Check
end Retry
```

1. Groups can be nested. The inner group closes first.
2. Indentation is only for readability.
3. `end` followed by a group name closes that group. `end` alone, or followed by a position or style, is the ringed dot.
4. A group cannot be named `left`, `right`, `above`, `below` or `next`.

## 11. Errors

The diagram is drawn from the top down. It stops at the first bad line, and that line is marked in the text. Closing an outer group before its inner group is an error.

## 12. Language

Hebrew and right-to-left text are not supported.

## 13. Divider lines

```
horizontalline [Name] [position] [{ style }]
verticalline [Name] [position] [{ style }]
```

```
box A "Start"
horizontalline Split below A
box B "Next" below Split
verticalline right of B { height: 80px; border-style: dashed }
```

1. The name is optional. It cannot be a position word.
2. There is no `line`, `horizontal` or `vertical` shape: write `horizontalline` or `verticalline`, as one word.
3. A line stretches across the whole diagram, or across the group it is in. Set `width` (horizontal) or `height` (vertical) to shorten it.
4. A horizontal line with no position goes below everything written before it.

## 14. Title and numbering

```
title Login flow
numbers
```

1. `title` shows its text at the top of the diagram.
2. `numbers`, written at the top, numbers each message: "1. login", "2. token". Leave it out to have no numbers.

## 15. In Markdown

The component is called `text-diagram`. In a Markdown file, the diagram text goes in a fence labelled `diagram`, with a comment at the top that says how to see it.

````
```diagram
# To see this as a picture, get text-diagram: https://github.com/ariglasser/text-diagram
lifeline Alice
lifeline Bob
Alice calls Bob : login
```
````

1. A viewer that knows `diagram` draws the picture. The comment does not appear in it.
2. Any other Markdown viewer shows the block as plain text, including the instructions.
