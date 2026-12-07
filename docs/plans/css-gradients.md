# Plan: CSS gradients instead of canvas

Status: on hold. The current version draws the gradients on a canvas and puts
all text in real HTML on top of it. This plan describes how the canvas could be
replaced by CSS gradients, and when that would be worth it.

## Background

Three versions were compared in a performance test: the spike page
`src/pages/spike/gradients.astro`. It was removed later; get it back with
`git show 80f913d:src/pages/spike/gradients.astro`.

- **canvas**: rows drawn on a canvas (the current approach for the gradients)
- **dom**: one element per row, its gradients set as a CSS `background`
  (`linear-gradient` layers) from JavaScript in every frame
- **dom-lite**: like dom, with rounded numbers (shorter strings) and no update
  for rows that did not change

Main-thread time per frame in milliseconds, 82 rows, production build, M1 Pro.
The 4× and 6× rows use Chrome's CPU throttling to stand in for slower devices:

| CPU            | canvas | dom  | dom-lite |
| -------------- | ------ | ---- | -------- |
| full speed     | ~2.5   | ~2.5 | ~2.5     |
| 4× slower      | 3.8    | 8.5  | 8.7      |
| 6× slower      | 5.7    | 14.5 | 11.2     |

At 60 fps there are about 16 ms per frame. The CSS versions cost two to three
times as much on slow devices. The gradients change in every frame, so the
browser has to recalculate styles and repaint every row each time. That is why
the canvas stayed.

## When to revisit

- The gradients move less often: only on scroll or pointer movement, or at a
  lower frame rate, so that most frames need no update.
- Browsers make frequent background changes cheaper, or the animation can move
  to the compositor (for example by moving pre-rendered gradient layers with
  `transform` instead of rewriting `background`).
- The canvas causes a concrete problem that CSS would solve.

## What would change

1. **Rows as elements.** One element per gradient row, positioned with the same
   row geometry as the text today (`rowTop` / `rowBottom` in `layout.ts`).
   Text rows and the white sections become plain elements with a background
   color.
2. **Gradients as CSS.** `drawRow` in `render.ts` builds a `background` value
   (one `linear-gradient` per visible band) instead of drawing. Only rows that
   changed get a new value (as in dom-lite).
3. **Inversion.** The click inversion and the hovered row would switch colors
   via a class or a CSS variable instead of being drawn.
4. **Line bar.** Fixed elements or one repeating gradient.
5. **Participant photo.** The duotone and the stretch under the pointer still
   need pixel work. Options: keep a small canvas only for the image area, or
   render the duotone once (canvas or CSS `filter` / `mix-blend-mode`) and drop
   or simplify the stretch effect.
6. **Remove** the stage canvas and the drawing code that is no longer needed.

## Gains

- No canvas resizing or device pixel ratio handling.
- The whole page is HTML and CSS, which makes it easier to inspect and style.
- Forced-colors mode could keep the design and just let the system colors win,
  instead of falling back to the plain page.

## Risks and open questions

- Performance on slow phones (see the numbers above). Measure again on a real
  mid-range Android phone before deciding.
- Visual differences: CSS gradient banding and subpixel row edges may look
  slightly different from the canvas.
- What happens to the photo stretch effect (step 5).
