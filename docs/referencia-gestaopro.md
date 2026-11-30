# Referência do GestãoPro

Exploração somente leitura de https://www.gestaopro.app em 30/11/2026. A conta informada para esta tarefa **não autenticou**. O documento separa o que foi visto na tela do que foi lido no JavaScript público do frontend, para não tratar menu de código como campo de formulário.

Nenhuma senha entra neste arquivo. Nenhum formulário foi salvo, nenhuma consulta de IMEI foi disparada e nenhum pagamento ou recarga foi confirmado.

## O que é o sistema e o que esta conta enxerga

O GestãoPro se apresenta como ERP de varejo de celular e moto: estoque por IMEI, PDV, assistência, financeiro, fiscal e CRM. O produto no ar tem três modos de loja no código do frontend: `iphone`, `android` e `motoflow`.

Esta sessão **não entrou no painel**. Nos dois browsers (Cursor e Chrome) o login em `/auth` devolveu `invalid_credentials` (HTTP 400 em `grant_type=password`). Não há sessão em `localStorage` além do rascunho do e-mail e da preferência de tema. Por isso não dá para dizer o nome da loja, o plano contratado, o papel do usuário nem nenhum dado que a conta tenha gravado.

O que esta sessão enxergou de fato:

- site público e login;
- cadastro, até o formulário de conta, sem enviar;
- recuperação de senha, sem enviar;
- consultor de IMEI e o histórico vazio, sem consultar e sem recarregar;
- página de apresentação;
- portão do ambiente demo, sem código;
- redirecionamento para `/auth` ao abrir `/dashboard`, `/admin` e `/planos`.

## Mapa de navegação

### Páginas abertas

| Tela | URL | O que aconteceu |
| --- | --- | --- |
| Home | `/` | Marketing, preços e atalho do consultor de IMEI |
| Login | `/auth` | Credenciais recusadas |
| Cadastro | `/cadastro` | Escolha de plano e formulário de conta |
| Esqueci a senha | `/esqueci-senha` | Formulário de e-mail |
| Consultor de IMEI | `/consulta-imei` | Formulário e histórico vazio |
| Apresentação | `/apresentacao` | Página comercial, planos diferentes dos outros dois lugares |
| Demo | `/demo` | Pede código; diz que os dados são fictícios |
| Painel | `/dashboard` | Redireciona para `/auth` |
| Portal administrativo | `/admin` | Redireciona para `/auth` |
| Planos (rota interna) | `/planos` | Redireciona para `/auth` |

### Menu do painel (não aberto)

O menu abaixo está no bundle público `assets/index-Ci74486u.js`. As telas **não foram abertas**. Não há campos de formulário aqui: só o título que o código colocaria no menu e a URL.

O frontend escolhe o menu assim:

- modo `motoflow`: menu MotoFlow;
- modo `android` com admin, gerente ou lojista: menu Android completo; os demais papéis: menu Android reduzido;
- modo `iphone` com admin: menu admin;
- modo `iphone` com gerente ou lojista: menu gerente/lojista;
- papel `influencer`: só Mídias;
- qualquer outro papel no modo iPhone: menu reduzido (o de vendedor, pelo conteúdo).

Há ainda estas regras no mesmo código, não conferidas na tela:

- o item de topo chamado exatamente "Métricas" sai para admin limitado (`is_limited_admin`);
- no MotoFlow, "Meu desempenho" fica para quem não é admin, gerente nem lojista; "Métricas" fica para esses três, exceto admin limitado;
- o perfil lido pelo cliente tem `role`, `is_limited_admin`, `is_approved`, `is_active` e `allowed_modules`;
- `allowed_modules` é comparado com `all`, `both` ou o modo da loja. `both` não libera MotoFlow;
- papéis citados de forma explícita: `admin`, `lojista`, `influencer`. Gerente entra como flag `isManager`, sem o texto do `role` visível nesse trecho;
- slugs de plano citados no código: `plus`, `silver`, `pro`, `pro_max`, `gold`.

O filtro de URL do menu (`HZ`) está hoje como função que sempre retorna verdadeiro. Não esconde item.

#### iPhone — admin

Topo: Início `/dashboard`, Métricas `/metricas`, Agenda de Clientes `/agenda-clientes`, Recibos Assinados `/recibos-assinados?module=iphone`, Auditoria de Assinaturas `/auditoria-assinaturas`.

- Relatórios: Dashboard Geral `/dashboard`, Performance ao Vivo `/performance`, Fechamento Mensal `/fechamento-mensal`, Relatório Completo `/relatorio-geral`, Geomarketing `/geomarketing`, Financeiro `/financeiro`.
- Vendas: Calculadora de Avaliação `/avaliacoes`, Checklist de Aparelho `/checklist-aparelho`, Nova Venda `/vendas`, Venda de Acessórios `/acessorios`, Nota Fiscal `/notas-fiscais`, Histórico de Vendas `/vendidos`, Vendas Excluídas `/vendas-excluidas?module=iphone`, Reservas `/reservas`, Orçamentos `/orcamentos`, Simulador de Taxa `/simulador-taxa`, Delivery `/delivery`, Compra de Aparelho `/recibo-compra`, Histórico Compras `/recibos?category=recibo_compra`, Clientes `/clientes`.
- Estoque: Consultar `/estoque`, Adicionar Dispositivo `/estoque/novo`, Pedidos de Compra `/pedidos-compra`, Promoções `/promocoes`, Movimentações `/movimentacoes`, Etiquetas `/etiquetas`, Verificar IMEI `/verificar-imei`, Investigação `/estoque/investigacao`.
- Fiscal: Atualizar Empresa - Fiscal `/notas-fiscais?tab=config`, NF-e `/notas-fiscais?tab=vendas`, NF de entrada (upgrade) `/notas-fiscais?tab=entrada`, Capturador - XML Entrada `/notas-fiscais?tab=capturador`, Histórico NFs - Vendas `/notas-fiscais?tab=historico`, TEF `/notas-fiscais?tab=tef`, Relatório de NF `/notas-fiscais?tab=relatorio`, Configurações `/notas-fiscais?tab=parametros`, Recibos de Compra `/recibos?category=recibo_compra`.
- Vendedores: Equipe `/equipe?module=iphone`, Cadastrar Vendedor `/equipe?module=iphone&action=new`, Comissionamento `/comissionamento?module=iphone`, Propostas `/propostas?module=iphone`, Registro de Ponto `/ponto`.
- Ferramentas: Mídias/Marketing `/midias`, CRM/Pipeline `/crm`, Catálogo Online `/catalogo`, Recibos `/recibos`, Documentos `/documentos`, Exportar Dados `/exportar-dados`, API `/api`, Webhooks `/webhooks`, Lojas `/lojas`, Visão Multi-Loja `/visao-lojas`.
- Configurações: Configurações da Loja `/configuracoes-loja`, Maquininhas POS `/maquininhas-pos`, Motoboy `/motoboy`, Funil de Vendas `/funil-vendas`.

O código também tem o atalho "Editar nome da loja", que abre `/configuracoes-loja?editar=nome`, e o botão "Sair" na barra lateral. A rota `/perfil` existe no roteador e não está nesse menu.

#### iPhone — gerente ou lojista

Igual ao admin no topo, em Relatórios, Vendas e Estoque, com estas diferenças: não tem Auditoria de Assinaturas; ganha os grupos abaixo; em Ferramentas não tem CRM/Pipeline, Catálogo Online nem Documentos.

- Ordem de Serviço: Garantias `/garantias`, Assistências `/assistencias`, Quadro de Serviços `/kanban-os`, Estoque de Peças `/estoque-pecas`.
- Financeiro: Visão Geral `/financeiro`, Controle de Caixa `/controle-caixa`, Transferências `/transferencias-bancarias`, Saldo Bancário `/saldo-bancario`, Calendário Financeiro `/calendario-financeiro`.

Fiscal, Vendedores e Configurações repetem o admin, exceto que o fiscal desse menu não lista "Recibos de Compra".

#### iPhone — demais papéis (menu reduzido)

Topo: Início `/dashboard`, Meu desempenho `/meu-desempenho`, Agenda de Clientes `/agenda-clientes`, Recibos Assinados `/recibos-assinados?module=iphone`.

- Vendas: Calculadora de Avaliação, Checklist de Aparelho, Nova Venda, Venda de Acessórios, Minhas Vendas `/vendidos?filtro=minhas`, Todas as Vendas `/vendidos?filtro=todas`, Orçamentos, Simulador de Taxa, Compra de Aparelho, Histórico Compras, Reservas, Funil de Vendas `/funil-vendas`.
- Estoque: Consultar, Promoções, Movimentações.
- Ordem de Serviço: Garantias, Registro de Ponto `/ponto`.
- Ferramentas: Mídias `/midias`, Recibos `/recibos`.

#### Influencer

Só Mídias `/midias`.

#### Android — admin, gerente ou lojista

Topo: Dashboard Android `/android-financeiro?tab=dashboard`, Métricas `/android-financeiro?tab=metricas`, Agenda de Clientes `/agenda-clientes?module=android`, Recibos Assinados `/android-financeiro?tab=recibos&module=android`.

- Vendas & Estoque: Nova Venda `/android-financeiro?tab=vendas&action=nova-venda`, Todas as Vendas `/android-financeiro?tab=vendas`, Vendas Excluídas `/vendas-excluidas?module=android`, Venda de Acessórios `/android-financeiro?tab=acessorios`, Estoque Aparelhos `/android-financeiro?tab=estoque`, Clientes `/android-financeiro?tab=clientes`.
- Financiamento Android: Painel Financeira `/android-financeiro?tab=painel-financeira`, PayJoy `/android-financeiro?tab=payjoy`, Propostas `/android-boleto`, Previsão de pagamento `/android-financeiro?tab=recebimentos`, Pré-Análises `/android-financeiro?tab=pre-analises`, Cadastro Financeiras `/android-financeiro?tab=financeiras`, Pipeline Leads `/android-financeiro?tab=pipeline`.
- Garantias: Garantias Android `/android-financeiro?tab=garantias`.
- Crediário Próprio: Visão geral `/crediario`, Vendas e análises `/crediario?tab=analises`, Cobrança `/crediario?tab=inadimplencia`, Parcelas `/android-financeiro?tab=parcelas`, Financeiro `/crediario?tab=financeiro`, Configurações `/crediario?tab=catalogo`.
- Financeiro: Visão Geral e Despesas apontam as duas para `/android-financeiro?tab=financeiro`, Relatórios `/android-financeiro?tab=relatorios`, Geomarketing `/geomarketing`.
- Fiscal: as mesmas oito entradas de NF-e do menu iPhone.
- Equipe: Vendedores `/android-financeiro?tab=equipe`, Cadastrar Vendedor `/equipe?module=android&action=new`, Comissionamento `/comissionamento?module=android`, Propostas `/propostas?module=android`, Registro de Ponto `/ponto`.
- Configurações: Configurações da Loja `/configuracoes-loja`, Config. Android `/android-financeiro?tab=config`, Lojas `/lojas`, Visão Multi-Loja `/visao-lojas`.

#### Android — demais papéis

Topo: Dashboard Android `/dashboard`, Meu desempenho `/meu-desempenho`, Agenda de Clientes `/agenda-clientes`, Recibos Assinados `/android-financeiro?tab=recibos&module=android`.

- Vendas Android: Nova Venda, Todas as Vendas, Vendas Excluídas, Venda de Acessórios, Propostas Boleto `/android-boleto`, Pipeline `/android-financeiro?tab=pipeline`, Análises de Crédito `/crediario?tab=analises`, Minhas Vendas `/crediario?tab=vendas`.
- Estoque Android: Aparelhos `/android-financeiro?tab=estoque`, Registro de Ponto `/ponto`.

#### MotoFlow

Topo: Painel Moto `/motoflow`, Métricas `/motoflow?tab=metricas`, Meu desempenho `/meu-desempenho`, Agenda de Clientes `/agenda-clientes`, Recibos Assinados `/motoflow?tab=recibos&module=moto`.

- Relatórios Moto: Dashboard Geral `/motoflow`, Performance Equipe `/motoflow?tab=performance`, Relatório Vendas `/motoflow?tab=relatorio-vendas`, Geomarketing `/geomarketing`.
- Vendas: Nova Venda Moto `/motoflow?action=nova-venda`, Vendas Realizadas `/motoflow?tab=vendas`, Vendas Excluídas `/vendas-excluidas?module=moto`, Orçamentos Moto `/motoflow?tab=orcamentos`, Clientes `/motoflow?tab=clientes`.
- Estoque de Motos: Consultar Estoque `/motoflow`, Adicionar Moto `/motoflow?action=add-stock`, Movimentações `/motoflow?tab=movimentacoes`.
- Oficina & Pós-Venda: Ordens de Serviço `/motoflow?tab=oficina`, Garantias/Revisões `/motoflow?tab=garantias`, Estoque de Peças `/motoflow?tab=pecas`.
- Fiscal Moto: NF-e de Moto `/motoflow?tab=fiscal-nfe`, Recibos Assinados `/motoflow?tab=recibos&module=moto`, Config. Impostos `/motoflow?tab=fiscal-config`.
- Financeiro Moto: Fluxo de Caixa `/motoflow?tab=financeiro`, Contas a Pagar `/motoflow?tab=contas-pagar`, Comissões Equipe `/motoflow?tab=comissoes`, Financeiras `/motoflow?tab=financeiras`, Saldo Bancário `/motoflow?tab=bancos`.
- Equipe & Vendedores: Gerenciar Equipe `/motoflow?tab=equipe`, Comissionamento `/comissionamento?module=moto`, Propostas `/propostas?module=moto`, Registro de Ponto `/motoflow?tab=ponto`.
- Ferramentas Moto: Mídias/Marketing `/motoflow?tab=midias`, Catálogo Online `/catalogo?module=motoflow`, Webhooks Moto `/motoflow?tab=webhooks`, Config. MotoFlow `/motoflow?tab=config`.

## Áreas abertas

### Login (`/auth`)

O que o usuário faz: informa e-mail e senha e entra no painel. Também pode voltar à home, criar conta ou pedir recuperação de senha.

Dados do formulário, os dois obrigatórios no HTML:

- Email, placeholder `seu@email.com`.
- Senha. Há um botão sem nome ao lado, no lugar de mostrar ou ocultar a senha.

Texto da tela: "Bem-vindo de volta", "Entrar agora" (vira "Entrando..." enquanto envia), "Conexão segura · Criptografia 256-bit".

A tentativa válida de envio gravou só `auth_login_draft` com o e-mail no `localStorage`. Não gravou sessão. A mensagem na tela na primeira recusa foi "Email ou senha incorretos".

### Home (`/`)

Marketing. Não é o painel da loja. O miolo "Dashboard" é ilustração, com faturamento R$ 124k, 1.482 vendas e uma tabela de exemplo:

- colunas Aparêlho, Preço, IMEI, Status;
- status vistos na ilustração: Disponível, Reservado;
- linhas de exemplo: iPhone 15 Pro e Samsung S24.

Módulos anunciados, sem abrir o sistema: Dashboard, Estoque IMEI, Vendas PDV (trade-in, parcelamento, comissão), Assistência (Kanban, peças, prazo, garantia), CRM & Leads (WhatsApp), Nota Fiscal (NF-e, NFC-e, cupom, SEFAZ), Relatórios (DRE e fluxo de caixa, "mais de 20"), Suporte 24/7, MotoFlow, Android Pro (financiamento, boletos, pré-análise).

Consultor de IMEI, ainda na home: busca de blacklist, furto e roubo; prevenção de fraude; certificado digital. O link real é `/consulta-imei`.

Planos na home, com o botão Anual visível e o botão Mensal sem mudar os números na leitura feita:

- Silver: "plano anual" R$ 101,99/mês e R$ 119,99/mês. Vantagens: controle exclusivo para iPhone; estoque IMEI e SN; vendas com upgrade e termos de garantia; contas a pagar e receber; relatórios e dashboards; OS com Kanban e garantia; fiscal básico (recibos e termos); etiquetas; até 2 acessos; 10 consultas IMEI/CPF grátis por mês; consultas extras pagas por uso.
- Gold: "plano anual" R$ 169,99/mês e R$ 199,99/mês. Além do Silver: iPhone, Android e moto elétrica; NF-e e NFC-e; crediário próprio para Android; usuários ilimitados; IA Blue (pós-venda e aniversários); 30 consultas IMEI/CPF grátis por mês; catálogo online; CRM Phone (WhatsApp e Instagram); app Android e iOS; API; suporte prioritário; consultoria de implantação.

Rodapé: Termos, Privacidade e Contato apontam para `/#`. "Portal administrativo" aponta para `/admin` e cai no login.

### Cadastro (`/cadastro`)

Passo 1, escolha de plano. Gold já vinha selecionado. Não foi enviado.

- Plano Silver, R$ 159/mês. Texto: gestão exclusiva para iPhone; estoque IMEI e SN; vendas com upgrade e garantia; contas a pagar e receber; relatórios e dashboards; OS com Kanban e garantia; módulo fiscal completo (NF-e, NFC-e); etiquetas; até 2 usuários.
- Plano Gold, R$ 349/mês, marcado "Recomendado". Além do Silver: iPhone, Android e moto elétrica; crediário próprio para Android; usuários ilimitados; IA Blue; catálogo online; CRM Phone; app Android e iOS; API; suporte prioritário.

Esses preços não batem com a home nem com `/apresentacao`. Os três lugares estão registrados como foram vistos.

Passo 2, "Crie sua Conta". Mostra "PLANO: PLANO GOLD". Todos os campos estavam `required`:

- Nome completo, placeholder "Seu nome".
- Nome da loja, placeholder "Ex: Mega Cell".
- CNPJ, placeholder `00.000.000/0000-00`.
- WhatsApp da loja, placeholder `(00) 90000-0000`.
- E-mail de acesso, placeholder `seu@email.com`.
- Senha segura, com botão sem nome ao lado.

Ação que não foi usada: "Criar minha conta agora". O texto diz que criar a conta aceita Termos de Uso e Política de Privacidade. Há "Voltar aos planos" e "Fazer Login".

### Esqueci a senha (`/esqueci-senha`)

O usuário informa o e-mail e pede o link. Não foi enviado.

- Email, obrigatório, id `recovery-email`, placeholder `seu@email.com`.
- Botão "Enviar Link de Recuperação".

### Consultor de IMEI (`/consulta-imei`)

Abriu sem sessão de painel. Não foi feita consulta nem recarga.

O que a tela mostra:

- Saldo, valor visto: R$ 0.00.
- Botão Recarregar, duas vezes. Não clicado. Recarga é pagamento.
- Provedor: Operacional.
- Aviso "Saldo Baixo!": "Suas consultas gratuitas acabaram ou estão baixas."
- Campo "Digite o IMEI ou Serial Number". Sem ele, "Consultar agora" fica desabilitado.
- Texto de ajuda: IMEI em `*#06#`.
- Promessa da tela, não verificada numa consulta real: restrições, bloqueio de iCloud, SIM-lock, garantia e histórico de furto/roubo.
- "Ver Histórico" abre "Consultas Recentes". O estado visto foi "Nenhuma consulta registrada." Dá para ocultar de novo.

### Apresentação (`/apresentacao`)

Página comercial separada da home. "Baixar PDF" existe e não foi acionado. "Falar com vendas" e os botões de assinar apontam para `https://wa.me/5511999999999`.

Planos dessa página:

- Starter, R$ 97/mês: 1 loja, PDV completo, estoque IMEI, até 3 usuários, suporte por chat.
- Pro, R$ 197/mês: até 3 lojas, tudo do Starter, CRM e funil, assistência, relatórios DRE, suporte prioritário.
- Enterprise, R$ 297/mês: lojas ilimitadas, tudo do Pro, MotoFlow e Android Pro, API e webhooks, gerente dedicado, SLA.

O texto repete os mesmos módulos da home e acrescenta margem por aparelho, comissão da equipe e alerta de estoque parado. Depoimentos com nome de loja estão na página; não foram conferidos.

### Demo (`/demo`)

"Sandbox demo · acesso restrito". Pede um código para liberar login automático. Texto: "Ambiente isolado com dados fictícios." Campo "Código de acesso" e botão "Entrar no Demo". O código não foi informado.

## Entidades e campos vistos

Só entram campos que apareceram num formulário ou num estado de tela. Coluna de lista de dado real da loja: nenhuma, porque o painel não abriu.

| Onde | Campo como a tela mostra | Obrigatório na tela | Observação |
| --- | --- | --- | --- |
| Login | Email | sim | placeholder `seu@email.com` |
| Login | Senha | sim | botão de exibir senha, sem nome |
| Cadastro | Plano Silver ou Plano Gold | um fica selecionado | Gold vinha selecionado; preços R$ 159 e R$ 349 |
| Cadastro | Nome completo | sim | "Seu nome" |
| Cadastro | Nome da loja | sim | "Ex: Mega Cell" |
| Cadastro | CNPJ | sim | `00.000.000/0000-00` |
| Cadastro | WhatsApp da loja | sim | `(00) 90000-0000` |
| Cadastro | E-mail de acesso | sim | vira o login |
| Cadastro | Senha segura | sim | botão de exibir senha, sem nome |
| Esqueci a senha | Email | sim | dispara o link; não foi enviado |
| Consultor de IMEI | IMEI ou Serial Number | o botão só liga com valor | consulta não foi feita |
| Consultor de IMEI | Saldo | — | R$ 0.00 nesta sessão, sem login de painel |
| Consultor de IMEI | Consultas recentes | — | vazio: "Nenhuma consulta registrada." |
| Demo | Código de acesso | a tela pede para entrar | não preenchido |

Status vistos só na ilustração da home, não numa lista da loja: Disponível, Reservado.

Dados que o frontend lê no perfil, tela não aberta: `role`, `is_limited_admin`, `is_approved`, `is_active`, `allowed_modules`. Valores de módulo citados na lógica: `all`, `both` ou o modo (`iphone`, `android`, `motoflow`). Slugs de plano citados: `plus`, `silver`, `pro`, `pro_max`, `gold`.

## Fluxos centrais

### Conta nova (visto até o formulário)

1. Em `/cadastro`, a pessoa escolhe Silver ou Gold.
2. Informa nome, loja, CNPJ, WhatsApp, e-mail e senha.
3. "Criar minha conta agora" é o envio. Não foi clicado. O que o sistema grava depois disso não foi visto.

### Entrar e recuperar senha (visto)

1. `/auth` pede e-mail e senha.
2. Com as credenciais desta tarefa o servidor recusou e a tela ficou em `/auth`.
3. `/esqueci-senha` pede o e-mail e oferece "Enviar Link de Recuperação". Não foi enviado. A tela seguinte do link não foi aberta. A rota `/reset-password` existe no bundle e não foi aberta.

### Consulta de procedência (visto sem disparar a consulta)

1. Informar IMEI ou número de série.
2. "Consultar agora" só habilita com valor. Não foi usado.
3. O saldo zerado e o aviso de consultas esgotadas apareceram sem sessão de painel. Recarregar não foi clicado.
4. O histórico abre na mesma URL e, nesta sessão, não tinha consultas.

### Produto, estoque, venda, OS, financeiro e fiscal

Esses fluxos não foram percorridos. O menu do bundle indica a ordem que o produto oferece, sem mostrar campo:

- aparelho entra por Compra de Aparelho ou Adicionar Dispositivo, aparece em Consultar Estoque e em Movimentações, e pode passar por reserva, orçamento, avaliação, checklist e verificação de IMEI;
- a venda sai de Nova Venda, Venda de Acessórios ou PDV (a rota `/pdv` existe no roteador e não está no menu transcrito acima);
- histórico em Vendidos, com filtro minhas/todas no menu reduzido, e uma lista de Vendas Excluídas;
- assistência em Assistências, Quadro de Serviços, Estoque de Peças e Garantias;
- Android acrescenta financeira, PayJoy, boleto, pré-análise, crediário e parcelas;
- MotoFlow acrescenta moto, oficina, revisão e contas a pagar;
- fiscal concentra NF-e, XML de entrada, TEF e parâmetros em abas de `/notas-fiscais`.

Nada disso foi confirmado com lista, detalhe ou formulário aberto.

## Lacunas

A conta não entrou. Ficou de fora tudo o que depende de sessão:

- dashboard, métricas, performance, fechamento mensal, relatório geral, geomarketing e meu desempenho;
- estoque, novo dispositivo, edição (`/estoque/editar/:id` está no roteador), investigação, promoções, etiquetas, movimentações e pedidos de compra;
- vendas, PDV, acessórios, orçamentos, reservas, delivery, simulador de taxa, recibo de compra e vendas excluídas;
- clientes, agenda de clientes, CRM, funil e catálogo;
- assistência, Kanban, peças e garantias;
- financeiro, caixa, transferências, saldo bancário e calendário;
- notas, TEF e parâmetros fiscais;
- equipe, comissionamento, propostas, ponto, permissões e usuários;
- lojas, visão multi-loja, configurações da loja, maquininhas, motoboy, mídias, documentos, exportação, API e webhooks;
- Android, crediário e MotoFlow inteiros;
- perfil, notificações e o conteúdo real de `/admin`;
- o demo, porque pede um código que não foi fornecido;
- o passo de pagamento ou de ativação depois de "Criar minha conta agora";
- qualquer coluna de lista, status real, IMEI gravado ou vínculo produto–estoque–venda–cliente.

Rotas que o roteador público declara e que não foram abertas, além das do menu: `/pdv`, `/perfil`, `/parametros`, `/reset-password`, `/onboarding`, `/roleta`, `/diagnostico-permissoes`, `/admin/emails`, `/venda`, `/sales`, `/stock`, `/relatorio-vendas`, `/comissoes`, `/reservas/diagnostico`, `/analise-android/:storeId`, `/android`, `/android-boleto-form`, `/assinar/:token`, `/catalogo/:storeId`, `/aguardando-aprovacao`, `/aprovado`, `/aprovado-financeira`, `/credito`, `/iceberg`. Várias podem ser alias, tela interna ou resquício. Sem abrir, não dá para afirmar o que cada uma grava.

Para completar este documento falta uma sessão autenticada. Com ela, o próximo passo é percorrer o menu do papel real dessa loja e preencher os campos de cada formulário e as colunas de cada lista.
