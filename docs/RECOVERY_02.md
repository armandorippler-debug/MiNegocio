# Recuperação da Fase 02 — etapas 02.1 e 02.2

28/12/2026 · Branch recovery/phase-02 · Base 7b63bad · Código a93b7ad

**A Fase 02 permanece aberta.** Aguardar auditoria independente antes de 02.3. O [relatório original](TECHNICAL_AUDIT.md) foi transferido integralmente e conferido byte a byte. Os resultados abaixo são de desenvolvimento e testes com dados fictícios.

## Causas e correções

- O cliente fazia login a partir do e-mail e produzia uma identidade que a API aceitava. Agora POST /api/auth/login valida credenciais fictícias no servidor com esquema estrito. A API emite uma sessão opaca aleatória de 32 bytes, com duração de uma hora. GET /api/auth/session revalida a identidade e POST /api/auth/logout revoga a sessão. A sessão da aba substitui a identidade persistida no localStorage.
- A seleção da empresa era parcialmente controlada pelo cliente e as mutações procuravam apenas pelo ID. O servidor rejeita x-company-id e deriva o vínculo do repositório. A camada de dados aplica o escopo a cada operação. Esquemas Zod limitam os campos de entrada. Referências de funcionários, funções, clientes e categorias são resolvidas no mesmo escopo.
- O login descartava as permissões e a API exigia chaves ausentes. O catálogo compartilhado agora define o tipo Permission. Cada requisição recalcula os direitos. As rotas, menus e indicadores usam direitos efetivos. O cliente atualiza a sessão ao restaurar, recuperar foco ou após um minuto.
- A demonstração carregava fora do desenvolvimento. Os servidores de aplicação escutam no loopback. A API aceita apenas hosts locais e restringe as origens do navegador. O login de produção permanece fechado. Nenhum serviço externo foi conectado.

## Evidências

| Verificação | Antes das correções | Resultado final |
|---|---|---|
| Vitest do cliente | 23/23 na auditoria | 23/23 |
| HTTP em test | 1/16 | 23/23 |
| HTTP em production | 1/3 | 3/3 |
| TypeScript do cliente e servidor | Passou na auditoria | Ambos passaram |
| Vite de produção | Passou | 64 módulos, JS 294,50 kB, gzip 90,41 kB |
| Chrome local | Sem medição anterior | 11 contas e quatro níveis de acesso |

A primeira execução usou a aplicação Express original com o listener separado e imports explícitos para executar TypeScript no Node. A identidade falsa recebeu HTTP 200 em vez de 401. A rota de login não existia, portanto vários casos pararam na preparação da sessão. As 17 falhas iniciais não representam 17 falhas independentes de isolamento. Sete casos foram acrescentados depois. Os três testes em produção incluem duas verificações repetidas intencionalmente em outro ambiente.

O teste HTTP usa fetch contra Express em porta temporária de 127.0.0.1. As funções de preparação de credenciais usam apenas os fixtures. A suíte compara a leitura original pela empresa BR antes e depois de cada tentativa pela empresa PY em usuários, funcionários, funções, empresas, produtos, categorias, clientes, pedidos e orçamentos. O registro estrangeiro fica fora da listagem e a consulta e a edição retornam 404. A exclusão também retorna 404. Para empresas, pedidos e orçamentos não existe rota DELETE, portanto esse resultado só demonstra ausência da operação. Os testes conferem adicionalmente cabeçalho de empresa recusado, alteração de campos protegidos, associação indevida de função, suspensão e reativação.

| Operação | Evidência observada |
|---|---|
| Login e sessão | Login válido 200, senha incorreta 401, papel extra 400, sessão alterada ou revogada 401, origem externa 403, login de produção 403 |
| Leitura administrativa | Comprador e superadministrador recebem 403 nos recursos privados. A plataforma lista empresas. Gerente consulta configurações sem receber dados do plano |
| Criação | Gerente cria categoria com 201. A empresa não cria empresa. A plataforma cria cadastro com 201. Referência estrangeira de categoria recebe 403 |
| Edição | Gerente edita categoria com 200. Vendedor recebe 403 e o registro permanece igual. Orçamento alheio sem direito de consulta de terceiros recebe 404 |
| Exclusão | Vendedor recebe 403 ao excluir produto, sem mudança. Administrador exclui produto próprio com 200 e consulta posterior recebe 404 |
| Delegação | A empresa não concede direitos exclusivos da plataforma. Atribuir função local permite a consulta de categorias e remover o direito volta a produzir 403 na mesma sessão |
| Estado | Desativar funcionário e suspender empresa revogam sessões. Reativar não restaura o identificador antigo. A outra empresa conserva acesso |

O Chrome sem janela usou perfil temporário, formulário manual com senha incorreta e correta, seletor de demonstração, navegação direta, recarga, menu de usuários, linhas da listagem para administradores, cartões de vendedor, estoquista e administradores, logout e recuperação inválida. O preview de produção não exibiu o formulário. A busca por ID, e-mail e senha das 11 contas em JS, HTML, JSON e mapas presentes em client/dist não encontrou correspondências.

## Reprodução

Com as dependências locais instaladas e as portas 3000, 4000 e 4173 livres, executar em ordem. Node usado 22.14.0. A opção de remoção de tipos emite aviso experimental. O carregador tsx instalado falhou neste ambiente ao consultar os.userInfo. Os scripts usam o suporte nativo do Node para os arquivos TypeScript e mantêm tsc separado.

~~~powershell
Set-Location 'C:\Loja Virtual\MiNegocio\client'
npm.cmd test
npm.cmd run lint
npm.cmd run build
Set-Location ../server
npm.cmd test
npm.cmd run build
node --experimental-strip-types test/browser.mjs
~~~

O navegador usa o Chrome do Windows ou o executável informado em CHROME_PATH. Problemas intermediários de tipagem de parâmetros Express e da lista somente leitura de contas foram corrigidos antes da execução final.

## Riscos e limites

- Credenciais fictícias são conhecidas em desenvolvimento. Dados e sessões ficam em memória. A sessão de demonstração usa sessionStorage, acessível ao JavaScript da aba. O servidor deve continuar restrito à máquina local. Não há provedor real, persistência, proteção de produção ou distribuição de sessões entre processos.
- Os testes não cobrem todas as combinações de direitos, expiração após uma hora real, concorrência, todos os navegadores ou auditoria independente. Mudanças de direitos podem demorar até a próxima atualização visual. O servidor aplica a autorização em cada requisição.
- Apenas contas previamente configuradas têm credenciais de demonstração. Os esquemas de escrita aceitam subconjuntos explícitos dos modelos. Pedidos e orçamentos usam registros iniciais sem itens. A criação de empresa não provisiona um administrador. O acesso a gestão de vínculos e funções exige administrador da empresa. Operações comerciais completas, limites de planos, auditoria persistente, formulários pendentes, moeda e dependências continuam em aberto conforme o relatório original.
- Sem alteração de dependências ou lockfiles. A auditoria npm anterior não foi repetida. Sem implantação ou dados reais.

## Arquivos

O commit de código alterou ou criou os 40 arquivos abaixo. A documentação desta revisão abrange README.md, ROADMAP, ARCHITECTURE, DATA_MODEL, PERMISSIONS, IMPLEMENTATION_REPORT, TECHNICAL_AUDIT, o apontador de 28/12 e este relatório.

- client/package.json
- client/src/App.tsx
- client/src/components/auth/ProtectedRoute.tsx
- client/src/contexts/AuthContext.tsx
- client/src/layouts/AdminLayout.tsx
- client/src/layouts/SuperAdminLayout.tsx
- client/src/pages/DashboardPage.tsx
- client/src/pages/LoginPage.tsx
- client/src/pages/SettingsPage.tsx
- client/src/pages/SuperAdminDashboard.tsx
- client/src/services/api.ts
- client/vite.config.ts
- server/package.json
- server/src/dev.ts
- server/src/index.ts
- server/src/middleware/auth.ts
- server/src/middleware/rbac.ts
- server/src/repositories/mockRepository.ts
- server/src/routes/categories.ts
- server/src/routes/companies.ts
- server/src/routes/customers.ts
- server/src/routes/employees.ts
- server/src/routes/orders.ts
- server/src/routes/permissions.ts
- server/src/routes/plans.ts
- server/src/routes/products.ts
- server/src/routes/quotes.ts
- server/src/routes/resource.ts
- server/src/routes/roles.ts
- server/src/routes/subscriptions.ts
- server/src/routes/users.ts
- server/src/start.ts
- server/test/access.test.mjs
- server/test/browser.mjs
- server/test/production.test.mjs
- shared/locales/es.json
- shared/locales/pt-BR.json
- shared/mockData.ts
- shared/permissions.ts
- shared/types.ts

## Revisão interna complementar sobre 916ae80

A implementação permaneceu inalterada. Foram acrescentados quatro testes HTTP em server/test/access.test.mjs. A sessão funcionou até 3.599.999 ms e foi recusada em 3.600.000 ms, com relógio simulado. Duas sessões simultâneas da mesma conta receberam identificadores distintos e o logout de uma preservou a outra.

Nos dois sentidos entre PY e BR, uma alteração de estado de funcionário de outra empresa retornou 404. O cadastro permaneceu íntegro e a sessão do gerente continuou ativa. A consulta de assinatura estrangeira retornou 404 e a tentativa de alteração retornou 403. A empresa titular confirmou o conteúdo original após a recusa.

Na repetição, passaram os 23 testes Vitest, 27 testes HTTP em modo test e 3 em produção simulada. As duas verificações TypeScript e o build Vite passaram. O Chrome validou as 11 contas e o bloqueio do login no preview. O exame dos arquivos de produção não encontrou os identificadores, e-mails e senhas de demonstração procurados.

A revisão foi feita pelo mesmo assistente que implementou a recuperação. O aceite independente continua pendente antes da etapa 02.3.
