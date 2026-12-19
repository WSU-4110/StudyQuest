const NAV = ':where(.sq-nav-shell, .sq-nav-shell *)'
const NAV_ONLY = /^(sq-nav|nav-notif)/
const SHARED = new Set([
  'pixel-btn',
  'pixel-btn--ghost',
  'pixel-btn--gold',
  'pixel-btn--icon',
  'pixel-progress',
  'px-round',
  'px-round--drop',
  'px-round--raise',
  'pixel-art',
  'sr-only',
  'active',
])
const WRAPPERS = new Set(['app-shell'])

function subjectStart(selector) {
  let depth = 0
  let start = 0
  for (let i = 0; i < selector.length; i += 1) {
    const char = selector[i]
    if (char === '(' || char === '[') depth += 1
    else if (char === ')' || char === ']') depth -= 1
    else if (depth === 0 && /[\s>+~]/.test(char)) start = i + 1
  }
  return start
}

function outerClasses(text) {
  let depth = 0
  let outer = ''
  for (const char of text) {
    if (char === '(' || char === '[') depth += 1
    else if (char === ')' || char === ']') depth -= 1
    else if (depth === 0) outer += char
  }
  return [...outer.matchAll(/\.([\w-]+)/g)].map((match) => match[1])
}

const toNav = (selector) => selector.replaceAll('[data-frame', '[data-nav')

function split(selector) {
  const text = selector.trim()
  if (!text.includes('[data-frame')) return { page: [text], nav: [], vars: [] }

  const wrapped = text.match(/^:where\(([\s\S]*)\)$/)
  if (wrapped && !wrapped[1].includes(',')) {
    const inner = split(wrapped[1])
    const wrap = (item) => `:where(${item})`
    return { page: inner.page.map(wrap), nav: inner.nav.map(wrap), vars: [] }
  }

  const start = subjectStart(text)
  const head = text.slice(0, start)
  const subject = text.slice(start)

  if (subject.startsWith('html') || subject.includes('[data-frame')) {
    return {
      page: [text],
      nav: [],
      vars: subject.includes('::') ? [] : [text],
    }
  }

  const pseudoAt = subject.indexOf('::')
  const base = pseudoAt < 0 ? subject : subject.slice(0, pseudoAt)
  const pseudo = pseudoAt < 0 ? '' : subject.slice(pseudoAt)
  const subjectClasses = outerClasses(base)
  const headClasses = outerClasses(head)

  if ([...subjectClasses, ...headClasses].some((name) => NAV_ONLY.test(name))) {
    return { page: [], nav: [toNav(text)], vars: [] }
  }
  if (
    subjectClasses.some((name) => !SHARED.has(name)) ||
    headClasses.some((name) => !SHARED.has(name) && !WRAPPERS.has(name))
  ) {
    return { page: [text], nav: [], vars: [] }
  }
  return {
    page: [`${head}${base}:not(${NAV})${pseudo}`],
    nav: [toNav(`${head}${base}${NAV}${pseudo}`)],
    vars: [],
  }
}

function keepCustomProperties(rule) {
  rule.each((node) => {
    if (node.type !== 'decl' || !node.prop.startsWith('--')) node.remove()
  })
  return rule.nodes.length > 0
}

export default function navTheme() {
  return {
    postcssPlugin: 'studyquest-nav-theme',
    Once(root) {
      root.walkRules((rule) => {
        if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return

        if (rule.selectors.some((selector) => selector.trim() === ':root')) {
          const base = rule.clone({ selector: '.sq-nav-shell' })
          if (keepCustomProperties(base)) rule.after(base)
          return
        }

        if (!rule.selector.includes('[data-frame')) return

        const parts = rule.selectors.map(split)
        const page = parts.flatMap((part) => part.page)
        const nav = parts.flatMap((part) => part.nav)
        const vars = parts.flatMap((part) => part.vars)

        if (vars.length > 0) {
          const own = rule.clone({
            selector: vars.map((item) => `${toNav(item)} .sq-nav-shell`).join(',\n'),
          })
          if (keepCustomProperties(own)) {
            const reset = own.clone({
              selector: vars
                .map((item) => `:where(${item}:not(${toNav(item).replace(/^html/, '')})) :where(.sq-nav-shell)`)
                .join(',\n'),
            })
            reset.each((node) => {
              node.value = 'initial'
            })
            rule.after(own)
            rule.after(reset)
          }
        }
        if (nav.length > 0) rule.after(rule.clone({ selector: nav.join(',\n') }))
        if (page.length > 0) rule.selector = page.join(',\n')
        else rule.remove()
      })
    },
  }
}
