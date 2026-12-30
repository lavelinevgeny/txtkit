import { markdownTool } from './markdown'
import type { ToolDescriptor, Category } from '../types/tool'
import { caseTool } from './case'
import { statsTool } from './stats'
import { transformsTool } from './transforms'
import { encodeTool } from './encode'
import { jsonTool } from './json'
import { yamlTool } from './yaml'
import { blocksTool } from './1c-blocks'
import { listConverterTool } from './list-converter'
import { textPadTool } from './text-pad'
import { textDiffTool } from './text-diff'
import { mermaidTool } from './mermaid'

const tools: ToolDescriptor[] = [jsonTool, yamlTool, listConverterTool, caseTool, transformsTool, statsTool, encodeTool, blocksTool, textPadTool, markdownTool, mermaidTool, textDiffTool]

export function getAllTools(): ToolDescriptor[] {
  return tools
}

export function getToolsByCategory(): Record<Category, ToolDescriptor[]> {
  const groups: Record<string, ToolDescriptor[]> = {}
  for (const tool of tools) {
    if (!groups[tool.category]) groups[tool.category] = []
    groups[tool.category].push(tool)
  }
  return groups as Record<Category, ToolDescriptor[]>
}

export function getToolById(id: string): ToolDescriptor | undefined {
  return tools.find(t => t.id === id)
}
