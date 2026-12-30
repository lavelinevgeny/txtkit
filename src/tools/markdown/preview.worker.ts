import { getTables, parseMarkdown, renderHtml, tableCsv } from './document'

function compile(source: string) {
  const root = parseMarkdown(source)
  return { root, html: renderHtml(root), tables: getTables(root).map(tableCsv) }
}

export type Preview = ReturnType<typeof compile>

self.onmessage = ({ data }: MessageEvent<string>) => {
  try {
    self.postMessage(compile(data))
  } catch {
    self.postMessage(null)
  }
}
