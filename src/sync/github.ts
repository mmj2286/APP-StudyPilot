/** Cliente mínimo da API Git do GitHub (repositório privado de dados do usuário). */
export type TreeEntry = { path: string; sha: string }
export type Head = { commitSha: string; treeSha: string }
export type FileChange = { path: string; content: string | null } // null = apagar

export interface RemoteStore {
  getHead(): Promise<Head>
  listFiles(treeSha: string): Promise<TreeEntry[]>
  readBlob(sha: string): Promise<string>
  /** Cria um commit com as mudanças. Retorna 'conflict' se outro aparelho gravou antes. */
  commit(base: Head, changes: FileChange[], message: string): Promise<Head | 'conflict'>
  checkAccess(): Promise<{ ok: true; private: boolean } | { ok: false; error: string }>
}

export type GitHubConfig = { owner: string; repo: string; branch: string; token: string }

export class GitHubStore implements RemoteStore {
  constructor(private cfg: GitHubConfig) {}

  private async api<T>(path: string, init: RequestInit = {}): Promise<{ status: number; data: T }> {
    let res: Response
    try {
      res = await fetch(`https://api.github.com/repos/${this.cfg.owner}/${this.cfg.repo}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.cfg.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    })
    } catch {
      throw new Error('Sem conexão com o GitHub. Seus dados continuam salvos neste aparelho; tento de novo depois.')
    }
    const data = res.status === 204 ? (null as T) : ((await res.json().catch(() => null)) as T)
    return { status: res.status, data }
  }

  private fail(status: number, what: string): never {
    const msg =
      status === 401 ? 'Chave de acesso inválida ou expirada.'
      : status === 403 ? 'A chave não tem permissão (Contents: Read and write) neste repositório.'
      : status === 404 ? 'Repositório não encontrado (confira usuário, nome e permissão da chave).'
      : status === 409 ? 'O repositório está vazio: crie-o com "Add a README file".'
      : `Erro do GitHub (${status}) ao ${what}.`
    throw new Error(msg)
  }

  async checkAccess() {
    try {
      const r = await this.api<{ private: boolean; permissions?: { push?: boolean } }>('')
      if (r.status !== 200) this.fail(r.status, 'acessar o repositório')
      await this.getHead()
      return { ok: true as const, private: r.data.private }
    } catch (e) {
      return { ok: false as const, error: (e as Error).message }
    }
  }

  async getHead(): Promise<Head> {
    const ref = await this.api<{ object: { sha: string } }>(`/git/ref/heads/${this.cfg.branch}`)
    if (ref.status !== 200) this.fail(ref.status, 'ler a branch')
    const commit = await this.api<{ tree: { sha: string } }>(`/git/commits/${ref.data.object.sha}`)
    if (commit.status !== 200) this.fail(commit.status, 'ler o commit')
    return { commitSha: ref.data.object.sha, treeSha: commit.data.tree.sha }
  }

  async listFiles(treeSha: string): Promise<TreeEntry[]> {
    const r = await this.api<{ tree: { path: string; sha: string; type: string }[] }>(`/git/trees/${treeSha}?recursive=1`)
    if (r.status !== 200) this.fail(r.status, 'listar os arquivos')
    return r.data.tree.filter((e) => e.type === 'blob').map(({ path, sha }) => ({ path, sha }))
  }

  async readBlob(sha: string): Promise<string> {
    const r = await this.api<{ content: string; encoding: string }>(`/git/blobs/${sha}`)
    if (r.status !== 200) this.fail(r.status, 'ler um arquivo')
    const { base64ToUtf8 } = await import('./canonical')
    return base64ToUtf8(r.data.content)
  }

  async commit(base: Head, changes: FileChange[], message: string): Promise<Head | 'conflict'> {
    const tree = await this.api<{ sha: string }>('/git/trees', {
      method: 'POST',
      body: JSON.stringify({
        base_tree: base.treeSha,
        tree: changes.map((c) => ({ path: c.path, mode: '100644', type: 'blob', ...(c.content === null ? { sha: null } : { content: c.content }) })),
      }),
    })
    if (tree.status !== 201) this.fail(tree.status, 'preparar as mudanças')
    const commit = await this.api<{ sha: string }>('/git/commits', {
      method: 'POST',
      body: JSON.stringify({ message, tree: tree.data.sha, parents: [base.commitSha] }),
    })
    if (commit.status !== 201) this.fail(commit.status, 'gravar as mudanças')
    const ref = await this.api(`/git/refs/heads/${this.cfg.branch}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.data.sha, force: false }) })
    if (ref.status === 422 || ref.status === 409) return 'conflict'
    if (ref.status !== 200) this.fail(ref.status, 'atualizar a branch')
    return { commitSha: commit.data.sha, treeSha: tree.data.sha }
  }
}
