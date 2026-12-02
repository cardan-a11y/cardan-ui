---
name: workaround
description: The rules for a workaround on a third-party dependency in a Cardan repository. Load it before code reads a dependency's private field or internal key, relies on behaviour it does not document, or adds an entry to a tripwire test.
---

# Workarounds on a third-party dependency

A workaround is one of the three kinds of comment the Cardan guidelines keep:

**A workaround** says what is wrong or missing (the library and its version, the browser, the API) and when it can go. It uses a third-party dependency's public API: its documented options, events, hooks and types, or a check of our own before a call. A private field (`_name`, an internal key or plugin name) or behaviour such a dependency does not document is a last resort, for when no public way exists; its comment names the public ways that were tried, and it gets an entry in the repository's tripwire test, `tripwires.test.ts` in its test folder (on Cardan UI's runner, `test/tripwires.ts`), which fails once that dependency moves to another minor version, unless a test that runs on the real dependency fails once it breaks: the comment then names that test. Nothing else gets an entry: not a workaround on public APIs, which the tests cover, and not a wait for a Cardan UI release, whose comment names that release or the Notion issue that plans it. A project's stopgap for Cardan UI follows the guidelines' "A project never works around Cardan UI", also when it uses the layer's internals, and gets no entry.
