import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { effectScope, ref, nextTick } from 'vue'

const source = readFileSync(new URL('../src/composables/usePracticeFilterOptions.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText
const code = compiled.replace("from 'vue'", `from '${import.meta.resolve('vue')}'`)
const { usePracticeFilterOptions } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
const empty = () => ({ questionTypes: [], questionYears: [], questionSources: [], questionJoinDates: [] })
const populated = () => ({ questionTypes: ['言语理解'], questionYears: ['2026'], questionSources: ['国考'], questionJoinDates: ['2026-10-01'] })
const settle = async () => { for (let i = 0; i < 8; i++) await nextTick() }
function setup(fetchOptions, fetchAll = async () => empty()) {
  const scope = effectScope()
  const filters = ref({ questionType: '', questionYear: '', questionSource: '', questionJoinDate: '', pageNum: 1, pageSize: 20, size: 10 })
  const mode = ref('order')
  const analysis = ref('analyzed')
  const state = scope.run(() => usePracticeFilterOptions(filters, mode, analysis, fetchOptions, fetchAll))
  return { scope, filters, mode, analysis, ...state }
}

test('传递解析状态和所有已选条件，清除筛选后重新获取选项', async () => {
  const calls = []
  const s = setup(async params => { calls.push(params); return populated() })
  await settle()
  s.filters.value.questionYear = '2026'
  s.filters.value.questionType = '言语理解'
  await settle()
  assert.deepEqual(calls.at(-1), { analysisScope: 'analyzed', questionType: '言语理解', questionYear: '2026', questionSource: '', questionJoinDate: '' })
  assert.deepEqual(s.options.value.questionJoinDates, ['2026-10-01'])
  s.filters.value.questionYear = ''
  await settle()
  assert.equal(calls.at(-1).questionYear, '')
  s.scope.stop()
})

test('切换解析范围重置旧筛选，旧请求不能覆盖新结果', async () => {
  const requests = []
  const s = setup(params => new Promise(resolve => requests.push({ params, resolve })))
  s.filters.value.questionYear = '2026'
  await settle()
  s.analysis.value = 'unanalyzed'
  await settle()
  assert.equal(s.filters.value.questionYear, '')
  assert.equal(requests.at(-1).params.analysisScope, 'unanalyzed')
  requests.at(-1).resolve(empty())
  await settle()
  requests[0].resolve(populated())
  await settle()
  assert.deepEqual(s.options.value, empty())
  assert.equal(s.loading.value, false)
  s.scope.stop()
})

test('请求失败显示错误、清空旧选项且可重试', async () => {
  let fail = true
  const s = setup(async () => { if (fail) throw new Error('网络失败'); return populated() })
  await settle()
  assert.equal(s.error.value, '网络失败')
  assert.deepEqual(s.options.value, empty())
  fail = false
  await s.refresh()
  assert.equal(s.error.value, '')
  assert.deepEqual(s.options.value, populated())
  s.scope.stop()
})

test('题库变化使已选值失效时清除并重新查询', async () => {
  const calls = []
  const s = setup(async params => { calls.push(params); return empty() })
  s.filters.value.questionYear = '2025'
  await settle()
  assert.equal(s.filters.value.questionYear, '')
  assert.equal(calls.at(-1).questionYear, '')
  s.scope.stop()
})

test('离开顺序模式使用原有枚举，卸载后忽略请求结果', async () => {
  let resolve
  let allCalls = 0
  const s = setup(() => new Promise(done => { resolve = done }), async () => { allCalls++; return populated() })
  s.mode.value = 'random'
  await settle()
  assert.equal(allCalls, 1)
  assert.deepEqual(s.options.value, populated())
  s.scope.stop()
  resolve(empty())
  await settle()
  assert.deepEqual(s.options.value, populated())
})
