import { test, expect, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const FIXTURE = fileURLToPath(new URL('./fixtures/backup.json', import.meta.url))

async function restore(page: Page) {
  await page.goto('#/ajustes')
  await page.locator('input[type=file]').setInputFiles(FIXTURE)
  await page.getByRole('button', { name: 'Substituir dados' }).click()
  await expect(page.getByText(/restaurad/i).first()).toBeVisible()
}

test('F-01 primeiro uso: boas-vindas leva aos Ajustes', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Hoje' })).toBeVisible()
  await expect(page.getByText('Bem-vindo! Para começar:')).toBeVisible()
  await page.getByRole('link', { name: 'Ligue a sincronização' }).click()
  await expect(page.getByRole('heading', { name: 'Ajustes e backup' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Testar e ativar' })).toBeVisible()
})

test('F-02 restaurar backup traz biblioteca, plano e resumos', async ({ page }) => {
  await restore(page)
  await page.goto('#/biblioteca')
  await expect(page.getByText('AUTOR – Livro Fictício')).toBeVisible()
  await page.goto('#/plano')
  await expect(page.getByText('Semana 1')).toBeVisible()
})

test('F-03 estudo do dia: blocos, pausa, concluir e abrir o resumo', async ({ page }) => {
  await restore(page)
  await page.goto('./')
  await page.getByRole('button', { name: 'Iniciar estudo de hoje' }).click()
  await expect(page.getByText('Bloco 1 de 4')).toBeVisible()
  await page.getByRole('button', { name: 'Pausar' }).click()
  await page.getByRole('button', { name: 'Retomar' }).click()
  await page.getByRole('button', { name: 'Concluir bloco' }).click()
  await expect(page.getByText('Bloco 2 de 4')).toBeVisible()
  await page.getByRole('link', { name: /Ler: Livro Fictício/ }).click()
  await expect(page.getByRole('heading', { name: 'Livro Fictício' })).toBeVisible()
  await expect(page.getByText('Voltar ao dia')).toBeVisible()
})

test('F-04 revisão de 1 minuto com cartão vencido', async ({ page }) => {
  await restore(page)
  await page.goto('./')
  await page.getByRole('link', { name: 'Revisão de 1 minuto' }).click()
  await expect(page.getByText('Pergunta vencida?')).toBeVisible()
  await page.getByRole('button', { name: /Mostrar resposta/ }).click()
  await page.getByRole('button', { name: /^Bom/ }).click()
  await expect(page.getByRole('heading', { name: 'Sessão concluída' })).toBeVisible()
})

test('F-07 rever a rodada e desfazer a última nota', async ({ page }) => {
  await restore(page)
  await page.goto('./')
  await page.getByRole('link', { name: 'Revisão de 1 minuto' }).click()
  await page.getByRole('button', { name: /Mostrar resposta/ }).click()
  await page.getByRole('button', { name: /^Errei/ }).click()
  await page.getByRole('button', { name: /Anterior|Cartões desta rodada/ }).first().click()
  const sheet = page.getByRole('dialog', { name: 'Cartões desta rodada' })
  await expect(sheet.getByText('Pergunta vencida?').first()).toBeVisible()
  await sheet.getByRole('button', { name: /Desfazer nota/ }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByText('Pergunta vencida?')).toBeVisible()
  await expect(page.getByText(/^0 feitos/)).toBeVisible()
})

test('F-05 validar rascunhos: aprovar e rejeitar', async ({ page }) => {
  await restore(page)
  await page.goto('#/estudar/validar')
  await expect(page.getByText('Rascunho um?')).toBeVisible()
  await page.getByRole('button', { name: /Aprovar/ }).click()
  await expect(page.getByText('Rascunho dois?')).toBeVisible()
  await page.getByRole('button', { name: /Rejeitar/ }).click()
  await expect(page.getByText(/Nenhum rascunho|não tem mais rascunhos/)).toBeVisible()
})

test('F-06 criar cartão a partir de um trecho do resumo', async ({ page }) => {
  await restore(page)
  await page.goto('#/resumo/sum-ficticio')
  await expect(page.locator('[data-section="s02"]')).toContainText('Outra informação')
  await page.evaluate(() => {
    const el = document.querySelector('[data-section="s02"] p')!
    const r = document.createRange()
    r.selectNodeContents(el)
    const s = getSelection()!
    s.removeAllRanges()
    s.addRange(r)
    document.dispatchEvent(new Event('selectionchange'))
  })
  await page.getByRole('button', { name: 'Criar cartão' }).click()
  const front = page.getByLabel('Texto com a lacuna')
  await expect(front).toHaveValue('Outra informação de teste.')
  await front.fill('Outra {{informação}} de teste.')
  await page.getByRole('button', { name: 'Salvar cartão' }).click()
  await page.goto('#/estudar/cartoes')
  await expect(page.getByText('Outra […] de teste.')).toBeVisible()
})

test('F-09 caderno de erros: errar, ver no caderno, anotar e refazer', async ({ page }) => {
  await restore(page)
  await page.goto('./')
  await page.getByRole('link', { name: 'Revisão de 1 minuto' }).click()
  await page.getByRole('button', { name: /Mostrar resposta/ }).click()
  await page.getByRole('button', { name: /^Errei/ }).click()
  await page.goto('#/estudar/erros')
  await expect(page.getByRole('heading', { name: 'Caderno de erros' })).toBeVisible()
  await page.getByRole('button', { name: /Pergunta vencida\?/ }).click()
  await page.getByPlaceholder(/confundi/).fill('li rápido demais')
  await page.getByRole('button', { name: 'Salvar nota' }).click()
  await expect(page.getByText('Salva', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: /Refazer erros de hoje \(1\)/ }).click()
  await expect(page.getByText('Pergunta vencida?')).toBeVisible()
})
