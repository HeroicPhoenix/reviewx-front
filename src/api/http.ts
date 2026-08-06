import axios, { AxiosError } from 'axios'
import router from '@/router'
import { useAuthStore } from '@/stores/auth'
import type { ApiResponse } from '@/types/api'
import { API_BASE_URL } from '@/config/runtime'

const normalizedBaseUrl = API_BASE_URL.trim() === '/'
  ? ''
  : API_BASE_URL.trim().replace(/\/+$/, '')

export const http = axios.create({
  baseURL: normalizedBaseUrl,
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('reviewx_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  (response) => {
    const payload = response.data as ApiResponse<unknown>
    if (payload && payload.status === false) {
      if (payload.code === 401) handleUnauthorized()
      throw new Error(payload.message || '请求失败')
    }
    return response
  },
  (error: AxiosError<ApiResponse<unknown>>) => {
    const status = error.response?.status
    const message = status === 413
      ? '上传文件超过服务器限制，请选择不超过 50MB 的文件'
      : error.response?.data?.message || error.message || '网络异常'
    if (status === 401 || error.response?.data?.code === 401) handleUnauthorized()
    return Promise.reject(new Error(message))
  },
)

function handleUnauthorized() {
  const auth = useAuthStore()
  auth.clearSession()
  if (router.currentRoute.value.name !== 'login') {
    void router.replace({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
  }
}

export async function request<T>(promise: Promise<{ data: ApiResponse<T> }>) {
  const response = await promise
  if (response.data.status === false) throw new Error(response.data.message)
  return response.data.data
}
