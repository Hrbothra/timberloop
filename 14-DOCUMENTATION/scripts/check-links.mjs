#!/usr/bin/env node
/**
 * Check every project Markdown link.
 *
 * Scans tracked .md files (excluding installed agent skills, the archive, and
 * scratch folders), validates relative file targets and heading anchors, and
 * optionally checks external URLs.
 *
 * Usage:
 *   node 14-DOCUMENTATION/scripts/check-links.mjs
 *   node 14-DOCUMENTATION/scripts/check-links.mjs --external
 *   node 14-DOCUMENTATION/scripts/check-links.mjs --json
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const args = new Set(process.argv.slice(2))
const checkExternal = args.has('--external')
const asJson = args.has('--json')

const EXCLUDED = [
  /^(node_modules|\.git|\.agents|qa-tmp|\.qa-run)\//,
  /^16-ARCHIVE\//,
  /^15-RULE-BOOK\/Skills\//,
]

const files = execFileSync('git', ['ls-files', '-z', '*.md'], { cwd: root })
  .toString()
  .split('\0')
  .filter(Boolean)
  .filter((file) => !EXCLUDED.some((re) => re.test(file)))

const markdownLinkRe = /!?\[[^\]]*\]\(\s*(<[^>]*>|[^)\s]+)(?:\s+["'][^"']*["'])?\s*\)/g
const referenceLinkRe = /^\s{0,3}\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))/gm
const htmlLinkRe = /\b(?:href|src)\s*=\s*["']([^"']+)["']/gi
const headingRe = /^\s{1,6}#{1,6}\s+(.+?)\s*#*\s*$/gm
const fenceRe = /(?:```|~~~)[\s\S]*?(?:```|~~~)/g
const inlineCodeRe = /`[^`\n]*`/g
const htmlCommentRe = /<!--[\s\S]*?-->/g

function stripCode(text) {
  return text.replace(htmlCommentRe, '').replace(fenceRe, '').replace(inlineCodeRe, '')
}

function decode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function splitTarget(target) {
  const hashIndex = target.indexOf('#')
  const hash = hashIndex >= 0 ? target.slice(hashIndex) : ''
  const beforeHash = hashIndex >= 0 ? target.slice(0, hashIndex) : target
  const queryIndex = beforeHash.indexOf('?')
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex) : ''
  const pathPart = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash
  return { pathPart, query, hash }
}

function githubSlug(text) {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    // GitHub replaces each space with a hyphen; it does not collapse runs.
    .replace(/\s/g, '-')
}

const anchorCache = new Map()

function anchorsFor(file) {
  if (anchorCache.has(file)) return anchorCache.get(file)
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    anchorCache.set(file, new Set())
    return anchorCache.get(file)
  }
  const anchors = new Set()
  const seen = new Map()
  headingRe.lastIndex = 0
  let match
  while ((match = headingRe.exec(text.replace(fenceRe, '').replace(htmlCommentRe, '')))) {
    const base = githubSlug(match[1])
    if (!base) continue
    const count = seen.get(base) || 0
    seen.set(base, count + 1)
    anchors.add(count === 0 ? base : `${base}-${count}`)
  }
  anchorCache.set(file, anchors)
  return anchors
}

function fileTarget(sourceFile, pathPart) {
  if (!pathPart) return null
  const decoded = decode(pathPart)
  const absolute = decoded.startsWith('/')
    ? path.join(root, decoded.slice(1))
    : path.resolve(path.dirname(path.join(root, sourceFile)), decoded)
  return { absolute, absolutePath: decoded.startsWith('/') }
}

const links = []
const external = new Map()
let malformed = 0

for (const file of files) {
  const source = readFileSync(path.join(root, file), 'utf8')
  const text = stripCode(source)
  const targets = []
  for (const re of [markdownLinkRe, htmlLinkRe]) {
    re.lastIndex = 0
    let match
    while ((match = re.exec(text))) {
      const value = match[1] ?? match[2]
      if (value) targets.push(value)
    }
  }
  referenceLinkRe.lastIndex = 0
  let ref
  while ((ref = referenceLinkRe.exec(text))) {
    const value = ref[1] ?? ref[2]
    if (value) targets.push(value)
  }

  for (let target of targets) {
    target = target.trim()
    if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1)
    if (!target) {
      malformed++
      continue
    }
    if (/^(https?:|mailto:|tel:|data:|javascript:|ftp:|\/\/)/i.test(target)) {
      const url = target.replace(/#.*$/, '')
      external.set(url, (external.get(url) || 0) + 1)
      continue
    }
    if (/[{}$]/.test(target)) continue

    const { pathPart, query, hash } = splitTarget(target)
    if (!pathPart) {
      links.push({ file, target, kind: 'anchor', anchor: hash.slice(1) })
      continue
    }

    const resolved = fileTarget(file, pathPart)
    if (!resolved) {
      malformed++
      continue
    }
    links.push({
      file,
      target,
      kind: 'file',
      absolute: resolved.absolute,
      query,
      anchor: hash.slice(1),
    })
  }
}

const broken = []
for (const link of links) {
  if (link.kind === 'anchor') {
    if (link.anchor && !anchorsFor(path.join(root, link.file)).has(link.anchor)) {
      broken.push({ ...link, reason: 'missing heading anchor' })
    }
    continue
  }
  if (!existsSync(link.absolute)) {
    broken.push({ ...link, reason: 'missing file' })
    continue
  }
  if (
    link.anchor &&
    link.absolute.endsWith('.md') &&
    statSync(link.absolute).isFile() &&
    !anchorsFor(link.absolute).has(link.anchor)
  ) {
    broken.push({ ...link, reason: 'missing heading anchor' })
  }
}

async function checkExternalUrl(url) {
  try {
    const signal = AbortSignal.timeout(10_000)
    let response = await fetch(url, { method: 'HEAD', redirect: 'follow', signal })
    if (response.status === 405 || response.status === 501) {
      response = await fetch(url, { method: 'GET', redirect: 'follow', signal })
    }
    return { url, status: response.status, ok: response.ok }
  } catch (error) {
    return { url, status: null, ok: false, error: String(error?.message || error) }
  }
}

let externalResults = []
if (checkExternal) {
  externalResults = await Promise.all([...external.keys()].map(checkExternalUrl))
}

const externalBroken = externalResults.filter((result) => !result.ok)
const failed = broken.length + externalBroken.length

if (asJson) {
  console.log(JSON.stringify({
    markdownFiles: files.length,
    internalLinks: links.filter((link) => link.kind === 'file').length,
    anchorLinks: links.filter((link) => link.kind === 'anchor').length,
    externalLinks: external.size,
    externalChecked: checkExternal,
    malformedTargets: malformed,
    brokenCount: broken.length,
    externalBrokenCount: externalBroken.length,
    broken,
    externalBroken,
  }, null, 2))
} else {
  for (const link of broken) {
    console.log(`BROKEN  ${link.file} -> ${link.target} (${link.reason})`)
  }
  for (const result of externalBroken) {
    const status = result.status ?? 'network error'
    console.log(`BROKEN  ${result.url} -> ${status}${result.error ? ` (${result.error})` : ''}`)
  }
  console.log('')
  console.log(`Files: ${files.length} | internal links: ${links.filter((link) => link.kind === 'file').length} | anchors: ${links.filter((link) => link.kind === 'anchor').length}`)
  console.log(`External: ${external.size}${checkExternal ? ` checked, ${externalBroken.length} broken` : ' (not checked; pass --external)'}`)
  console.log(`Broken: ${failed}`)
}

if (failed > 0) process.exit(1)
