import { onScopeDispose, ref, watch, type Ref } from 'vue'
import type { PracticeFilters, PracticeMode, AnalysisScope } from '@/stores/practice'
import type { QuestionFilters } from '@/api'
import type { QuestionFilterOptions } from '@/types/api'

/** 顺序刷题联动选项；其余模式沿用题库枚举。 */
export function usePracticeFilterOptions(
  filters: Ref<PracticeFilters>,
  mode: Ref<PracticeMode>,
  analysisScope: Ref<AnalysisScope>,
  fetchOptions: (params: QuestionFilters) => Promise<QuestionFilterOptions>,
  fetchAllOptions: () => Promise<QuestionFilterOptions>,
) {
  const options = ref<QuestionFilterOptions>({ questionTypes: [], questionYears: [], questionSources: [], questionJoinDates: [] })
  const loading = ref(false)
  const error = ref('')
  let generation = 0
  const keys = ['questionType', 'questionYear', 'questionSource', 'questionJoinDate'] as const
  const optionKeys = ['questionTypes', 'questionYears', 'questionSources', 'questionJoinDates'] as const

  async function refresh() {
    const requestId = ++generation
    loading.value = true
    error.value = ''
    options.value = { questionTypes: [], questionYears: [], questionSources: [], questionJoinDates: [] }
    try {
      const result = mode.value === 'order'
        ? await fetchOptions({
          questionType: filters.value.questionType,
          questionYear: filters.value.questionYear,
          questionSource: filters.value.questionSource,
          questionJoinDate: filters.value.questionJoinDate,
          analysisScope: analysisScope.value,
        })
        : await fetchAllOptions()
      if (requestId !== generation) return
      options.value = result
      // 处理返回页面时题库已变化等情况，清除失效值后由 watcher 重新查询。
      keys.forEach((key, index) => {
        if (filters.value[key] && !result[optionKeys[index]].includes(filters.value[key])) {
          filters.value[key] = ''
        }
      })
    } catch (e) {
      if (requestId === generation) error.value = e instanceof Error ? e.message : '筛选选项加载失败'
    } finally {
      if (requestId === generation) loading.value = false
    }
  }

  watch(
    () => [mode.value, analysisScope.value, ...keys.map((key) => filters.value[key])],
    (next, previous) => {
      if (previous?.length && (next[0] !== previous[0] || (mode.value === 'order' && next[1] !== previous[1]))) {
        keys.forEach((key) => { filters.value[key] = '' })
      }
      void refresh()
    },
    { immediate: true },
  )
  onScopeDispose(() => { generation++ })
  return { options, loading, error, refresh }
}
