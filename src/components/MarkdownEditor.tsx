import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react'
import { Compartment } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { minimalSetup } from 'codemirror'
import { useTranslation } from '../i18n/context'
import { markdownCommand, type MarkdownAction } from '../tools/markdown/commands'

interface Props {
  initialText: string
  onChange: (text: string) => void
  onFormat: () => void
  busy: boolean
  ref: Ref<EditorView>
}

const groups: MarkdownAction[][] = [
  ['h1', 'h2', 'h3'],
  ['bold', 'italic', 'strike', 'link'],
  ['bullet', 'numbered', 'task', 'quote'],
  ['code', 'codeBlock', 'table'],
]
const symbols = {
  h1: 'H1', h2: 'H2', h3: 'H3',
  bold: <strong>B</strong>, italic: <i>I</i>, strike: <s>S</s>,
  bullet: '•≡', numbered: '1.', task: '☑', quote: '❞', code: '<>', codeBlock: '</>', table: '▦',
  link: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l2-2" />
  </svg>,
}
const shortcuts: Partial<Record<MarkdownAction, string>> = { bold: 'B', italic: 'I', link: 'K' }
const labels = new Compartment()
const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '13px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-content': { padding: '12px 0', caretColor: 'var(--color-accent)' },
  '.cm-line': { padding: '0 12px' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.65' },
  '.cm-gutters': { background: 'var(--color-surface)', color: 'var(--color-muted)', borderColor: 'var(--color-border)' },
  '.cm-placeholder': { color: 'var(--color-text-dim)' },
  '&.cm-focused .cm-cursor': { borderLeftColor: 'var(--color-accent)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'rgba(232,160,48,.28)' },
}, { dark: true })

const highlighting = syntaxHighlighting(HighlightStyle.define([
  { tag: tags.heading, color: 'var(--color-accent)', fontWeight: '700' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: [tags.link, tags.url], color: 'var(--color-info)' },
  { tag: tags.monospace, color: 'var(--color-success)' },
  { tag: [tags.quote, tags.processingInstruction], color: 'var(--color-text-dim)' },
]))

export function MarkdownEditor({ initialText, onChange, onFormat, busy, ref }: Props) {
  const { t, locale } = useTranslation()
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView | null>(null)
  const initial = useRef(initialText)
  const callbacks = useRef({ onChange, onFormat, busy })
  useLayoutEffect(() => { callbacks.current = { onChange, onFormat, busy } })

  function run(action: MarkdownAction) {
    const view = editor.current
    if (!view) return false
    view.dispatch(markdownCommand(view.state, action))
    view.focus()
    return true
  }

  useLayoutEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: initial.current,
      extensions: [
        theme, labels.of([]), highlighting, lineNumbers(), EditorView.lineWrapping,
        markdown({ base: markdownLanguage }),
        keymap.of([
          { key: 'Mod-b', run: () => run('bold') },
          { key: 'Mod-i', run: () => run('italic') },
          { key: 'Mod-k', run: () => run('link') },
          { key: 'Shift-Alt-f', run: () => {
            if (!callbacks.current.busy) callbacks.current.onFormat()
            return true
          } },
        ]),
        minimalSetup,
        EditorView.updateListener.of(update => {
          if (update.docChanged) callbacks.current.onChange(update.state.doc.toString())
        }),
      ],
    })
    editor.current = view
    return () => { view.destroy(); editor.current = null }
  }, [])

  useImperativeHandle(ref, () => editor.current!, [])
  useLayoutEffect(() => {
    editor.current?.dispatch({ effects: labels.reconfigure([
      EditorView.contentAttributes.of({ 'aria-label': t('md.editor'), lang: locale }),
      placeholder(t('md.placeholder')),
    ]) })
  }, [locale, t])

  return <>
    <div className="flex shrink-0 items-center border-b border-border bg-surface px-1.5 py-1 font-mono text-xs text-text-dim">
      <div className="flex min-w-0 flex-1 divide-x divide-border overflow-x-auto scrollbar-thin">
        {groups.map(group => <div key={group[0]} className="flex px-1">
          {group.map(action => {
            const label = t(`md.${action}`)
            const shortcut = shortcuts[action]
            return <button
              type="button" key={action} aria-label={label}
              title={shortcut ? `${label} (Ctrl/⌘+${shortcut})` : label}
              className="grid h-8 min-w-8 place-items-center rounded px-1 text-sm hover:bg-accent/10 hover:text-accent focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-accent"
              onMouseDown={event => event.preventDefault()} onClick={() => run(action)}
            >{symbols[action]}</button>
          })}
        </div>)}
      </div>
      <button type="button" title={`${t('md.format')} (Shift+Alt+F)`} disabled={busy}
        className="ml-1 rounded px-2 py-1.5 text-accent hover:bg-accent/10 disabled:opacity-40"
        onClick={onFormat}>{t('md.format')}</button>
    </div>
    <div ref={host} className="min-h-0 flex-1 overflow-hidden" />
  </>
}
