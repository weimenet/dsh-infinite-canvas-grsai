#!/usr/bin/env node
/**
 * Grsai 任务回查工具：画布超时后，凭节点错误里的任务 id 把视频捞回来。
 *
 * 用法：
 *   node grsai-watch.mjs 2-13ca6c55-9203-49d5-a2a6-c62af4f07320
 *   node grsai-watch.mjs <id1> <id2> ...
 *
 * Key 读取顺序：环境变量 GRSAI_API_KEY → ~/.dsh/grsai.key（一行，600 权限即可）。
 * 轮询间隔默认 120 秒，可用 GRSAI_POLL_SECONDS 覆盖；最长等 2 小时（Grsai 只保留 2 小时）。
 * 成功后下载到 ./dl/<任务id>.mp4，并打印一行 JSON，方便脚本取用。
 */
import { mkdirSync, writeFileSync, chmodSync, existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

const BASE = (process.env.GRSAI_BASE || 'https://grsai.dakka.com.cn').replace(/\/+$/, '')
const POLL_MS = Math.max(10, Number(process.env.GRSAI_POLL_SECONDS) || 120) * 1000
const TTL_MS = Math.max(1, Number(process.env.GRSAI_TTL_HOURS) || 6) * 60 * 60 * 1000

function readKey() {
  const env = String(process.env.GRSAI_API_KEY || '').trim()
  if (env) return env
  const file = path.join(homedir(), '.dsh', 'grsai.key')
  if (!existsSync(file)) {
    console.error('缺少 API Key：设置 GRSAI_API_KEY，或把 key 写进 ' + file)
    console.error('  echo "sk-..." > ' + file + ' && chmod 600 ' + file)
    process.exit(2)
  }
  return readFileSync(file, 'utf8').trim()
}

const key = readKey()
const ids = process.argv.slice(2).filter(Boolean)
if (!ids.length) {
  console.error('用法：node grsai-watch.mjs <任务id> [更多id...]')
  process.exit(2)
}

const outDir = path.join(process.cwd(), 'dl')
mkdirSync(outDir, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function query(id) {
  const res = await fetch(BASE + '/v1/api/result?id=' + encodeURIComponent(id), {
    headers: { Authorization: 'Bearer ' + key },
  })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch { /* 非 JSON */ }
  return { ok: res.ok, status: res.status, json, text }
}

function urlOf(json) {
  const list = Array.isArray(json?.results) ? json.results : (Array.isArray(json?.data) ? json.data : [])
  for (const it of list) {
    if (typeof it === 'string' && /^https?:\/\//i.test(it)) return it
    if (it && typeof it.url === 'string' && /^https?:\/\//i.test(it.url)) return it.url
  }
  for (const k of ['url', 'video_url', 'videoUrl']) {
    const v = json?.[k]
    if (typeof v === 'string' && /^https?:\/\//i.test(v)) return v
  }
  return null
}

async function download(id, url) {
  let lastErr = null
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const buf = Buffer.from(await res.arrayBuffer())
      if (!buf.length) throw new Error('空文件')
      const file = path.join(outDir, id + '.mp4')
      writeFileSync(file, buf)
      try { chmodSync(file, 0o644) } catch { /* 权限无所谓 */ }
      return file
    } catch (e) {
      lastErr = e
      if (attempt < 4) await sleep(20000)
    }
  }
  throw new Error('下载失败：' + (lastErr && lastErr.message))
}

async function watch(id) {
  const deadline = Date.now() + TTL_MS
  let last = ''
  for (;;) {
    let r
    try {
      r = await query(id)
    } catch (e) {
      console.error(`[${id}] 查询失败：${e.message}，继续等`)
      r = null
    }
    if (r) {
      const status = String(r.json?.status || '').toLowerCase()
      const url = urlOf(r.json || {})
      if (url) {
        const file = await download(id, url)
        console.log(JSON.stringify({ ok: true, id, status: status || 'succeeded', url, file }))
        return
      }
      if (!r.ok) {
        if (r.status === 404 || /not found|过期/i.test(r.text || '')) {
          console.log(JSON.stringify({ ok: false, id, error: '查不到该任务（可能已过 2 小时保留期）' }))
          return
        }
        if (r.status !== 429 && r.status < 500) {
          console.log(JSON.stringify({ ok: false, id, error: 'HTTP ' + r.status, body: (r.text || '').slice(0, 300) }))
          return
        }
      }
      if (status === 'failed' || status === 'violation' || status === 'cancelled' || status === 'canceled') {
        console.log(JSON.stringify({ ok: false, id, status, error: r.json?.error || r.json?.message || status }))
        return
      }
      if (status && status !== last) {
        console.error(`[${id}] 状态：${status}`)
        last = status
      }
    }
    if (Date.now() > deadline) {
      console.log(JSON.stringify({ ok: false, id, error: '超过等待上限仍未完成' }))
      return
    }
    await sleep(POLL_MS)
  }
}

for (const id of ids) await watch(id)
