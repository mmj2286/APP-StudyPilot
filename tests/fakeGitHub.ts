import { gitBlobSha } from '../src/sync/canonical'
import type { FileChange, Head, RemoteStore, TreeEntry } from '../src/sync/github'

/** GitHub em memória: commits imutáveis, branch com avanço só "fast-forward". */
export class FakeGitHub implements RemoteStore {
  blobs = new Map<string, string>()
  commits = new Map<string, { tree: Map<string, string> }>()
  head = 'c0'
  n = 0
  /** Se definido, roda uma vez antes do próximo PATCH da branch (simula outro aparelho). */
  beforeNextRef: (() => Promise<void>) | null = null

  constructor() {
    this.commits.set('c0', { tree: new Map([['README.md', 'readme']]) })
  }
  async checkAccess() {
    return { ok: true as const, private: true }
  }
  async getHead(): Promise<Head> {
    return { commitSha: this.head, treeSha: this.head }
  }
  async listFiles(treeSha: string): Promise<TreeEntry[]> {
    return [...this.commits.get(treeSha)!.tree].map(([path, sha]) => ({ path, sha }))
  }
  async readBlob(sha: string) {
    return this.blobs.get(sha)!
  }
  async commit(base: Head, changes: FileChange[]): Promise<Head | 'conflict'> {
    const tree = new Map(this.commits.get(base.treeSha)!.tree)
    for (const c of changes) {
      if (c.content === null) tree.delete(c.path)
      else {
        const sha = await gitBlobSha(c.content)
        this.blobs.set(sha, c.content)
        tree.set(c.path, sha)
      }
    }
    const id = `c${++this.n}`
    this.commits.set(id, { tree })
    if (this.beforeNextRef) {
      const f = this.beforeNextRef
      this.beforeNextRef = null
      await f()
    }
    if (this.head !== base.commitSha) return 'conflict'
    this.head = id
    return { commitSha: id, treeSha: id }
  }
  files() {
    return [...this.commits.get(this.head)!.tree.keys()].filter((p) => p.startsWith('sync/')).sort()
  }
}
