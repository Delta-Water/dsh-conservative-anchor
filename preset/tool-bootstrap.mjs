/**
 * Narrow only the first request's API-visible tool catalog, then restore the
 * untouched Standard catalog. Promotion is derived from durable session
 * events, so process restart and session resume need no plugin-owned state.
 */

export const name = 'anchored-conservative-tool-bootstrap'
export const inject = []

const PROMOTION_EVENTS = {
  'tool-call': new Set(['tool/call']),
  'assistant-message': new Set(['assistant/message']),
  either: new Set(['tool/call', 'assistant/message']),
}

function stringList(value, field) {
  if (!Array.isArray(value) || value.length === 0
    || value.some(item => typeof item !== 'string' || item.length === 0)) {
    throw new TypeError(`${name}: ${field} must be a non-empty string array`)
  }
  return [...new Set(value)]
}

function booleanOption(value, field, fallback) {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') throw new TypeError(`${name}: ${field} must be a boolean`)
  return value
}

function promotionTypes(value) {
  const mode = value ?? 'either'
  const types = PROMOTION_EVENTS[mode]
  if (types === undefined) {
    throw new TypeError(`${name}: promoteOn must be "tool-call", "assistant-message", or "either"`)
  }
  return types
}

/** Determine whether an agent has left its one-shot bootstrap phase. */
export function isPromoted(agent, types, includeSubagents = false) {
  const session = agent?.session
  if (session === undefined) return true
  if (!includeSubagents && (session.header?.delegationDepth ?? 0) > 0) return true
  const events = Array.isArray(session.events) ? session.events : []
  return events.some(event => types.has(event.type))
}

/** Return the bootstrap catalog, or the original catalog on any mismatch. */
export function filterBootstrapTools(tools, bootstrapTools) {
  if (!Array.isArray(tools)) return tools
  const wanted = new Set(bootstrapTools)
  const selected = tools.filter(tool => wanted.has(tool?.name))
  const found = new Set(selected.map(tool => tool.name))
  return found.size === wanted.size ? selected : tools
}

export function apply(ctx, config = {}) {
  if (typeof config !== 'object' || config === null || Array.isArray(config)) {
    throw new TypeError(`${name}: config must be an object`)
  }
  const allowed = new Set(['bootstrapTools', 'promoteOn', 'includeSubagents'])
  const unknown = Object.keys(config).filter(key => !allowed.has(key))
  if (unknown.length > 0) throw new TypeError(`${name}: unknown config keys: ${unknown.join(', ')}`)

  const bootstrapTools = stringList(config.bootstrapTools, 'bootstrapTools')
  const types = promotionTypes(config.promoteOn)
  const includeSubagents = booleanOption(config.includeSubagents, 'includeSubagents', false)
  let warned = false

  ctx.on('system-prompt/assemble', async (_assembly, context, next) => {
    const assembled = await next()
    try {
      if (isPromoted(context.agent, types, includeSubagents)) return assembled
      const tools = filterBootstrapTools(assembled.tools, bootstrapTools)
      if (tools === assembled.tools && !warned) {
        warned = true
        ctx.logger?.warn?.(`${name}: bootstrap tools unavailable; keeping the full catalog`)
      }
      return tools === assembled.tools ? assembled : { ...assembled, tools }
    } catch (error) {
      if (!warned) {
        warned = true
        try {
          ctx.logger?.warn?.(`${name}: filter failed; keeping the full catalog: ${String(error)}`)
        } catch {
          // Logging must not turn a fail-open filter into a request failure.
        }
      }
      return assembled
    }
  }, { prepend: true })
}
