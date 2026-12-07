export const sectionPaths = {
  catalog: '/book',
  management: '/manage',
} as const

export function matchSectionPath(pathname: string) {
  const [, section, id, step, ...rest] = pathname.split('/')
  try {
    if (rest.length) return
    const root = `/${decodeURIComponent(section)}`
    if (id === undefined) {
      if (root === '/manage' || root === '/book' || root === '/') return { root }
    } else if (root === '/book' && id && (step === undefined || decodeURIComponent(step) === 'confirm')) {
      return { root, id: decodeURIComponent(id), confirm: step !== undefined }
    }
  } catch {
    // Некорректная последовательность % не обозначает публичный раздел.
    return undefined
  }
}

export function timePath(id: string) {
  return `/book/${encodeURIComponent(id)}`
}
