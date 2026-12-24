import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, hash = "") {
  await page.goto(`/${hash}`);
  await expect(page.locator(".character-banner h2")).toHaveText("Budrik");
}
const defense = (page: Page) =>
  page.locator(".defense-card summary strong").first();

test("ajusta um valor pela ficha, desfaz pelo aviso e volta ao calculado", async ({
  page,
}) => {
  await open(page);
  await expect(defense(page)).toHaveText("16");
  await page.locator(".defense-card summary").click();
  await page.getByRole("button", { name: "Ajustar valor" }).click();
  await page.getByRole("spinbutton", { name: "Defesa" }).fill("21");
  await page.getByRole("button", { name: "Salvar valor" }).click();
  await expect(defense(page)).toHaveText("21");
  await expect(page.locator(".toast")).toContainText("Defesa 16 → 21");
  await page.locator(".toast").getByText("Desfazer").click();
  await expect(defense(page)).toHaveText("16");

  await page.getByRole("button", { name: "Editar ficha", exact: true }).click();
  await page.getByRole("button", { name: "Aumentar Defesa" }).click();
  await page.getByRole("button", { name: "Aumentar Luta" }).click();
  await page.getByRole("button", { name: "Restaurar Luta" }).click();
  // No reason or authorization is demanded.
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(defense(page)).toHaveText("17");
  await page.reload();
  await expect(defense(page)).toHaveText("17");
});

test("cria um poder próprio com bônus, usa e remove", async ({ page }) => {
  await open(page, "#powers");
  await page.getByRole("button", { name: "Criar poder personalizado" }).click();
  await page.getByLabel("Nome", { exact: true }).fill("Bênção da Forja");
  await page.getByLabel(/Custo em PM/).fill("2");
  await page.getByRole("button", { name: "Adicionar bônus" }).click();
  await page.getByRole("button", { name: "Salvar poder" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".vital.defense b")).toHaveText("17");
  const row = page.locator(".repertoire-row", { hasText: "Bênção da Forja" });
  await row.getByRole("button", { name: "Usar" }).click();
  await page.getByRole("button", { name: "Usar · 2 PM" }).click();
  await expect(page.locator(".vital.mp b")).toHaveText("10");
  await row
    .getByRole("button", { name: "Bênção da Forja", exact: true })
    .click();
  await page.getByRole("button", { name: "Remover da ficha" }).click();
  await expect(row).toHaveCount(0);
  await expect(page.locator(".vital.defense b")).toHaveText("16");
});

test("adiciona um poder do livro em um toque e separa os passivos", async ({
  page,
}) => {
  await open(page, "#powers");
  await page.getByRole("button", { name: /Biblioteca de Poderes/ }).click();
  await page.getByPlaceholder("Pesquisar poderes…").fill("Sortudo");
  await page.getByRole("button", { name: "Sortudo", exact: true }).click();
  await page
    .getByRole("button", { name: "Adicionar à ficha", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Aprendido no nível 6");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Meus Poderes/ }).click();
  await page.getByPlaceholder("Pesquisar poderes…").fill("");
  await page.getByRole("button", { name: /^Para usar/ }).click();
  await expect(
    page.getByRole("button", { name: "Fúria", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Instinto Selvagem", exact: true }),
  ).toHaveCount(0);
});

test("a trilha mostra o próximo nível e permite voltar um nível", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Ver evolução" }).click();
  const trail = page.getByRole("dialog", { name: "Evolução" });
  await expect(
    trail.getByRole("region", { name: "Próximos níveis" }),
  ).toContainText("Bárbaro 7");
  await trail.getByRole("button", { name: "Voltar ao nível 5" }).click();
  await expect(trail).toContainText("Bárbaro 6");
  await trail
    .getByRole("button", { name: "Fechar", exact: true })
    .last()
    .click();
  await expect(page.locator(".level-seal strong")).toHaveText("5");
  await page.locator(".toast").getByText("Desfazer").click();
  await expect(page.locator(".level-seal strong")).toHaveText("6");
});

test("evolui mesmo com pendências, por decisão de quem joga", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Evoluir", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Etapas da evolução" })
    .getByRole("button", { name: "Revisão" })
    .click();
  await page.getByRole("button", { name: "Evoluir mesmo assim" }).click();
  await page.getByRole("button", { name: "Confirmar evolução" }).click();
  await expect(page.locator(".level-seal strong")).toHaveText("7");
});

test("inventário: quantidade, cópia, remoção e moedas sem justificativa", async ({
  page,
}) => {
  await open(page, "#inventory");
  const axes = page.locator('[data-item-name="Machado de guerra"]');
  await axes.click();
  await page.getByRole("button", { name: "Aumentar quantidade" }).click();
  await expect(page.locator(".inv-quantity output")).toHaveText("2");
  await page.getByRole("button", { name: "Duplicar" }).click();
  await expect(axes).toHaveCount(2);
  await page.getByRole("button", { name: "Remover", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(axes).toHaveCount(1);
  await page.locator(".inv-purse").click();
  await page.getByLabel("Ganhar ou gastar (T$)").fill("50");
  await page.getByRole("button", { name: "Ganhar", exact: true }).click();
  await page.getByRole("button", { name: "Salvar moedas" }).click();
  await expect(page.locator(".inv-purse strong")).toHaveText("T$ 348");
});
