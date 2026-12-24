---
name: accessibility
description: The accessibility rules of the Cardan Nuxt projects and Cardan UI that automated tests do not catch, such as native HTML before the APG pattern, live regions and focus, the title attribute, accessible names, page titles and headings, autocomplete and sign-in, dragging, shortcuts and time limits, language and media, and the screen reader test by a person. Load it before you build or change an interactive component, a form, a page, a status message or anything that updates in place.
---

# Accessibility in a Cardan repository

These rules add to the guidelines' "Accessibility first" section: all 55 WCAG 2.2 A and AA criteria apply, also the ones not named here. Contrast, focus outlines, motion, reflow and target size are in `cardan:css`. A clean axe run proves little: it finds only part of the problems.

## Native HTML, then APG

- In a project, use the Cardan UI component that does the job. In Cardan UI, or when there is none, use the native element (`button`, `a`, `dialog`, `details`, `input`), and only without one the matching pattern of the [ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/): its roles, states and keyboard table. Read the pattern, don't recall it.
- The component's docblock names the pattern and every deviation with its reason (SpinButton is the model), and its test follows the rows of the keyboard table.
- APG is guidance, not a norm: where it conflicts with WCAG or with what works in real screen readers, those win, and that is a deviation to document.

## Changes the user has to hear (4.1.3)

- A live region is in the page, empty, before its text changes: one that is rendered together with its text (`v-if` on the `role="status"` element itself) is often not read. Put the `v-if` on the text inside it.
- In new code, never put `aria-live` on a heading: a count in a heading gets a separate `role="status"`. PageHeader still documents `aria-live` for a title that counts results, and list pages use it: leave those as they are until Cardan UI changes that, and don't add more.
- After a change, either move focus to the result (`focusResults()` of `useResultsFocus()`) or announce it, not both: the two interrupt or repeat each other.

## Names and meaning

- Never put information only in a `title` attribute: keyboard and touch users cannot reach it (2.1.1). Show it as text, or use a Tooltip. An `iframe` does need its `title`.
- A decorative image has an empty `alt`, any other one an `alt` that says what it shows (1.1.1).
- An accessible name contains the visible label (2.5.3).
- Where an icon carries meaning, such as a direction ("Previous", "Next") or a status, that meaning is also in text, visible or `.visuallyhidden` (1.1.1, 1.3.1).
- With more than one `nav` on a page, each has its own name.

## Pages

- Every page sets its own title (2.4.2), detail pages the name of what they show, and has one `h1` that describes the same page. A page that falls back on the app's title is a defect.
- Heading levels follow the structure, not the size.

## Forms and sign-in

- Every field has a label, hidden (`hideLabel`) only where the context already shows what the field is for, and its error is tied to the field and announced (3.3.1, 3.3.2, 4.1.3).
- A field about the user has the matching `autocomplete` token (1.3.5). A field about someone or something else, such as a new colleague, does not.
- Never block pasting or a password manager (3.3.8).
- Never ask for the same information twice in one process: fill it in or let the user pick it (3.3.7). Confirming a password for security is an exception.

## Dragging, shortcuts, time and hover

- What can be dragged also works with single clicks (2.5.7) and with the keyboard (2.1.1), such as "Move up" and "Move down" in the row's menu.
- A page-wide shortcut uses a modifier key (2.1.4). A single character is fine only while the component it belongs to has focus.
- The user can turn off, adjust or extend a time limit (2.2.1).
- What appears on hover or focus can be dismissed with Escape without moving, can be hovered itself, and stays until the user leaves or dismisses it (1.4.13).

## Language and media

- Content in another language than the page has a `lang` attribute (3.1.2), also when it comes from the CMS or the API.
- Video has captions (1.2.2), and audio description where the picture carries information the sound does not (1.2.5). Missing ones are for the editors: report them to the user.

## The screen reader test

A person tests a new or changed interactive component with VoiceOver in Safari and NVDA in Firefox before the release. Claude cannot do this test: never report it as done, and don't take the accessibility tree or axe for it. Instead, give the user a short list with the page, the steps and what should be heard, and while the test is open, say so under Verification in the pull request.
