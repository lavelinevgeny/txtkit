import type { Image, ImageReference, Root, Table } from 'mdast'
import { toString } from 'mdast-util-to-string'
import rehypeSanitize from 'rehype-sanitize'
import rehypeStringify from 'rehype-stringify'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'

function imageAlt(_: unknown, node: Image | ImageReference) {
  return { type: 'text' as const, value: node.alt ?? '' }
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, {
    handlers: { image: imageAlt, imageReference: imageAlt },
  })
  // Идентификаторы сносок уже имеют префикс user-content- от remark.
  // Повторное добавление префикса сломало бы ссылки на них.
  .use(rehypeSanitize, { clobberPrefix: '' })
  .use(rehypeStringify)

export function parseMarkdown(source: string): Root {
  return processor.parse(source)
}

export function renderHtml(root: Root): string {
  return processor.stringify(processor.runSync(root))
}

export function getTables(root: Root): Table[] {
  const tables: Table[] = []
  visit(root, 'table', table => {
    tables.push(table)
  })
  return tables
}

function csvCell(value: string): string {
  // Одних двойных кавычек недостаточно, чтобы Excel воспринял формулу как текст.
  const text = /^[\s\p{Cf}]*[=+@＝＋－＠-]/u.test(value) ? "'" + value : value
  return '"' + text.replaceAll('"', '""') + '"'
}

export function tableCsv(table: Table): string {
  // В GFM число столбцов задаёт заголовок, строки могут быть короче или длиннее.
  const columns = table.children[0].children
  const rows = table.children.map(row =>
    columns.map((_, i) => csvCell(toString(row.children[i], { includeHtml: false }))).join(','),
  )
  return '\uFEFF' + rows.join('\r\n')
}
