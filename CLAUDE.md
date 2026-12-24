# Handoff

## Goal
A web component, `<text-diagram>`, that turns text into sequence, flow, state and simple class diagrams. It is wanted because the author controls placement, which Mermaid does not give.

## Read first
`RULES.md` for the exact rules, and `docs/syntax.md` for examples. Every shape follows one pattern: shape, name, label, position, style. Blocks in braces hold a style, class members, text or a group's statements; their content decides which. Web Sequence Diagrams is inspiration for features, not for syntax.

## Agreed
1. SVG output, drawn in the browser. No server.
2. One script file. The same drawing library also serves other viewers.
3. The reader can toggle between the text and the drawing, and edit the text.
4. In HTML the text sits in a `<pre>` inside the component, so it still reads if the script fails.
5. In Markdown it is a fence labelled `diagram`, with a comment saying how to see it.
6. Hosting: a GitHub repository named `text-diagram` under `ariglasser`, served by GitHub Pages.
7. No Hebrew. Drawing stops at the first bad line.

## Targets
1. HTML pages.
2. Claude artifacts. Put the component inline if outside scripts are blocked.
3. Markdown viewer in iTerm2, drawing inline images. The user wanted this simple case first for Markdown.
4. Confluence HTML macro. Not yet tested whether it runs scripts.

## Still open
1. Whether `A to B` is accepted as a word form in flow diagrams.
2. How edits are saved from an HTML page.
3. Whether `bgcolor` should be another name for `background`.

## State (2026-12-24)
`text-diagram.js` implements RULES.md (the block-based syntax agreed on 2026-12-24). `bin/tdview.js` is the iTerm2 viewer. Run `npm test`. Confluence and tdview in a real iTerm2 are untested.
