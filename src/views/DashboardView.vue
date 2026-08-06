<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, BookMarked, CircleCheck, Clock3, Target } from 'lucide-vue-next'
import { api } from '@/api'
import type { AnswerRecordStat, QuestionDailyStat, QuestionOverviewStat } from '@/types/api'
import { formatMs, formatRate } from '@/utils/time'

const stat = ref<AnswerRecordStat | null>(null)
const questionStat = ref<QuestionOverviewStat | null>(null)
const loading = ref(true)
const pieLoading = ref(false)
const error = ref('')
type AnalysisScope = 'all' | 'analyzed' | 'unanalyzed'
const analysisScope = ref<AnalysisScope>('all')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [answerRecordResult, overviewResult] = await Promise.allSettled([
      api.answerRecordStat(),
      api.questionOverviewStat(),
    ])
    const errors: string[] = []
    if (answerRecordResult.status === 'fulfilled') {
      stat.value = answerRecordResult.value
    } else {
      errors.push(answerRecordResult.reason instanceof Error ? answerRecordResult.reason.message : '答题统计加载失败')
    }
    if (overviewResult.status === 'fulfilled') {
      questionStat.value = overviewResult.value
    } else {
      errors.push(overviewResult.reason instanceof Error ? overviewResult.reason.message : '题库统计加载失败')
    }
    error.value = errors.join('；')
  } finally {
    loading.value = false
  }
}

async function changeAnalysisScope(scope: AnalysisScope) {
  if (scope === analysisScope.value || pieLoading.value) return
  const previousScope = analysisScope.value
  analysisScope.value = scope
  pieLoading.value = true
  error.value = ''
  try {
    questionStat.value = await api.questionOverviewStat(scope)
  } catch (e) {
    analysisScope.value = previousScope
    error.value = e instanceof Error ? e.message : '分类统计加载失败'
  } finally {
    pieLoading.value = false
  }
}

const chartColors = ['#4F7CFF', '#31C6A0', '#FFB547', '#FF6B8A', '#8B72F6', '#42A5F5', '#F27D42', '#60B66A']
const pieRadius = 52
const pieCircumference = 2 * Math.PI * pieRadius
const maxFilledDaySpan = 3660
const maxLinePoints = 1000
const maxInteractivePoints = 160

const pieSegments = computed(() => {
  const items = questionStat.value?.categoryCounts ?? []
  const total = items.reduce((sum, item) => sum + item.count, 0)
  let offset = 0
  return items.map((item, index) => {
    const length = total > 0 ? (item.count / total) * pieCircumference : 0
    const gap = Math.min(3, length * 0.18)
    const segment = {
      ...item,
      color: chartColors[index % chartColors.length],
      dasharray: `${Math.max(length - gap, 0)} ${pieCircumference}`,
      dashoffset: -offset,
      percentage: total > 0 ? (item.count / total) * 100 : 0,
    }
    offset += length
    return segment
  })
})

function fillMissingDays(items: QuestionDailyStat[]) {
  if (items.length < 2) return items
  const counts = new Map(items.map((item) => [item.date, item.count]))
  const start = new Date(`${items[0].date}T00:00:00Z`)
  const end = new Date(`${items[items.length - 1].date}T00:00:00Z`)
  const daySpan = Math.floor((end.getTime() - start.getTime()) / 86400000)
  if (!Number.isFinite(daySpan) || daySpan < 0) return []
  if (daySpan > maxFilledDaySpan) return items
  const result: QuestionDailyStat[] = []
  for (const cursor = start; cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const date = cursor.toISOString().slice(0, 10)
    result.push({ date, count: counts.get(date) ?? 0 })
  }
  return result
}

const dailyCounts = computed(() => fillMissingDays(questionStat.value?.dailyCounts ?? []))
function downsampleDailyCounts(items: QuestionDailyStat[]) {
  if (items.length <= maxLinePoints) return items
  const result: QuestionDailyStat[] = [items[0]]
  const bucketSize = (items.length - 2) / (maxLinePoints - 2)
  for (let bucket = 0; bucket < maxLinePoints - 2; bucket++) {
    const start = 1 + Math.floor(bucket * bucketSize)
    const end = Math.min(items.length - 1, 1 + Math.floor((bucket + 1) * bucketSize))
    let peak = items[start]
    for (let index = start + 1; index < end; index++) {
      if (items[index].count > peak.count) peak = items[index]
    }
    result.push(peak)
  }
  result.push(items[items.length - 1])
  return result
}

const lineChart = computed(() => {
  const width = 720
  const height = 260
  const left = 52
  const right = 20
  const top = 22
  const bottom = 42
  const plotWidth = width - left - right
  const plotHeight = height - top - bottom
  const items = downsampleDailyCounts(dailyCounts.value)
  const max = Math.max(1, ...items.map((item) => item.count))
  const scaleMax = max <= 4 ? 4 : Math.ceil(max / 4) * 4
  const coordinates = items.map((item, index) => ({
    ...item,
    x: items.length === 1 ? left + plotWidth / 2 : left + (index / (items.length - 1)) * plotWidth,
    y: top + plotHeight - (item.count / scaleMax) * plotHeight,
  }))
  const linePath = coordinates.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
  const areaPath = coordinates.length
    ? `${linePath} L ${coordinates[coordinates.length - 1].x} ${top + plotHeight} L ${coordinates[0].x} ${top + plotHeight} Z`
    : ''
  const labelStep = Math.max(1, Math.ceil((items.length - 1) / 5))
  const labels = coordinates.filter((_, index) => index % labelStep === 0 || index === coordinates.length - 1)
  const pointStep = Math.max(1, Math.ceil(coordinates.length / maxInteractivePoints))
  const pointCoordinates = coordinates.filter((_, index) => index % pointStep === 0 || index === coordinates.length - 1)
  const yTicks = Array.from({ length: 5 }, (_, index) => {
    const ratio = index / 4
    return { y: top + ratio * plotHeight, value: scaleMax * (1 - ratio) }
  })
  return { width, height, left, right, top, bottom, plotHeight, linePath, areaPath, coordinates, pointCoordinates, labels, yTicks }
})

onMounted(load)
</script>

<template>
  <section class="page-stack">
    <div class="page-heading">
      <div>
        <p>学习概览</p>
        <h1>今天从一次高质量练习开始</h1>
      </div>
      <RouterLink class="primary-button" to="/practice">
        开始刷题
        <ArrowRight :size="18" />
      </RouterLink>
    </div>

    <div v-if="error" class="notice error">{{ error }}</div>

    <div class="metric-grid">
      <article class="metric-card glass-card">
        <BookMarked :size="24" />
        <span>总作答</span>
        <strong>{{ loading ? '-' : stat?.totalCount ?? 0 }}</strong>
      </article>
      <article class="metric-card glass-card">
        <CircleCheck :size="24" />
        <span>答对</span>
        <strong>{{ loading ? '-' : stat?.correctCount ?? 0 }}</strong>
      </article>
      <article class="metric-card glass-card">
        <Target :size="24" />
        <span>正确率</span>
        <strong>{{ loading ? '-' : formatRate(stat?.correctRate) }}</strong>
      </article>
      <article class="metric-card glass-card">
        <Clock3 :size="24" />
        <span>平均耗时</span>
        <strong>{{ loading ? '-' : formatMs(stat?.averageDurationMs) }}</strong>
      </article>
    </div>

    <div class="chart-grid">
      <article class="chart-card glass-card">
        <header class="chart-header">
          <div>
            <span class="chart-eyebrow">题库构成</span>
            <h2>分类分布</h2>
          </div>
          <div class="chart-header-actions">
            <div class="chart-filter" aria-label="按解析状态筛选分类统计">
              <button type="button" :disabled="pieLoading" :class="{ active: analysisScope === 'all' }" :aria-pressed="analysisScope === 'all'" @click="changeAnalysisScope('all')">全部</button>
              <button type="button" :disabled="pieLoading" :class="{ active: analysisScope === 'analyzed' }" :aria-pressed="analysisScope === 'analyzed'" @click="changeAnalysisScope('analyzed')">已解析</button>
              <button type="button" :disabled="pieLoading" :class="{ active: analysisScope === 'unanalyzed' }" :aria-pressed="analysisScope === 'unanalyzed'" @click="changeAnalysisScope('unanalyzed')">未解析</button>
            </div>
            <span class="chart-badge">{{ questionStat?.totalCount ?? 0 }} 道题</span>
          </div>
        </header>

        <div v-if="loading || pieLoading" class="chart-loading">正在整理分类数据…</div>
        <div v-else-if="pieSegments.length" class="pie-layout">
          <div class="pie-wrap">
            <svg class="pie-chart" viewBox="0 0 140 140" role="img" aria-label="题目分类数量饼图">
              <circle class="pie-track" cx="70" cy="70" :r="pieRadius" />
              <circle
                v-for="segment in pieSegments"
                :key="segment.category"
                class="pie-segment"
                cx="70"
                cy="70"
                :r="pieRadius"
                :stroke="segment.color"
                :stroke-dasharray="segment.dasharray"
                :stroke-dashoffset="segment.dashoffset"
              >
                <title>{{ segment.category }}：{{ segment.count }} 道（{{ segment.percentage.toFixed(1) }}%）</title>
              </circle>
            </svg>
            <div class="pie-center">
              <strong>{{ questionStat?.totalCount ?? 0 }}</strong>
              <span>{{ analysisScope === 'all' ? '题目总数' : analysisScope === 'analyzed' ? '已解析' : '未解析' }}</span>
            </div>
          </div>
          <ul class="chart-legend">
            <li v-for="segment in pieSegments" :key="segment.category">
              <i :style="{ background: segment.color }"></i>
              <span :title="segment.category">{{ segment.category }}</span>
              <strong>{{ segment.count }}</strong>
              <em>{{ segment.percentage.toFixed(1) }}%</em>
            </li>
          </ul>
        </div>
        <div v-else class="chart-empty">暂无分类数据</div>
      </article>

      <article class="chart-card line-card glass-card">
        <header class="chart-header">
          <div>
            <span class="chart-eyebrow">增长趋势</span>
            <h2>每日新增题目</h2>
          </div>
          <span class="chart-badge">按加入日期</span>
        </header>

        <div v-if="loading" class="chart-loading">正在生成趋势数据…</div>
        <div v-else-if="lineChart.coordinates.length" class="line-chart-wrap">
          <svg
            class="line-chart"
            :viewBox="`0 0 ${lineChart.width} ${lineChart.height}`"
            role="img"
            aria-label="每日新增题目数量折线图"
          >
            <defs>
              <linearGradient id="questionArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#4F7CFF" stop-opacity="0.34" />
                <stop offset="1" stop-color="#31C6A0" stop-opacity="0.03" />
              </linearGradient>
              <linearGradient id="questionLine" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stop-color="#4F7CFF" />
                <stop offset="1" stop-color="#31C6A0" />
              </linearGradient>
            </defs>
            <g v-for="tick in lineChart.yTicks" :key="tick.y">
              <line
                class="chart-grid-line"
                :x1="lineChart.left"
                :x2="lineChart.width - lineChart.right"
                :y1="tick.y"
                :y2="tick.y"
              />
              <text class="chart-axis-label" :x="lineChart.left - 12" :y="tick.y + 4" text-anchor="end">{{ tick.value }}</text>
            </g>
            <path class="line-area" :d="lineChart.areaPath" />
            <path class="line-path" :d="lineChart.linePath" />
            <g v-for="point in lineChart.pointCoordinates" :key="point.date" class="line-point">
              <circle :cx="point.x" :cy="point.y" r="4.5" />
              <title>{{ point.date }}：新增 {{ point.count }} 道</title>
            </g>
            <text
              v-for="label in lineChart.labels"
              :key="label.date"
              class="chart-axis-label"
              :x="label.x"
              :y="lineChart.height - 14"
              text-anchor="middle"
            >{{ label.date.slice(5) }}</text>
          </svg>
        </div>
        <div v-else class="chart-empty">暂无加入日期数据</div>
      </article>
    </div>

    <div class="quick-grid">
      <RouterLink class="quick-card glass-card" to="/questions">
        <strong>题库检索</strong>
        <span>按关键词、类型、年份、来源快速筛题。</span>
      </RouterLink>
      <RouterLink class="quick-card glass-card" to="/records">
        <strong>答题记录</strong>
        <span>回看每一次提交和正确答案快照。</span>
      </RouterLink>
      <RouterLink class="quick-card glass-card" to="/profile">
        <strong>账号安全</strong>
        <span>查看当前用户信息并修改密码。</span>
      </RouterLink>
    </div>
  </section>
</template>
