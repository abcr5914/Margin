# Margin

Margin is a quiet place to read Markdown. It stays out of the way until you select something, and then it lets you leave a note on that passage. When you are ready, one command packages the document and your notes so you can hand them to an AI model.

## Reading

Open a file with <kbd>Ctrl+O</kbd>, a folder with <kbd>Ctrl+Shift+O</kbd>, or drop either onto the window. Press <kbd>Ctrl+K</kbd> to jump to any file in the folder by typing a few letters of its name. The outline sits on the left edge as a column of small ticks; move the pointer over it to see the headings.

Text is set for long reading: a comfortable line length, generous leading, and a serif face for the body. The Aa menu changes the theme, size, width and typeface. Nothing else on screen competes with the page.

> [!TIP]
> Press <kbd>Ctrl+.</kbd> to hide everything except the text. Press <kbd>Esc</kbd> to bring the controls back.

## Leaving notes

Select any passage. A small toolbar appears next to it with three actions.

- **Comment** opens a short note. You can mark it as a change request, an explanation request or a question, or leave it unmarked.
- **Highlight** marks the passage without a note.
- **Copy quote** puts the passage on the clipboard as a Markdown quote with its line numbers.

On a wide window, notes appear in the margin beside the text they belong to. On a narrow one they move into a panel that opens from the top bar. Notes are saved next to the file in a small JSON file, so they travel with the document and never touch the Markdown itself.

> [!NOTE]
> Notes are anchored to the words you selected, not to a position in the file. If you edit the document, or an editor rewrites it on disk, the notes find their passages again. A note whose passage has been deleted is flagged instead of silently pointing at the wrong place.

## Copy for AI

The Copy for AI button builds one block of text from the document and your open notes: an instruction at the top, the source with line numbers, and each note with the passage it refers to. You can send the whole file or only the paragraphs around your notes, which keeps long documents cheap to send. A token estimate shows what you are about to paste.

Read the [retrieval service notes](notes/retrieval-service.md) for a document that already carries a few comments, or [On margins](reading/on-margins.md) to see the typography with nothing but prose.

## What it renders

Everything GitHub renders, and a little more.

| Feature | Supported | Notes |
| --- | --- | --- |
| Tables, task lists, footnotes | Yes | GitHub-flavoured |
| Syntax highlighting | Yes | About twenty languages |
| Math | Yes | Inline and display, through KaTeX |
| Diagrams | Yes | Mermaid, drawn in the current theme |
| Callouts | Yes | Note, tip, important, warning, caution |
| Front matter | Yes | Shown as a quiet header |

A task list, to show the checkboxes:

- [x] Open a document
- [x] Select a sentence and comment on it
- [ ] Copy the result for your assistant

Code keeps its own block, with a copy button that appears on hover:

```python
def reading_time(words: int, wpm: int = 230) -> int:
    """Minutes to read, rounded up."""
    return -(-words // wpm)
```

Math sits in the text, as in $e^{i\pi} + 1 = 0$, or on its own line:

$$
\hat{x} = \frac{1}{n}\sum_{i=1}^{n} x_i
$$

And a diagram:

```mermaid
flowchart LR
  A[Select a passage] --> B[Write a note]
  B --> C[Copy for AI]
  C --> D[Paste into your assistant]
```

> [!WARNING]
> Margin is a reader first. The editor is there for quick fixes: press <kbd>Ctrl+E</kbd> to switch to the source, and <kbd>Ctrl+S</kbd> to save.

Footnotes work too.[^1]

[^1]: They collect at the bottom of the page and link back to the sentence.
