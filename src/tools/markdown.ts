import { t } from '../i18n/translate'
import type { CustomViewToolDescriptor, DetectionResult } from '../types/tool'

export function detectMarkdown(input: string): DetectionResult | null {
  // Достаточно начала документа. Полный GFM-парсер загружается только с редактором.
  const sample = input.slice(0, 16384)
  const block = /^ {0,3}(?:#{1,6}[ \t]+\S|`{3,}|~{3,}|[-*+] \[[ xX]\] |\|?[ \t]*:?-+:?[ \t]*\|[ \t]*:?-+)/m
  const link = /\[[^[\]\n]+\]\([^)\n]+\)/
  const strongList = /^ {0,3}[-*+] .*\*\*[^*\n]+\*\*/m
  return block.test(sample) || link.test(sample) || strongList.test(sample)
    ? { type: 'markdown', label: 'Markdown', confidence: 0.92 }
    : null
}

export const markdownTool: CustomViewToolDescriptor = {
  id: 'markdown',
  name: 'Markdown',
  icon: 'M↓',
  category: 'dev',
  get description() { return t('md.description') },
  view: 'custom',
  detect: detectMarkdown,
}
