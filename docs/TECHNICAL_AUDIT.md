# Auditoria técnica do MiNegocio

28/12/2026 · Revisão 7b63bad · Fases 01 e 02

**Parecer — reabrir a Fase 02.** Manter a aplicação em desenvolvimento local com dados fictícios. A marcação de conclusão em README.md e docs/ROADMAP.md excede as entregas verificadas. A Fase 03 e integrações reais ficaram fora do escopo.

## Método e alcance

Revisão estática de client/src, server/src, shared, configurações, scripts, manifesto de dependências e comparação com AGENTS.md e o roadmap. Execução local de testes, compilação, auditoria npm, conferência das traduções estáticas e cálculos amostrais. Sem teste de intrusão, requisições contra ambientes reais, navegação gráfica, medição de carga ou certificação de acessibilidade. Os riscos de autorização abaixo decorrem do código. Não houve constatação de incidente ou vazamento real.

## P0 — antes de expor a aplicação ou usar dados reais

| Achado | Evidência e efeito | Critério de aceite |
|---|---|---|
| Autenticação simulada permanece ativa | client/src/pages/LoginPage.tsx, linhas 10–36 e 91, restringe o seletor a DEV, mas o formulário comum procura uma conta de demonstração pelo e-mail e ignora a senha. AuthContext.tsx importa as contas e restaura a sessão local. server/src/middleware/auth.ts aceita identidade declarada pelo cliente. server/src/index.ts carrega os dados simulados sem condição de ambiente. | Separar o modo de demonstração nas duas aplicações. Sem provedor configurado fora de desenvolvimento, bloquear o acesso. Em desenvolvimento resolver perfil, vínculo e estado a partir do repositório simulado no servidor. Testar o build de produção sem contas demo. |
| Isolamento incompleto nas operações | Em server/src/routes/users.ts, linhas 24–41, a consulta individual compara empresa, enquanto edição e exclusão usam apenas o ID. O padrão aparece também em produtos, categorias, clientes e nas edições de pedidos e orçamentos. mockRepository.ts mantém um mapa por entidade e mescla todo o corpo da edição. | Exigir a empresa da sessão no repositório para leitura e escrita de registros empresariais. Proteger ID, empresa e campos de sistema. Testar duas empresas com dados fictícios, verificando inclusive que recusas mantêm o registro original intacto. |
| Permissões inconsistentes | LoginPage.tsx cria usuários com permissões vazias e omite permissões da sessão enviada. rbacMiddleware exige correspondência literal. users.ts exige users.write, ausente do catálogo em shared/mockData.ts, que separa criação, edição e desativação. Leituras de usuários e funções não exigem a permissão de consulta. App.tsx passa listas vazias nas rotas administrativas e ProtectedRoute.tsx só filtra listas preenchidas. | Adotar um catálogo único por operação e calcular permissões no servidor. Restringir rotas e menus conforme o perfil. Testar permissões permitidas e recusadas de comprador, funcionário, administrador e superadministrador. Verificar limites de delegação ao editar funções. |

Referência para a revisão dos controles de acesso — [OWASP, Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## P1 — requisitos pendentes para encerrar a Fase 02

1. **Empresas suspensas e limites de plano.** Em server/src/middleware/auth.ts existem companyStatusMiddleware e planLimitsMiddleware, sem uso nas rotas. O segundo consulta módulos e não calcula consumo. Aplicar os controles nas operações correspondentes. Testar suspensão, cancelamento, reativação, módulo desabilitado e limites de usuários, produtos e armazenamento antes, no limite e acima dele.
2. **Validação e integridade.** As rotas usam conversões de tipo TypeScript sobre req.body. Definir esquemas executáveis por operação com campos permitidos, estados válidos, valores inteiros e referências da mesma empresa. Diferenciar recurso ausente de sucesso com valor nulo. Registrar ações relevantes com data UTC, autor e empresa. O repositório de atividade recebe apenas dados iniciais em server/src/index.ts.
3. **Administração da plataforma.** client/src/App.tsx, linhas 77–121, apresenta apenas títulos em planos, assinaturas, domínios, módulos e auditoria. CompaniesPage.tsx tem criação vazia e visualização sem ação. Demonstrar cadastro, edição, suspensão e reativação, atribuição de plano e consulta das mudanças no mock. Distinguir no roadmap as telas reservadas para fases futuras.
4. **Equipe e funções.** UsersPage.tsx e RolesPage.tsx têm ações vazias nas linhas 32 e 65. PermissionsPage.tsx exibe caixas desabilitadas. Não há tela de gestão de funcionários ligada a api.employees. Validar criação, busca, alteração de estado, múltiplas funções e aplicação das permissões após recarregar a tela durante a mesma execução do servidor.
5. **Configuração regional desconectada.** AppContext.tsx começa com empresa nula. SettingsPage.tsx atualiza apenas seu próprio estado e exibe dados de consulta. DashboardPage.tsx usa PYG e es-PY sem empresa. AuthContext.tsx descarta o idioma ao mapear as contas. Carregar a empresa no contexto ao entrar, limpar ao sair e conferir a troca PY/BR no mesmo navegador, incluindo moeda, idioma e fuso. Os indicadores do painel usam valores fixos.
6. **Valores monetários.** Em shared/monetary.ts, multiply(101, 0.5, 'BRL') retornou 50.5, incompatível com centavos inteiros quando a entrada é em centavos. toMinorUnits(1.005, 'BRL') retornou 100. Definir unidade de entrada, tratamento de casas excedentes e regra de arredondamento. Cobrir frações, descontos, totais e limites de inteiro seguro em PYG, BRL e USD. Sem evidência de cobrança real.
7. **Dependências.** Priorizar a revisão dos pacotes abaixo em alterações separadas, conferir compatibilidade e repetir testes, build e auditoria. Não aplicar atualizações forçadas sem revisão.

| npm audit | Crítica | Alta | Moderada | Total |
|---|---:|---:|---:|---:|
| Cliente completo | 2 | 5 | 1 | 8 |
| Cliente sem desenvolvimento | 0 | 5 | 0 | 5 |
| Servidor completo | 0 | 1 | 8 | 9 |
| Servidor sem desenvolvimento | 0 | 1 | 8 | 9 |

O npm classificou Vitest e tinypool como críticos na árvore de desenvolvimento. Os itens altos do cliente incluem firebase, @firebase/firestore, @firebase/firestore-compat, @grpc/grpc-js e zod. No servidor o alto é zod. As linhas sem desenvolvimento são subconjuntos. A contagem inclui dependências indiretas e não comprova que cada pacote esteja no JavaScript entregue ou que haja impacto em execução.

## P2 — experiência e manutenção

- Das 92 chaves literais distintas em chamadas t nos componentes TSX, nav.roles e common.view faltam nos dois idiomas. I18nContext devolve a chave ausente. PermissionsPage imprime rótulos em português de shared/mockData.ts. Traduzir por chave e automatizar a conferência dos usos, inclusive dinâmicos.
- O seletor de tema altera estado, mas index.css depende do atributo data-theme, sem aplicação em src. O menu móvel alterna a classe open sem regra correspondente. Associar os rótulos do login aos campos e dar nome acessível ao botão de menu. Conferir teclado, foco, contraste e telas estreitas em navegador.
- AdminLayout.tsx aponta para rotas como /products e /customers sem correspondência em App.tsx. A rota genérica redireciona à página inicial. Ocultar itens futuros ou sinalizar indisponibilidade. StorePage.tsx mostra dados básicos e cartões estáticos. Delimitar o que falta do perfil e endereços antes de marcar o item do comprador como completo.
- client/src/services/api.ts usa localhost como padrão. server/src/index.ts habilita CORS genérico. Documentar origens por ambiente e limitar a exposição do servidor de demonstração ao ambiente local.

## Verificações reproduzíveis

| Diretório | Comando | Resultado |
|---|---|---|
| client | npm test | 23 de 23 em 4 arquivos |
| client | npm run lint | Passou. Executa somente tsc --noEmit |
| client | npm run build | Vite concluiu, JS de 298,28 kB e 90,84 kB gzip |
| server | npm run build | Passou. Verifica tipos sem emitir artefatos |
| client e server | npm audit e npm audit --omit=dev | Alertas conforme tabela |

Os 13 testes em phase02.test.ts verificam dados simulados. Os outros dez cobrem traduções, moeda e configuração regional. O servidor não possui script de testes. A suíte atual não valida os fluxos de telas, rotas Express, persistência da sessão ou recusas por empresa. A execução auxiliar via tsx encontrou erro local em os.userInfo. Os exemplos monetários foram executados diretamente com Node e esbuild.

## Ordem de retomada

Primeiro criar testes de integração locais para identidade, empresa e permissões. Corrigir os controles P0 em conjunto, pois habilitar escritas antes de garantir isolamento amplia o risco. Em seguida validar planos e regras de dados, concluir fluxos administrativos e executar uma jornada por perfil nas duas empresas. Revisar dependências em paralelo às correções. Atualizar o roadmap com evidências de aceite antes de encerrar a fase.
