import { useEffect, useRef, useState } from 'react'
import type { Preview } from './preview.worker'

type Result = { source: string; doc: Preview | null }

export function useMarkdownPreview(source: string) {
  const [result, setResult] = useState<Result>({ source: '', doc: null })
  const worker = useRef<Worker | null>(null)

  useEffect(() => {
    if (!source) return
    let running = false
    const timer = setTimeout(() => {
      const finish = (doc: Preview | null) => {
        running = false
        setResult({ source, doc })
      }
      try {
        const parser = worker.current ??= new Worker(new URL('./preview.worker.ts', import.meta.url), { type: 'module' })
        parser.onmessage = (event: MessageEvent<Preview | null>) => finish(event.data)
        parser.onerror = () => {
          parser.terminate()
          worker.current = null
          finish(null)
        }
        running = true
        parser.postMessage(source)
      } catch {
        finish(null)
      }
    }, source.length > 10000 ? 250 : 70)
    return () => {
      clearTimeout(timer)
      // Не накапливаем очередь устаревших документов при быстром вводе.
      if (running) {
        worker.current?.terminate()
        worker.current = null
      }
    }
  }, [source])

  useEffect(() => () => worker.current?.terminate(), [])

  return {
    doc: source ? result.doc : null,
    pending: !!source && result.source !== source,
  }
}
