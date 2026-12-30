import type { EditorState, TransactionSpec } from '@codemirror/state'
import { t } from '../../i18n/translate'

const inline = { bold: '**', italic: '*', strike: '~~', code: '`' }
const blocks = {
  h1: '# ', h2: '## ', h3: '### ', quote: '> ',
}

type BlockAction = keyof typeof blocks | 'bullet' | 'numbered' | 'task'
export type MarkdownAction = keyof typeof inline | BlockAction | 'link' | 'codeBlock' | 'table'

function replace(from: number, to: number, before: string, text: string, after = ''): TransactionSpec {
  const anchor = from + before.length
  return {
    changes: { from, to, insert: before + text + after },
    selection: { anchor, head: anchor + text.length },
    scrollIntoView: true,
  }
}

function listItem(line: string) {
  const [, indent, marker, checkbox, content] = /^(\s*)(?:([-*+]|\d{1,9}[.)])\s+(?:\[([ xX])\]\s+)?)?(.*)$/s.exec(line)!
  const kind = checkbox ? 'task' : !marker ? null : marker.length === 1 ? 'bullet' : 'numbered'
  return { indent, kind, checkbox, content }
}

function prefixLines(state: EditorState, action: BlockAction): TransactionSpec {
  const { from, to, empty } = state.selection.main
  const first = state.doc.lineAt(from)
  const last = state.doc.lineAt(empty ? to : to - 1)
  const lines = state.sliceDoc(first.from, last.to).split('\n')
  let result: string
  if (action === 'numbered' || action === 'bullet' || action === 'task') {
    const items = lines.map(listItem)
    const remove = items.every(item => item.kind === action)
    result = items.map(({ indent, checkbox, content }, i) => {
      if (remove) return indent + content
      const prefix = action === 'numbered' ? `${i + 1}. `
        : action === 'task' ? `- [${checkbox ?? ' '}] ` : '- '
      return indent + prefix + content
    }).join('\n')
  } else {
    const prefix = blocks[action]
    const remove = lines.every(line => line.startsWith(prefix))
    result = lines.map(line => {
      if (remove) return line.slice(prefix.length)
      return prefix + (action.startsWith('h') ? line.replace(/^#{1,6} +/, '') : line)
    }).join('\n')
  }
  if (!empty) return replace(first.from, last.to, '', result)
  const cursor = Math.max(first.from, from + result.length - first.length)
  return { changes: { from: first.from, to: last.to, insert: result }, selection: { anchor: cursor } }
}

export function markdownCommand(state: EditorState, action: MarkdownAction): TransactionSpec {
  const { from, to } = state.selection.main
  const text = state.sliceDoc(from, to)
  if (action === 'link') {
    return text ? replace(from, to, `[${text}](`, 'https://', ')') : replace(from, to, '[', '', '](https://)')
  }
  if (action === 'table' || action === 'codeBlock') {
    const start = from === state.doc.lineAt(from).from ? '' : '\n\n'
    const end = to === state.doc.lineAt(to).to ? '' : '\n\n'
    if (action === 'table') {
      const col = t('md.column')
      const row = ` | ${col} 2 |\n| --- | --- |\n|   |   |`
      return replace(from, to, start + '| ', text.replace(/\n/g, ' ').replaceAll('|', '\\|') || col + ' 1', row + end)
    }
    const fence = text.includes('```') ? '~~~' : '```'
    return replace(from, to, start + fence + '\n', text, '\n' + fence + end)
  }
  if (action !== 'bold' && action !== 'italic' && action !== 'strike' && action !== 'code') {
    return prefixLines(state, action)
  }
  const marker = inline[action]
  const wrapped = (value: string) => from >= value.length && state.sliceDoc(from - value.length, from) === value
    && state.sliceDoc(to, to + value.length) === value
  const boldOnly = action === 'italic' && wrapped('**') && !wrapped('***')
  if (wrapped(marker) && !boldOnly) {
    return replace(from - marker.length, to + marker.length, '', text)
  }
  return replace(from, to, marker, text, marker)
}
