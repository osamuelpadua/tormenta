# Tormenta Wiki

Aplicativo em português para fichas de Tormenta20 — Jogo do Ano. React, TypeScript, Vite, Dexie/IndexedDB e PWA. Funciona localmente, sem cadastro, servidor de dados ou serviços externos.

**Estado: implementação em andamento.** O ciclo de criação, sessão, evolução e restauração de backup está disponível e tem testes de navegador. A revisão integral dos PDFs e a automação de todas as regras do plano ainda não estão concluídas. A presença de uma regra na biblioteca não significa que todos os seus efeitos estejam implementados. Consulte [a cobertura e as pendências](docs/LIMITACOES.md).

## Executar no Windows

Use Node.js 22.12 ou superior. O projeto foi validado com Node.js 24.19.

```powershell
npm.cmd ci
npm.cmd run dev
```

Abra o endereço indicado pelo Vite, normalmente `http://127.0.0.1:5173`. Use o servidor local; abrir `index.html` diretamente pelo Explorador não executa o aplicativo TypeScript.

Para a versão de produção, com suporte offline:

```powershell
npm.cmd run build
npm.cmd run preview -- --port 4173
```

Abra `http://127.0.0.1:4173` e aguarde “Aplicativo pronto para uso offline”. Depois desse carregamento, aplicação, catálogo e texto do livro ficam no cache do navegador. A instalação pode ser feita pelo menu do navegador quando disponível. A atualização do aplicativo é anunciada e depende da ação do usuário.

Mantenha o mesmo endereço, protocolo e porta para acessar a mesma base local. `localhost`, `127.0.0.1`, a porta de desenvolvimento e a porta de produção têm armazenamentos separados; use um backup para transferir personagens entre eles.

## Usar

Na primeira visita, o cartão **Leve Tormenta Wiki com você** recomenda instalar o app. **Instalar app** abre a confirmação nativa quando o navegador disponibiliza a instalação; nos demais casos, mostra instruções para o dispositivo. No iPhone/iPad, use Safari → Compartilhar → Adicionar à Tela de Início. **Agora não** é lembrado neste navegador, e a opção continua no menu lateral ou em Ferramentas no celular. O aviso fica oculto ao abrir o app instalado ou após uma instalação confirmada pelo navegador.

O navegador controla a confirmação final e a criação do ícone; o site não instala silenciosamente. O fluxo usa [`beforeinstallprompt`](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event) quando disponível e as [instruções da Apple](https://support.apple.com/en-nz/guide/iphone/iphea86e5236/ios) no iOS. Os testes de instalação simulam os eventos nativos e os dispositivos; a instalação pelo sistema operacional requer conferência no dispositivo real.

Na primeira abertura, o app já mostra **Budrik**, anão bárbaro de nível 6, como personagem de exemplo, com 69/98 PV e 12/18 PM. A ficha pode ser editada normalmente. O exemplo só é adicionado uma vez em uma base sem personagens nem fichas arquivadas; fichas existentes são preservadas, e arquivar Budrik não faz ele reaparecer.

Os dados são físicos por padrão; **Rolar no app** aparece como opção para quem não tem dados à mão, e o histórico registra a diferença. Consulte os bônus na ficha; registrar um teste de perícia é opcional. Ao informar o d20, o app soma os modificadores e compara com a CD, se preenchida. Ataques, efeitos com dados e a criação por rolagem pedem os resultados físicos antes de concluir. Cancelar esse registro preserva a ficha e os recursos. Os dados informados ficam no histórico e nos backups.

1. Crie o personagem pelo assistente. Distribua os atributos, escolha raça, classe, origem, devoção, perícias, poderes, equipamento e magias. A revisão mostra escolhas pendentes e permite registrar exceções autorizadas com motivo. O rascunho fica guardado neste navegador até a ficha ser salva.
2. No Inventário, diferencie itens guardados, carregados, vestidos e empunhados. Armas empunhadas aparecem nos ataques; munição é controlada em unidades.
3. Em Combate, informe a iniciativa e avance início do turno, fim do turno e rodada separadamente. Aplique dano com a prévia, sustente efeitos e informe acontecimentos externos relevantes. Ataque Especial, Golpe Divino e ataques extras são escolhidos na janela de ataque.
4. Use Evoluir para avançar um nível de cada vez, inclusive em outra classe. A comparação mostra os novos máximos; os recursos atuais ficam preservados por padrão. Pendências são avisos: **Evoluir mesmo assim** conclui. **Ver evolução** mostra a trilha do nível 1 ao 20, com o que foi escolhido, o que vem a seguir e a opção de voltar um nível.
5. Em Backups, exporte os personagens com histórico. A importação valida o arquivo e mostra a prévia; identificadores existentes são importados como cópias. O diário permite desfazer a última operação completa, e o aviso de cada operação também traz **Desfazer**.

### Mexer na ficha

A ficha é de quem joga. Toque em um valor (atributo, Defesa, perícia, PV ou PM máximos, deslocamento, carga) e em **Ajustar valor**, ou abra **Editar ficha → Valores** para ver todos juntos. Digite o total desejado: o app guarda a diferença e continua somando níveis e itens. **Fixar** congela a base do valor; a seta de restaurar volta ao calculado. Editar ficha também muda identidade, história, treinamentos, classe de cada nível, ataques e bônus com nome próprio. Diferenças em relação às regras do livro aparecem como aviso e não impedem salvar.

Em **Meus Poderes**, o repertório fica agrupado por origem e separa o que se usa do que está sempre ativo. **Adicionar à ficha** inclui um poder do livro direto da consulta; **Criar poder personalizado** aceita texto, custo em PM e bônus na ficha. Os detalhes de um poder permitem trocar escolhas, nível e origem ou removê-lo. No Inventário, cada item tem quantidade, cópia e remoção à mão.

A lupa no topo (Ctrl+K ou `/`) busca perícias, ataques, magias, poderes, condições, itens e páginas do livro.

Personagens ficam no perfil deste navegador. Limpar os dados do site remove a base local. A recuperação local mantém cópias anteriores às migrações e fichas arquivadas; o arquivo JSON exportado permite restaurar em outro navegador ou dispositivo.

Em Poderes e Magias, alterne entre o repertório do personagem e a biblioteca completa. Combine filtros, consulte detalhes e use **Ver no livro** para abrir a fonte com destaque e zoom. Voltar preserva a pesquisa e a posição da lista. Itens do inventário e outras referências identificadas também permitem consultar sua descrição no PDF.

No celular e em tablets de até 900 px, a barra inferior reúne as cinco áreas da ficha e o botão **Mais**, com atalhos para livro, mapas, histórico e dados. Use os atalhos no início da Ficha para chegar a perícias, ataques, detalhes e anotações. No Inventário, vá direto ao equipamento, à mochila ou aos itens guardados.

## Mapas de campanha

Abra **Mapas** na navegação lateral ou em **Ferramentas → Mapas** no celular. Aethelgard já acompanha o app em 6144 × 4096 pixels, disponível offline após o cache inicial. Explore com scroll, arraste ou pinça; use **Adicionar local** para escolher ícone, categoria, nome e anotações. Os locais podem ser editados, movidos e excluídos. Filtre por categoria, ligue ou desligue os nomes e use a **régua** para medir distâncias e estimar a viagem depois de definir a escala do mapa.

Importe outras imagens para criar mapas independentes. Mapas e imagens ficam neste navegador; a tela **Backups e importação** permite exportar e restaurar o atlas em ZIP. Atualizações preservam os dados existentes e não duplicam Aethelgard. Consulte [os fluxos, limites e arquitetura de Mapas](docs/MAPAS.md).

## Fontes e organização

As fontes são os dois PDFs fornecidos neste projeto. Páginas citadas na interface correspondem à numeração impressa do livro; a página do PDF é seis unidades maior. O leitor abre o **PDF original** com a diagramação, tabelas e ilustrações do livro, navegação por página impressa, texto selecionável, busca e zoom. O botão de porcentagem ajusta a página à largura; no celular, use o zoom e deslize para ler as colunas. A busca abre em um painel recolhível, preserva o termo e destaca os trechos no PDF. Os controles flutuam sobre o leitor e podem ser ocultados. No celular, use dois dedos para ampliar e arraste a página; na largura padrão, um gesto horizontal troca a página. Também é possível abrir o arquivo em outra aba.

O PDF tem aproximadamente 66 MB. Ele e os recursos locais do PDF.js são incluídos no cache após o primeiro carregamento completo, junto do aplicativo; aguarde o aviso de disponibilidade offline. O build precisa do PDF na raiz do projeto. `predev` e `prebuild` copiam as fontes e os decodificadores do PDF.js para `public/pdfjs`, sem servidores externos.

- [Mapa dos campos da ficha](docs/MAPEAMENTO.md)
- [Arquitetura e contratos](docs/ARQUITETURA.md)
- [Responsividade e experiência no celular](docs/RESPONSIVIDADE.md)
- [Identidade visual de fantasia medieval](docs/IDENTIDADE_VISUAL.md)
- [Auditoria do leitor e identidade dos ícones](docs/AUDITORIA_LEITOR.md)
- [Bibliotecas de Poderes e Magias, referências e navegação](docs/BIBLIOTECA.md)
- [Cobertura por fase e limitações](docs/LIMITACOES.md)
- [Proveniência e estado da revisão](docs/REVISAO_FONTES.md)
- [Hashes dos PDFs](docs/sources.json) e [índice de extração](docs/catalog-audit.json)

`src/data` contém catálogo e fontes; `src/domain` contém cálculos e comandos; `src/storage` contém validação, transações e migrações; `src/ui` contém as telas. O catálogo embarcado usa identificadores estáveis, versão da fonte e páginas. A compilação já utiliza os JSONs gerados, portanto não precisa extrair os PDFs novamente.

Para regenerar as fontes, com os PDFs originais presentes:

```powershell
npm.cmd run sources
node scripts/catalog-sources.mjs
node scripts/equipment-sources.mjs
```

Os scripts de extração produzem candidatos a registros. Alterações no extrator exigem revisão dos registros, referências e compatibilidade dos identificadores antes de substituir uma versão distribuída.

`npm.cmd run sources:format` regenera o artefato de auditoria da extração em `src/data/book-layout.json`, usando os itens posicionados de `.cache/pdf/book.json`. Esse passo já faz parte de `npm.cmd run sources`; os valores da tabela são extraídos do PDF, independentemente do catálogo do motor.

## Verificar

```powershell
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

Vitest verifica o motor, regras de combate e magia, integridade das referências, backups, idempotência e migrações. Playwright executa os fluxos em Chromium, incluindo toque emulado e larguras de 320 a 1440 px. Os testes de navegador iniciam o servidor de produção na porta 4173; faça o build antes. Capturas ficam em `.cache/screenshots` e relatórios de falha em `test-results`.

O backup da ficha manuscrita de Budrik está em `src/data/budrik.json` e é embarcado no app para preparar o personagem de exemplo sem depender de uma requisição de rede. `predev` e `prebuild` também o copiam para `public/imports/budrik.json`, pronto para a tela Backups. Ele inclui as leituras provisórias em Anotações, os totais originais dos ataques e os recursos atuais escolhidos: 69/98 PV e 12/18 PM. O script `node scripts/import-budrik.mjs` regenera os dois arquivos a partir da transcrição registrada no projeto.

Validação da reformulação visual: build de produção, 119 testes Vitest e 30 cenários Playwright aprovados. Inclui as cinco áreas em sete larguras, formulários com altura reduzida, criação, sessão, evolução, backups e PDF offline. A regressão da piscada no leitor verifica sumiços, substituições e mudanças de tamanho com barras de rolagem visíveis como no Windows. Os limites da emulação estão em `docs/RESPONSIVIDADE.md`; a revisão integral das regras permanece pendente conforme `docs/LIMITACOES.md`.

O app está publicado em https://tormenta-osamuelpaduas-projects.vercel.app, com deploy automático da branch `main`. As fichas continuam locais ao navegador, sem sincronização em nuvem.
