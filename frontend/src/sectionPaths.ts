export const sectionPaths = {
  catalog: '/book',
  management: '/manage',
} as const

export function matchSectionPath(pathname: string) {
  try {
    const decoded = decodeURI(pathname)
    return Object.values(sectionPaths).find(path => path === decoded)
  } catch {
    // Некорректная последовательность % не обозначает публичный раздел.
    return undefined
  }
}
