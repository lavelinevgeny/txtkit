import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { EditorView } from '@codemirror/view'
import { MarkdownEditor } from '../../components/MarkdownEditor'
import { ToolHeader } from '../../components/ToolHeader'
import { PaneSplitter } from '../../components/PaneSplitter'
import { useSplitRatio } from '../../components/useSplitRatio'
import { buttonIdle, buttonActive, buttonDanger, buttonDisabled } from '../../components/toolButtonStyles'
import { useTranslation } from '../../i18n/context'
import { useStore } from '../../store/useStore'
import { downloadBlob } from '../../utils/download'
import { MAX_INPUT_BYTES, MAX_INPUT_SIZE_LABEL } from '../../utils/text-limit'
import { useMarkdownPreview } from '../markdown/useMarkdownPreview'
import { htmlFile } from '../markdown/htmlFile'
import '../markdown/article.css'
import '../markdown/print.css'

const bounds = { min: 0.25, max: 0.75, fallback: 0.5 }
const desktop = window.matchMedia?.('(min-width: 768px)')
function subscribe(callback: () => void) {
  desktop?.addEventListener('change', callback)
  return () => desktop?.removeEventListener('change', callback)
}
const modes = ['editor', 'both', 'preview'] as const
const formats = ['HTML', 'PDF', 'Word', 'CSV', 'MD'] as const

export default function MarkdownView() {
  const { t, locale } = useTranslation()
  const source = useStore(s => s.input)
  const setSource = useStore(s => s.setInput)
  const editor = useRef<EditorView>(null)
  const panes = useRef<HTMLDivElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [ratio, resize] = useSplitRatio('txtkit.markdown.ratio', bounds)
  const wide = useSyncExternalStore(subscribe, () => desktop?.matches ?? true)
  const [mode, setMode] = useState<typeof modes[number]>('both')
  const visible = !wide && mode === 'both' ? 'editor' : mode
  const [dark, setDark] = useState(true)
  const [name, setName] = useState('document')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tableIndex, selectTable] = useState(0)
  const empty = !source.trim()
  const { doc, pending } = useMarkdownPreview(source)
  const lines = useMemo(() => source ? source.split('\n').length : 0, [source])
  const tables = doc?.tables ?? []
  const index = Math.min(tableIndex, tables.length - 1)

  function replace(text: string) {
    const view = editor.current
    if (!view) return
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, selection: { anchor: 0 }, scrollIntoView: true })
    if (visible !== 'preview') view.focus()
  }

  async function perform(action: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch {
      setError('md.error')
    } finally {
      setBusy(false)
    }
  }

  function update(file?: File) {
    const before = editor.current?.state.doc
    if (!before || (!file && empty)) return
    if (file && file.size > MAX_INPUT_BYTES) {
      setError('smartInput.lengthWarning')
      return
    }
    void perform(async () => {
      const text = file ? await file.text() : await (await import('../markdown/formatter')).formatMarkdown(before.toString())
      if (editor.current?.state.doc !== before) {
        setError('md.changed')
        return
      }
      replace(text)
      if (file) {
        setName(file.name.replace(/\.[^.]+$/, '') || 'document')
        selectTable(0)
      }
    })
  }

  function save(format: typeof formats[number]) {
    void perform(async () => {
      if (format === 'MD') {
        downloadBlob(new Blob([source], { type: 'text/markdown;charset=utf-8' }), name + '.md')
        return
      }
      if (!doc) return
      switch (format) {
        case 'PDF':
          window.print()
          break
        case 'Word': {
          const { exportDocx } = await import('../markdown/exportDocx')
          downloadBlob(await exportDocx(doc.root), name + '.docx')
          break
        }
        case 'CSV':
          downloadBlob(new Blob([tables[index]], { type: 'text/csv;charset=utf-8' }), name + '.csv')
          break
        case 'HTML':
          downloadBlob(new Blob([htmlFile(doc.html, locale)], { type: 'text/html;charset=utf-8' }), name + '.html')
      }
    })
  }

  return (
    <div className="md-workspace flex w-full flex-1 min-h-80 flex-col gap-2">
      <style>{'@page {size: A4; margin: 18mm}'}</style>
      <ToolHeader icon="M↓" title="Markdown">
        <input hidden ref={fileInput} type="file" accept=".md,.markdown,.txt" onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) update(file)
        }} />
        <button className={buttonIdle} disabled={busy} onClick={() => fileInput.current?.click()}>{t('md.open')}</button>
        <button className={buttonDanger + ' ' + buttonDisabled} disabled={busy || !source}
          onClick={() => { replace(''); setName('document'); selectTable(0) }}>{t('smartInput.clear')}</button>
      </ToolHeader>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {modes.map(m => (wide || m !== 'both') && (
            <button key={m} className={visible === m ? buttonActive : buttonIdle} aria-pressed={visible === m}
              onClick={() => setMode(m)}>{t('md.' + m)}</button>
          ))}
          {visible !== 'editor' && <button className={buttonIdle} title={t(dark ? 'md.light' : 'md.dark')}
            aria-label={t(dark ? 'md.light' : 'md.dark')} onClick={() => setDark(!dark)}>{dark ? '☀' : '☾'}</button>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {tables.length > 1 && <select className={buttonIdle} aria-label={t('md.table')} value={index}
            onChange={event => selectTable(Number(event.target.value))}>
            {tables.map((_, i) => <option key={i} value={i}>{t('md.table')} {i + 1}</option>)}
          </select>}
          {formats.map(format => (
            <button key={format} className={buttonIdle + ' ' + buttonDisabled + ' enabled:text-text-dim'}
              title={format === 'PDF' ? t('md.print') : format === 'CSV' && !tables.length ? t('md.noTable') : format}
              disabled={busy || empty || ((!doc || pending) && format !== 'MD') || (format === 'CSV' && !tables.length)}
              onClick={() => save(format)}><span aria-hidden="true" className="text-accent">↓ </span>{format}</button>
          ))}
        </div>
      </div>
      <div className="flex min-h-40 flex-1" ref={panes}>
        <section style={{ width: visible === 'both' ? ratio * 100 + '%' : '100%' }}
          className={`${visible === 'preview' ? 'hidden' : 'flex'} min-w-0 min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-surface-dim`}>
          <MarkdownEditor ref={editor} initialText={source} onChange={text => { setSource(text); setError('') }}
            onFormat={() => update()} busy={busy} />
        </section>
        {visible === 'both' && <PaneSplitter containerRef={panes} ratio={ratio} bounds={bounds}
          onChange={resize} label={t('toolFrame.resizePanes')} className="flex shrink-0" />}
        <section aria-label={t('md.preview')}
          className={`md-paper min-w-0 flex-1 overflow-auto rounded-lg border border-border ${dark ? 'bg-surface' : 'bg-white'} ${visible === 'editor' ? 'hidden' : ''}`}>
          {empty && <div className="grid h-full place-content-center justify-items-center gap-3 text-sm text-muted">
            {t('md.empty')}
            <button className={buttonIdle} onClick={() => replace(t('md.example'))}>{t('md.sample')}</button>
          </div>}
          <article className={'md-article' + (dark ? ' dark-paper' : '')}
            onClick={event => {
              const anchor = (event.target as Element).closest('a')
              if (!anchor || anchor.getAttribute('href')?.startsWith('#')) return
              event.preventDefault()
              if (/^(https?:|mailto:)/i.test(anchor.getAttribute('href') ?? '')) window.open(anchor.href, '_blank', 'noopener,noreferrer')
            }}
            dangerouslySetInnerHTML={{ __html: empty ? '' : doc?.html ?? '' }} />
        </section>
      </div>
      <div className="flex flex-wrap justify-between font-mono text-xs text-text-dim">
        {t('md.stats', { lines, chars: source.length })}
        <span role="status" className="text-accent">
          {error ? t(error, { max: MAX_INPUT_SIZE_LABEL }) : busy || pending ? t('md.busy') : !empty && !doc ? t('md.parseError') : ''}
        </span>
      </div>
    </div>
  )
}
