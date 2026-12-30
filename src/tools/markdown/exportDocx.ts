import {
  BorderStyle, Document, ExternalHyperlink, HeadingLevel, LevelFormat, Packer, Paragraph,
  Table, TableCell, TableRow, TextRun, WidthType,
  type IParagraphOptions, type IRunOptions, type NumberingDefinition, type ParagraphChild,
} from 'docx'
import type { PhrasingContent, Root, RootContent } from 'mdast'
import { visit } from 'unist-util-visit'

const headings = [
  HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6,
]
const rule = { style: BorderStyle.SINGLE, size: 8, color: 'BCC5D0', space: 6 }
const code = { font: 'Consolas', shading: { fill: 'F1F4F7' } }

export async function exportDocx(root: Root): Promise<Blob> {
  const config: NumberingDefinition[] = []
  const links = new Map<string, string>()
  visit(root, 'definition', ({ identifier, url }) => {
    if (!links.has(identifier)) links.set(identifier, url)
  })

  function inline(nodes: PhrasingContent[], style: IRunOptions = {}): ParagraphChild[] {
    return nodes.flatMap((node): ParagraphChild[] => {
      switch (node.type) {
        case 'strong': return inline(node.children, { ...style, bold: true })
        case 'emphasis': return inline(node.children, { ...style, italics: true })
        case 'delete': return inline(node.children, { ...style, strike: true })
        case 'inlineCode': return [new TextRun({ ...style, ...code, text: node.value })]
        case 'break': return [new TextRun({ break: 1 })]
        case 'text': return [new TextRun({ ...style, text: node.value.replace(/\r\n?|\n/g, ' ') })]
        case 'image':
        case 'imageReference': return [new TextRun({ ...style, text: node.alt || '' })]
        case 'footnoteReference': return [new TextRun({ ...style, text: `[${node.identifier}]`, superScript: true })]
        case 'link':
        case 'linkReference': {
          const link = node.type === 'link' ? node.url : links.get(node.identifier)
          if (!link || !/^(?:https?:\/\/|mailto:)/i.test(link) || !URL.canParse(link)) {
            return inline(node.children, style)
          }
          return [new ExternalHyperlink({
            link: new URL(link).href,
            children: inline(node.children, { ...style, style: 'Hyperlink' }),
          })]
        }
        case 'html': return []
      }
    })
  }

  function blocks(nodes: RootContent[], depth = 0, quoted = false): (Paragraph | Table)[] {
    return nodes.flatMap((node): (Paragraph | Table)[] => {
      const options: IParagraphOptions = {
        indent: { left: 540 * depth + (quoted ? 360 : 0) },
        border: quoted ? { left: rule } : undefined,
      }
      switch (node.type) {
        case 'heading':
        case 'paragraph':
          return [new Paragraph({
            ...options,
            heading: node.type === 'heading' ? headings[node.depth - 1] : undefined,
            children: inline(node.children),
          })]
        case 'blockquote': return blocks(node.children, depth, true)
        case 'thematicBreak': return [new Paragraph({ border: { bottom: rule } })]
        case 'code':
          return [new Paragraph({
            ...options, shading: code.shading,
            children: [new TextRun({ ...code, text: node.value })],
          })]
        case 'footnoteDefinition':
          return [new Paragraph(`[${node.identifier}]`), ...blocks(node.children, depth + 1, quoted)]
        case 'list': {
          // Отдельный счётчик сохраняет начальный номер и не смешивает вложенные списки.
          const reference = `list-${config.length}`
          if (node.ordered) config.push({
            reference,
            levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', start: node.start ?? 1 }],
          })
          return node.children.flatMap(item => {
            const [first, ...rest] = item.children
            const label = first?.type === 'paragraph' || first?.type === 'heading' ? first : null
            const checked = item.checked
            const prefix = checked == null ? [] : [new TextRun(checked ? '☑ ' : '☐ ')]
            const paragraph = new Paragraph({
              ...options,
              indent: { left: 540 * (depth + 1) + (quoted ? 360 : 0), hanging: 320 },
              numbering: node.ordered ? { reference, level: 0 } : undefined,
              bullet: !node.ordered && checked == null ? { level: Math.min(depth, 8) } : undefined,
              children: [...prefix, ...inline(label?.children ?? [])],
            })
            return [paragraph, ...blocks(label ? rest : item.children, depth + 1, quoted)]
          })
        }
        case 'table':
          return [new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: node.children.map((row, i) => new TableRow({
              tableHeader: i === 0,
              children: node.children[0].children.map((_, column) => new TableCell({
                shading: i === 0 ? { fill: 'E6EDF5' } : undefined,
                children: [new Paragraph({
                  children: inline(row.children[column]?.children ?? [], { bold: i === 0 }),
                })],
              })),
            })),
          })]
        default: return []
      }
    })
  }

  const children = blocks(root.children)
  return Packer.toBlob(new Document({ numbering: { config }, sections: [{ children }] }))
}
