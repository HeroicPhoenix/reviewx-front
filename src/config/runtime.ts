declare global {
  interface Window {
    __APP_CONFIG__?: {
      API_BASE_URL?: string
      ICP_FOOTER_VISIBLE?: boolean | string
      ICP_TEXT?: string
      ICP_URL?: string
      PSB_FOOTER_VISIBLE?: boolean | string
      PSB_TEXT?: string
      PSB_URL?: string
    }
  }
}

const config = window.__APP_CONFIG__ || {}

function parseBoolean(value: boolean | string | undefined, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value !== 'string') return fallback
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())
}

export const API_BASE_URL = config.API_BASE_URL ?? '/api'
export const ICP_FOOTER_VISIBLE = parseBoolean(config.ICP_FOOTER_VISIBLE, true)
export const ICP_TEXT = config.ICP_TEXT ?? ''
export const ICP_URL = config.ICP_URL ?? 'https://beian.miit.gov.cn/'

const defaultPsbUrl = 'https://beian.mps.gov.cn/#/query/webSearch'

function parsePsbUrl(value: string | undefined): string {
  try {
    const url = new URL(value ?? defaultPsbUrl)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {
    // 配置无效时使用默认查询地址。
  }
  return defaultPsbUrl
}

export const PSB_FOOTER_VISIBLE = parseBoolean(config.PSB_FOOTER_VISIBLE, true)
export const PSB_TEXT = (config.PSB_TEXT ?? '').trim()
export const PSB_URL = parsePsbUrl(config.PSB_URL)
