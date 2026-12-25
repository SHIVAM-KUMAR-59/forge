import path from 'node:path'

const extractRelativeImports = (content: string): string[] => {
  const importPattern =
    /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]|import\(['"](\.[^'"]+)['"]\)/g

  const imports: string[] = []

  for (const match of content.matchAll(importPattern)) {
    const importPath = match[1] ?? match[2]

    if (importPath) {
      imports.push(importPath)
    }
  }

  return [...new Set(imports)]
}

export const resolveDependencies = (
  importerPath: string,
  content: string,
  candidatePaths: string[],
): string[] => {
  const availablePaths = new Set(
    candidatePaths.map((filePath) =>
      filePath.replace(/\\/g, '/'),
    ),
  )

  const imports = extractRelativeImports(content)
  const dependencies = new Set<string>()

  for (const importPath of imports) {
    const resolvedPath = path.posix.normalize(
      path.posix.join(
        path.posix.dirname(importerPath),
        importPath,
      ),
    )

    const extension = path.posix.extname(resolvedPath)

    const candidates = extension
      ? extension === '.js'
        ? [
            resolvedPath.replace(/\.js$/, '.ts'),
            resolvedPath.replace(/\.js$/, '.tsx'),
            resolvedPath,
          ]
        : [resolvedPath]
      : [
          `${resolvedPath}.ts`,
          `${resolvedPath}.tsx`,
          `${resolvedPath}.js`,
          `${resolvedPath}/index.ts`,
          `${resolvedPath}/index.tsx`,
          `${resolvedPath}/index.js`,
        ]

    const match = candidates.find((candidate) =>
      availablePaths.has(candidate),
    )

    if (match) {
      dependencies.add(match)
    }
  }

  return [...dependencies]
}
