import { CORE_SCHEMA, dump, load, mergeTag, timestampTag, binaryTag } from 'js-yaml'

// В js-yaml 5 стандартная схема больше не включает эти типы из версии 4.
const schema = CORE_SCHEMA.withTags(mergeTag, timestampTag, binaryTag)

export function loadYaml(source: string) {
  return load(source, { schema })
}

export function dumpYaml(value: unknown) {
  return dump(value, { indent: 2, lineWidth: -1 })
}
