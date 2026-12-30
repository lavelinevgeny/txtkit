import { EditorState } from '@codemirror/state'
import { markdownCommand, type MarkdownAction } from '../src/tools/markdown/commands'

function apply(action: MarkdownAction, text: string, anchor = 0, head = text.length) {
  const state = EditorState.create({ doc: text, selection: { anchor, head } })
  return state.update(markdownCommand(state, action)).state
}

describe('Markdown editor commands', () => {
  it('keeps the selection inside the delimiters so a second click removes them', () => {
    const bold = apply('bold', 'Я пишу', 2)
    expect(bold.doc.toString()).toBe('Я **пишу**')
    expect(bold.update(markdownCommand(bold, 'bold')).state.doc.toString()).toBe('Я пишу')
  })

  it('can add italic to a bold selection', () => {
    expect(apply('italic', '**текст**', 2, 7).doc.toString()).toBe('***текст***')
  })

  it('places the caret inside paired markers when the selection is empty', () => {
    expect(apply('italic', '').selection.main.head).toBe(1)
    expect(apply('codeBlock', '').selection.main.head).toBe(4)
  })

  it('changes the current heading level and retains the cursor position in the text', () => {
    const result = apply('h1', '### Текст', 5, 5)
    expect(result.doc.toString()).toBe('# Текст')
    expect(result.selection.main.head).toBe(3)
  })

  it('numbers only selected lines even when the selection includes a trailing newline', () => {
    expect(apply('numbered', 'A\nB\nC', 0, 4).doc.toString()).toBe('1. A\n2. B\nC')
  })

  it('switches list types without stacking markers', () => {
    expect(apply('numbered', '- текст').doc.toString()).toBe('1. текст')
    expect(apply('task', '- текст').doc.toString()).toBe('- [ ] текст')
    expect(apply('bullet', '- [ ] текст').doc.toString()).toBe('- текст')
    expect(apply('numbered', '- [x] A\n* B').doc.toString()).toBe('1. A\n2. B')
  })

  it('retains existing checks and indentation when converting mixed lists to tasks', () => {
    expect(apply('task', '- [x] A\n  2) B').doc.toString()).toBe('- [x] A\n  - [ ] B')
  })

  it('toggles a list type off even with custom numbering or completed tasks', () => {
    expect(apply('numbered', '5. A\n6. B').doc.toString()).toBe('A\nB')
    expect(apply('task', '- [x] A\n- [ ] B').doc.toString()).toBe('A\nB')
  })

  it('selects the link destination after wrapping an existing label', () => {
    const state = apply('link', 'пример')
    const { from, to } = state.selection.main
    expect(state.doc.toString()).toBe('[пример](https://)')
    expect(state.sliceDoc(from, to)).toBe('https://')
  })

  it('escapes pipes in table headers', () => {
    expect(apply('table', 'A|B').doc.toString()).toContain('| A\\|B |')
  })
})
