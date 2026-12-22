let repositoryRoot: string | null = null

export const setRepositoryRoot = (root: string | null): void => {
  repositoryRoot = root
}

export const getCurrentRepositoryRoot = (): string | null => {
  return repositoryRoot
}