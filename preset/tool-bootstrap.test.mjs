import assert from 'node:assert/strict'
import test from 'node:test'
import { filterBootstrapTools, isPromoted } from './tool-bootstrap.mjs'

const either = new Set(['tool/call', 'assistant/message'])

function agent(events = [], delegationDepth = 0) {
  return { session: { header: { delegationDepth }, events } }
}

test('a blank root session stays in bootstrap', () => {
  assert.equal(isPromoted(agent(), either), false)
})

test('a durable tool call or assistant reply promotes permanently', () => {
  assert.equal(isPromoted(agent([{ type: 'tool/call' }]), either), true)
  assert.equal(isPromoted(agent([{ type: 'assistant/message' }]), either), true)
  assert.equal(isPromoted(agent([
    { type: 'tool/call' },
    { type: 'compaction/end' },
  ]), either), true)
})

test('subagents skip anchoring unless explicitly included', () => {
  assert.equal(isPromoted(agent([], 1), either, false), true)
  assert.equal(isPromoted(agent([], 1), either, true), false)
})

test('the filter preserves order and fails open when a tool is missing', () => {
  const tools = [{ name: 'write' }, { name: 'pwsh' }, { name: 'read' }]
  assert.deepEqual(filterBootstrapTools(tools, ['pwsh', 'read']), [tools[1], tools[2]])
  assert.equal(filterBootstrapTools(tools, ['bash', 'read']), tools)
})
