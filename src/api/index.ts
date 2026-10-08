import { http, request } from './http'
import type {
  QuestionFilterOptions,
  AnswerRecord,
  AnswerRecordStat,
  ApiKeyCreateResult,
  ApiKeyItem,
  LoginResult,
  Me,
  PageResult,
  Question,
  QuestionImportResult,
  QuestionOverviewStat,
  QuestionJsonImportResult,
  QuestionTransferScope,
  QuestionTransferTask,
  QuestionUpdatePayload,
  SubmitAnswerResult,
  UserAccount,
} from '@/types/api'

export interface QuestionFilters {
  keyword?: string
  questionType?: string
  questionYear?: string
  questionSource?: string
  questionJoinDate?: string
  pageNum?: number
  pageSize?: number
  size?: number
  randomScope?: 'all' | 'done' | 'undone'
  analysisScope?: 'all' | 'analyzed' | 'unanalyzed'
  orderDirection?: 'asc' | 'desc'
}

export interface RecordFilters {
  questionId?: string
  isCorrect?: number | ''
  startTime?: string
  endTime?: string
  pageNum?: number
  pageSize?: number
}

export const api = {
  login: (username: string, password: string) =>
    request<LoginResult>(http.post('/auth/login', { username, password })),
  me: () => request<Me>(http.get('/auth/me')),
  logout: () => request<void>(http.post('/auth/logout')),
  changePassword: (oldPassword: string, newPassword: string) =>
    request<void>(http.post('/auth/changePassword', { oldPassword, newPassword })),
  apiKeys: () => request<ApiKeyItem[]>(http.get('/apiKey/list')),
  createApiKey: (payload: { apiKeyName: string; expireTime?: string }) =>
    request<ApiKeyCreateResult>(http.post('/apiKey/create', payload)),
  disableApiKey: (apiKeyId: number) =>
    request<void>(http.post('/apiKey/disable', { apiKeyId })),
  deleteApiKey: (apiKeyId: number) =>
    request<void>(http.post('/apiKey/delete', { apiKeyId })),
  users: () => request<UserAccount[]>(http.get('/user/list')),
  createUser: (payload: { username: string; password: string; nickName?: string }) =>
    request<UserAccount>(http.post('/user/create', payload)),
  searchQuestions: (params: QuestionFilters) =>
    request<PageResult<Question>>(http.get('/question/search', { params })),
  questionTypes: () => request<string[]>(http.get('/question/typeList')),
  questionYears: () => request<string[]>(http.get('/question/yearList')),
  questionSources: () => request<string[]>(http.get('/question/sourceList')),
  questionJoinDates: () => request<string[]>(http.get('/question/joinDateList')),
  questionOverviewStat: (analysisScope: 'all' | 'analyzed' | 'unanalyzed' = 'all') =>
    request<QuestionOverviewStat>(http.get('/question/overviewStat', { params: { analysisScope } })),
  questionDetail: (questionId: string) =>
    request<Question>(http.get('/question/detail', { params: { questionId } })),
  updateQuestion: (payload: QuestionUpdatePayload) =>
    request<Question>(http.post('/question/update', payload)),
  updateQuestionAnalysis: (payload: {
    questionId: string
    analysisContent?: string
    analysisImageBase64?: string
  }) => request<Question>(http.post('/question/updateAnalysis', payload)),
  importFromDocsZip: (file: File, clearBeforeImport = false) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('clearBeforeImport', String(clearBeforeImport))
    return request<QuestionImportResult>(
      http.post('/question/importFromDocsZip', formData, { timeout: 120000 }),
    )
  },
  importQuestionsJson: (file: File, scope: QuestionTransferScope) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('scope', scope)
    return request<QuestionJsonImportResult>(
      http.post('/question/importJson', formData, { timeout: 120000 }),
    )
  },
  startQuestionExportTask: (scope: QuestionTransferScope) =>
    request<QuestionTransferTask>(http.post('/question/exportJsonTask', undefined, { params: { scope } })),
  startQuestionImportTask: (
    file: File,
    scope: QuestionTransferScope,
    onUploadProgress?: (progress: number) => void,
  ) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('scope', scope)
    return request<QuestionTransferTask>(
      http.post('/question/importJsonTask', formData, {
        timeout: 120000,
        onUploadProgress: (event) => {
          if (event.total) onUploadProgress?.(Math.round((event.loaded * 100) / event.total))
        },
      }),
    )
  },
  questionTransferTask: (taskId: string) =>
    request<QuestionTransferTask>(http.get('/question/jsonTransferTask', { params: { taskId } })),
  downloadQuestionsJson: async (taskId: string, onDownloadProgress?: (progress: number) => void) => {
    const response = await http.get<Blob>('/question/downloadJson', {
      params: { taskId },
      responseType: 'blob',
      timeout: 120000,
      onDownloadProgress: (event) => {
        if (event.total) onDownloadProgress?.(Math.round((event.loaded * 100) / event.total))
      },
    })
    return response.data
  },
  practiceFilterOptions: (params: QuestionFilters) =>
    request<QuestionFilterOptions>(http.get('/practice/filterOptions', { params })),
  randomList: (params: QuestionFilters) =>
    request<Question[]>(http.get('/practice/randomList', { params })),
  orderList: (params: QuestionFilters) =>
    request<PageResult<Question>>(http.get('/practice/orderList', { params })),
  wrongList: (params: QuestionFilters) =>
    request<Question[]>(http.get('/practice/wrongList', { params })),
  practiceQuestionImages: (questionId: string) =>
    request<Question>(http.get('/practice/images', { params: { questionId } })),
  submitAnswer: (payload: {
    questionId: string
    selectedAnswer: string[]
    startTime: string
    endTime: string
  }) => request<SubmitAnswerResult>(http.post('/practice/submitAnswer', payload)),
  answerRecords: (params: RecordFilters) =>
    request<PageResult<AnswerRecord>>(http.get('/answerRecord/listPage', { params })),
  answerRecordStat: () => request<AnswerRecordStat>(http.get('/answerRecord/stat')),
}
