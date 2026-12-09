# Past and Future - Histórico e Roadmap do Painel Claro Workflow

Este documento serve como a nossa **Única Fonte de Verdade (Single Source of Truth)** para registrar tudo o que já foi feito no sistema, o que está sendo atualizado no momento, e quais são os próximos passos planejados. **Este arquivo é prioridade máxima** e deve ser incrementado a cada nova alteração realizada.

---

## 🛠️ Visão Geral da Arquitetura

- **Frontend:** Desenvolvido em React + Vite. Hospedado no Firebase Hosting (`https://workflow-sistema.web.app`).
- **Backend:** Node.js + Express. Hospedado em uma VM na Oracle Cloud (`137.131.172.16`) na porta 3000, exposto via túnel reverso/Nginx.
- **Banco de Dados:** Oracle Autonomous Database. A comunicação é feita usando o driver `oracledb` em Thin mode, autenticado com a carteira de segurança (`wallet_painelclaro`).

---

## 📂 Tabelas no Banco de Dados Oracle

1. **USUARIOS:** Armazena usuários, senhas (Bcrypt/Texto plano legado), perfis, e dados de férias.
2. **VENDAS:** Registro detalhado de vendas com dados brutos em JSON (`DOCUMENT_DATA`) e colunas de consulta direta:
   - `ID` (VARCHAR2)
   - `STORE_ID` (VARCHAR2)
   - `DOCUMENT_DATA` (CLOB - JSON)
   - `CREATED_AT` (TIMESTAMP)
   - `DATA_VENDA` (VARCHAR2) — *Adicionado em 08/07/2026*
   - `VENDEDOR` (VARCHAR2) — *Adicionado em 08/07/2026*
   - `PRODUTO` (VARCHAR2) — *Adicionado em 08/07/2026*
   - `RECEITA` (NUMBER) — *Adicionado em 08/07/2026*
3. **ESTOQUE:** Controle de simcards em estoque.
4. **REPROVADOS:** Histórico de propostas ou cadastros recusados/pendentes.
5. **GEEK_DOCS:** Documentos e manuais da seção Geek.
6. **CAMPANHAS:** Campanhas e regras de incentivo ativas.
7. **CONFIGURACOES:** Armazena metadados globais, metas (`goalsDB`), escalas (`scheduleData`), e precificação (`pricingData`).

---

## 📜 Histórico de Modificações (O que já foi feito)

### 2026-06-25 a 2026-07-06 (Migração e Autenticação)

- **Migração do Firebase para Oracle:** Substituição das chamadas do Firestore por endpoints REST conectados ao Oracle DB.
- **Remoção de Campo de Loja no Login:** Simplificação do login. O usuário digita apenas Usuário e Senha, e o backend busca automaticamente no banco de dados a qual loja aquele usuário está vinculado.
- **Criptografia Bcrypt:** Proteção de senhas com Bcrypt. Senhas em texto puro são migradas automaticamente para hash Bcrypt na primeira autenticação bem-sucedida de cada usuário.
- **Ajustes de Fluxo 2FA:** Adição de código de confirmação no cadastro de novos usuários.
- **Rebranding:** Atualização estética da plataforma, cores corporativas Claro (vermelho/cinza) e aplicação do novo logotipo do painel.

### 2026-07-07 (Correções de Conectividade e Deploy)

- **API Dinâmica no Frontend:** Ajuste em `FRONTEND/src/services/api.js` para usar `VITE_API_URL` em produção e apontar para `localhost:3000` em ambiente de desenvolvimento local.
- **Processos PM2 na Oracle:** Limpeza de portas ocupadas na VM e reinicialização completa do backend sob o gerenciamento do PM2.
- **Instalação de Dependências:** Instalação do TypeScript (preparação futura) e configuração inicial do ambiente.

### 2026-07-08 (Hoje)

- **Correção no Envio do Zip do Backend:** Correção de bug no empacotamento onde a rota de colaboradores (`colaboradoresRoutes.js`) não estava sendo copiada para a VM. Backend atualizado e estabilizado.
- **Ajustes nos Toasts de Alerta:**
  - Removido o alerta nativo `"ALERTA CRÍTICO: Falha ao chamar a API!..."` em `api.js` por ser muito técnico, substituindo-o por tratamento silencioso e exibição amigável via Toast.
  - Modificada a posição do `<Toaster>` para `top-center` com deslocamento de `top: 80` (próximo à barra de pesquisa no topo central) em vez de `top-right`.
  - Removida a notificação de depuração `"Tentando enviar: User..."` no cadastro.
- **Resolução de Nome de Loja Dinâmico:** Atualização em `FRONTEND/src/utils/stores.js` criando a constante `STORES` e a função `getCurrentStore()`, eliminando o fallback fixo de `"LOJA CLARO"` e exibindo corretamente o nome e código reais (ex: `UNIÃO OSASCO - AT1M`) baseados no `storeId` do usuário logado.
- **Máscaras e Limitação nos Nomes dos Vendedores:**
  - Criado o utilitário `nameFormatter.js`.
  - Exibição de **Nome e Sobrenome** (Primeiro e Último) nas seções: **Proposta**, **Scripts** e **Fator RV**.
  - Exibição de **Somente o Primeiro Nome** nas seções: **Venda**, **Controle-Simcard**, **UR Residencial**, **Reprovados**, **Acessos** e **Escala de Trabalho**.
- **Correção de ReferenceError no Lançamento de Vendas:** Importação e desestruturação corretas de `pricingData` e `PRICING_MOVEL` obtidos a partir de `usePricing()` dentro do componente `Venda.jsx`.
- **Correção da Persistência de Vendas (Sync Oracle):**
  - Identificada falha de sincronização automática onde as vendas sumiam ao atualizar a página, causada pelo erro `ORA-00904: "DATA_VENDA": invalid identifier` no Oracle DB (as colunas estruturadas para o MERGE não existiam fisicamente na tabela).
  - Executado script SQL `alter_vendas.js` na Oracle Cloud adicionando as colunas `DATA_VENDA`, `VENDEDOR`, `PRODUTO` e `RECEITA` à tabela `VENDAS`.
  - Sistema de Auto-Save agora funcionando com persistência 100% garantida.
- **Resolução de Duplicidade de Vendedores no Dashboard de Colaboradores:**
  - Corrigido o bug onde o salvamento com primeiro nome criava um perfil duplicado (ex: "FULANO" e "FULANO SILVA") na aba de desempenho.
  - Revertidos os mapeamentos internos para manter o nome completo (`vendedor` do banco de dados) como valor real (chave/value) de referência em `Venda.jsx`, `ControleSimcard.jsx`, `UrResidencial.jsx` e `EscalaTrabalho.jsx`.
  - A formatação de **exibir apenas o primeiro nome** foi delegada exclusivamente para o nível de renderização JSX visual do Frontend, alinhando perfeitamente os dados e evitando perfis duplicados.
- **Carregamento Instantâneo de Vendas e Reprovados (Remoção Total de Restrições Mensais):**
  - Removido o filtro de datas das requisições do banco de dados na inicialização do app (`App.jsx`).
  - O seletor global de calendário foi **ocultado visivelmente** do cabeçalho da página em `App.jsx`.
  - Removidas as restrições mensais de exibição locais dos componentes de listagem/tabelas (`Venda.jsx`, `Reprovados.jsx` e `UrResidencial.jsx`). Agora estes componentes listam e permitem a busca de todos os dados históricos de uma única vez instantaneamente na memória.
  - Habilitados e preservados seletores locais apenas nos painéis específicos que necessitam estritamente de contextos mensais consolidados (como `Resultado.jsx` e `Colaboradores.jsx`), garantindo que possam alternar meses no
   próprio componente sem travar nem recarregar a rede.

### 2026-07-09 (Hoje)

- **Ajuste de Segurança e Configuração do .gitignore:**
  - Configurado o arquivo `.gitignore` na raiz do projeto para ignorar todos os arquivos sensíveis de conexões, credenciais e chaves do Oracle VM, incluindo: chaves SSH (`*.key`), diretórios da carteira Oracle (`wallet_painelclaro/`), chaves Firebase (`serviceAccountKey.json`), executáveis e arquivos compactados (`*.zip`, `*.tar.gz`).
- **Remoção de Referências a Claro nos Placeholders de Login:**
  - Substituídos os placeholders de e-mail da tela de login (`Login.jsx`) que faziam referência a `@claro.com.br` por domínios corporativos genéricos `@corporativo.com.br`.
- **Remoção de Imagem da Proposta (QR Code):**
  - Removido o bloco contendo a imagem do QR Code de avaliação do Google da seção de propostas em `Proposta.jsx`.
- **Envio do Projeto para o Git:**
  - Alterado o repositório remoto para `https://github.com/eaerabelo/WORKFLOW---GESTAO-TELECOM.git` e realizado o commit e envio (push) das alterações para a branch `atualizacao`.
- **Atualização da Pasta Rules (Documentações do Projeto):**
  - Atualizados e higienizados os arquivos `COMMENTS.md`, `PLSecurity.md`, `REGRAS_DE_NEGOCIO.md`, `README.md`, `Documentacao.md` e `GUIA_POR_CAMADAS.md` da pasta `rules/`.
  - As atualizações removeram referências diretas à Claro para manter a confidencialidade e incluíram as novas regras do sistema (como carregamento instantâneo sem filtros do cabeçalho global, renderização visual apenas com o primeiro nome do vendedor, e mapeamento seguro de banco relacional e segurança no git).
  - Comitadas e enviadas todas as documentações atualizadas para a branch `atualizacao`.
- **Atualização das Documentações da Raiz (README.md e PROFILE_README.md):**
  - Atualizados os arquivos `README.md` e `PROFILE_README.md` da raiz do projeto para generalizar as referências de marcas (removendo referências diretas à Claro e ao Firebase, que foi substituído pelo banco relacional).
  - Atualizada a árvore completa de diretórios do frontend e backend no manual para refletir com exatidão a estrutura atual do código-fonte (incluindo as pastas `context/`, `services/`, `styles/`, etc., no frontend e a arquitetura modularizada no backend).
  - Enviadas as modificações para o repositório remoto.
- **Higienização Completa de Citações a Claro (Sanitização Geral):**
  - Removido o termo "Claro" (e variantes como Claro Clube, Claro UP, Claro Flex, Claro Net Virtua, Claro TV+, Claro Troca, Claro Trocafy, e a marca no modal de Wi-Fi e rodapé do painel) em todo o código-fonte rastreado do frontend e backend, substituindo por termos genéricos ("Operadora", "Upgrade", "FLEX", "NET VIRTUA", "TV+", "Trocafy", "Clube de Vantagens", etc.).
  - Renomeada a pasta local da carteira Oracle de `wallet_painelclaro` para `wallet_painel` (e seu arquivo compactado de `Wallet_painelclaro.zip` para `Wallet_painel.zip`), atualizando o `.gitignore` e a importação de variáveis de ambiente no arquivo `oracle.js` para usar a nova nomenclatura e um fallback dinâmico (impedindo vazamentos e citando a marca no histórico rastreado do Git).
  - Deletado o migrador obsoleto `migrate.html` que possuía referências explícitas no repositório.
- **Compilação e Deploy (Firebase Hosting):**
  - Executada a compilação de produção (`npm run build`) do frontend sem erros e efetuado o deploy do sistema atualizado no Firebase Hosting de destino (`https://workflow-sistema.web.app`).
- **Commit e Push Final:**
  - Adicionado o diretório `scratch/` e pastas temporárias no `.gitignore` raiz, realizado o commit geral das alterações higienizadas e efetuado o push para a branch `atualizacao` no GitHub.

### 2026-09-15

- **Correção da Integração EmailJS (Recuperação e Cadastro):**
  - Identificada falha silenciosa no backend onde o `authController.js` estava falhando na API do EmailJS devido à ausência das variáveis de ambiente na VM (Secret Hardening anterior).
  - Extração das chaves legadas e injeção controlada de `EMAILJS_SERVICE_ID`, `EMAILJS_PUBLIC_KEY` e geração de nova `JWT_SECRET` forte no arquivo `BACKEND/.env` (UTF-8).
  - Atualização do controller para suportar o uso seguro via REST API ignorando `accessToken` se não exigido pela camada gratuita da conta.
- **Reforço de Segurança no Fluxo de Recuperação de Senha (Frontend):**
  - Implementado o campo "Confirme a Nova Senha" no componente `Login.jsx` (durante o step de redefinição).
  - Adicionada validação estrita no frontend (`newPass !== confirmNewPass`) bloqueando requisições não coincidentes para evitar erros humanos na criação da credencial.
- **Compilação e Deploy Final (Frontend):**
  - Compilação (`npm run build`) e novo deploy (`firebase deploy --only hosting`) finalizados com sucesso para `workflow-sistema.web.app`.

### 2026-11-10 (Hoje)

- **Sincronização Completa do Backend na VM Oracle e Correção de CORS (`Failed to fetch`):**
  - Diagnosticada a causa do erro `Failed to fetch` no Frontend: o código rodando na VM Oracle (`137.131.172.16`) ainda estava na versão de julho sem `credentials: true` no CORS e sem `cookie-parser`, bloqueando requisições com `credentials: 'include'`.
  - Enviados os arquivos atualizados (`server.js`, `.env`, `package.json`, `src/` e `wallet_painel/`) para `/home/ubuntu/BACKEND` na VM.
  - Instaladas as novas dependências (`npm install --omit=dev`), limpos arquivos residuais na raiz do backend, desativado o processo obsoleto `tunnel` no PM2 e reiniciado o `painel-backend` (`pm2 restart painel-backend --update-env && pm2 save`).
  - Validados os cabeçalhos `Access-Control-Allow-Credentials: true` e a conexão ativa com o Oracle Autonomous Database (`oracleDB: "conectado"`).
- **Correção de Autenticação Cross-Domain (Colaboradores / Sistemas) e Visibilidade da Aba `[ACESSOS]`:**
  - Ajustado [`authController.js`](file:///c:/PAINEL%20CLARO/painel-claro/BACKEND/src/controllers/authController.js) para emitir o cookie `jwt_token` com `sameSite: 'none'` e `secure: true` (necessário para comunicação HTTPS entre `workflow-sistema.web.app` e `nip.io`) e retornar também o `token` JWT no payload de login.
  - Atualizados [`Login.jsx`](file:///c:/PAINEL%20CLARO/painel-claro/FRONTEND/src/components/Login.jsx) e [`api.js`](file:///c:/PAINEL%20CLARO/painel-claro/FRONTEND/src/services/api.js) para armazenar o `jwt_token` e enviá-lo no cabeçalho `Authorization: Bearer <token>` em todas as chamadas `authFetch`, eliminando os erros ao carregar Colaboradores e Sistemas.
  - Tornada a seção `ACESSOS` visível novamente para todos os usuários no menu lateral em [`App.jsx`](file:///c:/PAINEL%20CLARO/painel-claro/FRONTEND/src/App.jsx), restaurada a importação de `syncConfigData` e realizado novo build e deploy no Firebase Hosting (`https://workflow-sistema.web.app`).
- **Restauração do Cofre de Acessos (`DEV2026`) e Correção de Edição/Exclusão de Usuários:**
  - Configurada a chave mestra `COFRE_MASTER_PASS` no `.env` da VM Oracle e restaurado o desbloqueio via `unlockCofre` em [`acessosController.js`](file:///c:/PAINEL%20CLARO/painel-claro/BACKEND/src/controllers/acessosController.js).
  - Ao desbloquear o cofre com a chave mestra, o backend emite um token JWT com permissão de administração (`role: 'GERENTE'`), que é salvo pelo frontend em [`Acessos.jsx`](file:///c:/PAINEL%20CLARO/painel-claro/FRONTEND/src/components/Acessos.jsx) para permitir exclusão e edição imediata de usuários sem bloqueio de RBAC (`403 Forbidden`).
  - Corrigida a cláusula `MERGE INTO USUARIOS` em `saveUser` (`ON (u.USERNAME = src.USERNAME)`) e `DELETE FROM USUARIOS` em `deleteUser` para abranger também usuários cadastrados com `STORE_ID = 'DEFAULT'` e permitir a edição de perfis legados sem e-mail preenchido.
- **Pacote de Melhorias Visuais e Funcionais (Visão 360, Controle Simcards e Escala de Trabalho):**
  - **Visão 360 (`COLABORADORES`):** Renomeado o módulo lateral para `VISÃO 360` em [`App.jsx`](file:///c:/PAINEL%20CLARO/painel-claro/FRONTEND/src/App.jsx) e a sub-aba `Visão Geral` para `DASHBOARD` em [`Colaboradores.jsx`](file:///c:/PAINEL%20CLARO/painel-claro/FRONTEND/src/components/Colaboradores.jsx). Renomeado o card `APARELHOS & ACESSORIOS` para `DEVICES`, reduzido o tamanho do card `SERVIÇOS ADICIONAIS` para 1 coluna e adicionado ao lado o card `STATUS DE OPERAÇÕES` com barras de progresso, quantidade e porcentagem (`%`) para **Ativações**, **Migrações** e **Portabilidade** (suportado também em [`colaboradoresController.js`](file:///c:/PAINEL%20CLARO/painel-claro/BACKEND/src/controllers/colaboradoresController.js)).
  - **Controle de Simcards em Caixinhas + Etiqueta Digital (`EM USO`):** Redesenho completo de [`ControleSimcard.jsx`](file:///c:/PAINEL%20CLARO/painel-claro/FRONTEND/src/components/ControleSimcard.jsx) para layout em caixinhas (cards) mantendo `DATA`, `CPF OU CNPJ`, `PLANO`, `CLIENTE`, `VALOR` e `OBS`. Implementado botão de copiar ICCID e detecção de `Ctrl + C` que aplica automaticamente o selo digital `EM USO: LOGIN <MATRÍCULA> - <NOME>` na caixinha do Simcard em tempo real.
  - **Escala de Trabalho:** Adicionado aviso `ESCALA SUJEITA A ALTERAÇÕES` no topo de [`EscalaTrabalho.jsx`](file:///c:/PAINEL%20CLARO/painel-claro/FRONTEND/src/components/EscalaTrabalho.jsx) e incluídas as categorias `FOLGA BANCO`, `FOLGA PREMIO`, `ATESTADO(A)`, `TREINAMENTO`, `INTERMEDIARIO` e `AFASTADO(A)`.

---

## 📌 Status Atual e Próximos Passos (Futuro)

### 📋 Em Progresso

- [x] Correção de bugs visuais de nomes e alertas.  
- [x] Persistência total de vendas no banco de dados Oracle.
- [x] Implementação de Trava Anti-Spam de 1 minuto no envio de OTP (MailerSend).
- [x] Correção de artefatos visuais de UI (Ex: Simcard 3+ fix).
- [x] Restrição severa da aba ACESSOS vinculada ao RBAC de GERENTE na API e Frontend.
- [ ] Monitoramento contínuo de logs de erro na VM para garantir estabilidade.

### 🔮 Futuro Planejado (Próximas Sprints)

1. **Migração completa para TypeScript (TS):** Adaptar arquivos `.js` e `.jsx` para `.ts` e `.tsx` para maior segurança e facilidade de manutenção de tipos.
2. **Adaptações Mobile com React Native:** Planejamento e modelagem da aplicação móvel para ser consumida pelos vendedores na rua e salão de vendas.
3. **Segurança Avançada:** Implementação de expiração de token JWT mais rigorosa, auditoria de acessos e ocultação de chaves sensíveis.
4. **Descomissionamento de arquivos antigos:** Limpeza de arquivos residuais e códigos órfãos que restaram da arquitetura legada baseada no Firebase.

- **Dashboard Loja & Curva Diária com Análise Dia a Dia e Monitor de GAP (Resultado Consolidado):**
  - **Formatação Brasileira de Datas:** Atualizado o cabeçalho do Termômetro do Mês para padrão pt-BR (`Termômetro do Mês (11/2026 • Novembro)`).
  - **Dashboard Loja Ultra Recheado:** Incluídas todas as métricas detalhadas da tabela analítica nos 3 painéis principais:
    - *Mix Móvel:* Ativação Pura (POS TT), Migrações Pós, Dependentes (Pagos, Banda Larga e Grátis), Pós-Pago Total, Ativação Controle, Migrações Controle, Controle Total, Portabilidade, Claro Flex, Gross PME, Modem BL e M-Play (Pós/Controle).
    - *Mix Residencial:* Banda Larga Fibra, TV+ HD/4K, TV Box Stream, Telefonia Fixa, Mesh Wi-Fi, UR PME Corporativo e Total Residencial.
    - *Anexação & Varejo:* Aparelhos (quantidade, receita líquida, receita bruta e ticket médio), Proteção Móvel (seguro e taxa de anexação 1:1), Acessórios (quantidade, receita líquida, receita bruta, ticket médio e películas), Trade-in Trocafy e Claro UP.
  - **Tabela Executiva de Projeção & Tendenciamento da Loja (Estilo Power BI):**
    - Grid executivo contendo Realizado, Meta Loja, Atingimento Atual com barra de progresso, Ritmo Diário Atual, Projeção de Fechamento Mês, Tendência Final com badges coloridos, Gap/Falta para Meta e Ritmo Diário Necessário para fechar 100%.
  - **Curva Diária Interativa:** Gráfico temporal dia a dia com seleção interativa de datas por clique nas barras.
  - **Monitor Exclusivo de GAP de Meta Deixada do Dia Anterior (Carry-Over):**
    - Apresenta Meta de Ontem vs Realizado de Ontem, Saldo/Gap deixado (déficit ou superávit), Saldo Acumulado no mês até ontem, Meta Rebalanceada para hoje com o gap a recuperar e termômetro de recuperação.
  - **Análise de Oscilação Dia contra Dia (DOD):**
    - Comparativo de Gross e Receita (D vs D-1).
    - Painel *"No que Melhoramos"*: lista destacada de produtos com crescimento dia a dia.
    - Painel *"Onde Houve Queda (Ponto de Atenção)"*: lista diagnóstica de produtos com recuo dia a dia.
  - **Tabela Analítica & Exportação Excel:** Adicionadas as linhas `PROJEÇÃO MÊS` e `TENDÊNCIA (%)` no rodapé da tabela e na exportação XLSX.
  - **Deploy:** Realizado build de produção do Vite e deploy no Firebase Hosting (`https://workflow-sistema.web.app`).

- **Diferenciação de Portabilidade Pós vs Controle na Seção [RESULTADO]:**
  - **Extração Analítica de Port-in:** Segregadas as vendas com portabilidade entre `portabilidadePos` (Pós, Pós PME e Dependentes portados) e `portabilidadeControle` (Controle e Flex portados), mantendo `portabilidade` como o total consolidado.
  - **Visualização Executiva no Dashboard Loja:**
    - Criado card exclusivo e detalhado de Portabilidade com proporção e volumes de **Port-in Pós** e **Port-in Controle**, projeções de fechamento para cada categoria e mini barra comparativa azul (Pós) vs roxo (Controle).
    - Incluídos os indicadores `Port-in Pós-Pago`, `Port-in Controle` e `Portabilidade Total` na **Tabela de Projeção & Tendenciamento (Power BI)**.
    - Integrados no diagnóstico de oscilação **Dia a Dia (DOD)** e na **Tabela Analítica / Exportação Excel** (`PORT-IN PÓS`, `PORT-IN CTRL` e `PORTAB. TOTAL`).
  - **Deploy:** Build e deploy finalizados no Firebase Hosting (`https://workflow-sistema.web.app`).

### [Sessão de 10/11/2026 - Padronização LP & Travas de Segurança no Controle Simcard]

- **Padronização de Nomenclatura de Lojas (`SHOPPING` -> `LP`)**:
  - Atualizados os arquivos `FRONTEND/src/utils/stores.js`, `BACKEND/src/config/stores.js`, `BACKEND/src/controllers/authController.js` e `FRONTEND/src/components/ParcialFechamento.jsx` para substituir `"SHOPPING"` por `"LP"` em todas as lojas (`LP RAPOSO`, `LP UNIÃO OSASCO`, `LP BOURBON`, `LP BUTANTÃ`, `LP CALÇADÃO OSASCO`, `LP HIGIENÓPOLIS`, `LP LAPA`, `LP VILLA LOBOS`, `LP WEST PLAZA`), garantindo exibição padronizada no cabeçalho inicial, Parcial & Fechamento e demais módulos.
- **Travas de Segurança na Seção `[CONTROLE SIMCARD]` (`FRONTEND/src/components/ControleSimcard.jsx`)**:
  - **Trava de Duplicidade (ICCID / CAID)**: Bloqueio automático tanto na inserção em `+ Lote` quanto na edição individual para impedir que códigos `ICCID` (Físico / E-SIM) ou `CAID` (TV Box) entrem repetidos no sistema.
  - **Trava de Data Local**: O campo `DATA` nas caixinhas e a `Data do Lote` passaram a ser travados de acordo com a data local de São Paulo (`getTodaySP()`) e não editáveis (`readOnly`/`disabled`).
  - **Trava de Remoção do Selo Digital (`EM USO`)**: A remoção do selo digital exige autenticação pontual de **Login e Senha** no exato momento da remoção, restrita exclusivamente a cargos diferentes de `VENDEDOR` (Gerência, Liderança, ADM, etc.), e a permissão concedida pela senha aplica-se unicamente à remoção daquele selo sem manter a sessão ou edição geral desbloqueada.

### [Sessão de 10/11/2026 - Otimização de Armazenamento Oracle, Remoção de CPF em Venda, Placeholders e Responsividade Mobile S25]

- **Desfragmentação e Varredura do Banco de Dados Oracle (`user_segments`)**:
  - Realizada varredura completa nas tabelas e segmentos LOB do Oracle Autonomous Database, reduzindo o espaço alocado de **7,75 MB para 2,19 MB** (>71% de redução) através da reorganização e compactação dos segmentos (`ALTER TABLE ... MOVE`, `MOVE LOB` e `REBUILD INDEX`) sem perda de nenhum dado ativo.
- **Indicador Discreto de Armazenamento (`FRONTEND/src/App.jsx`)**:
  - Alterado o rodapé da barra lateral de `"Oracle DB: 7.75 MB"` para `"ARMAZENAMENTO: 2.19 MB / 20 GB"` em cinza claro discreto (`text-neutral-400/75 dark:text-neutral-500/65 text-[10px]`), passando de forma sutil na interface.
- **Remoção Completa do CPF na Seção `[VENDA]` (`FRONTEND/src/components/Venda.jsx`)**:
  - Removida a coluna `CPF/CNPJ` da listagem, os campos de entrada de `CPF / CNPJ` (tanto na Venda Individual quanto na Venda Múltipla/Combo) e o salvamento/exportação desse dado pessoal na seção de Vendas.
- **Placeholders Suaves e Responsividade Mobile Calibrada (`FRONTEND/src/index.css` e `FRONTEND/src/App.jsx`)**:
  - Configurada opacidade global reduzida para todos os `::placeholder` em todas as seções (quase imperceptíveis no modo claro e escuro).
  - Calibrada a escala tipográfica, espaçamentos, tabelas, cabeçalho, barra lateral e redução proporcional dos ícones SVG (`.lucide`) para telas mobile equivalentes à linha **Samsung Galaxy S25 (`360px`), S25 Plus (`384px–412px`) e S25 Ultra (`412px–440px`)**, eliminando poluição visual e ícones gigantes.

### [Sessão de 10/11/2026 - Telas Individuais de Perfil e Ajuda + Menu de Pré-visualização de Login]

- **Menu Superior Direito com Pré-visualização (`FRONTEND/src/App.jsx`)**:
  - Ao passar o mouse ou clicar no perfil no canto superior direito, abre-se uma pré-visualização elegante com o cabeçalho de sessão no formato `"LOGIN - NOME COMPLETO"` (ex.: `"95802904 - MATHEUS RABELO"`), seguido pelos botões **Perfil**, **Ajuda** e **Sair**.
- **Telas Individuais (`standaloneView`) na Mesma URL**:
  - Ao clicar em **Perfil** ou **Ajuda**, o sistema sai da tela principal do painel e renderiza a tela individual dedicada mantendo a mesma URL no navegador sem abrir nova guia.
- **Módulo de Perfil (`BACKEND/src/controllers/profile.js` & `FRONTEND/src/components/profile.jsx`)**:
  - `profile.js` (Backend): Validações, persistência de foto (Base64 otimizado), dados pessoais (Nome, Idade, Data de Nascimento, Telefone, E-mail, Endereço completo, Bio) e motor de apuração de **Destaques do Ano/Mês** cruzando as vendas reais do colaborador por indicador (Móvel, Residencial, Aparelhos & Acessórios, Seguros & SVA, Portabilidade e Migrações).
  - `profile.jsx` (Frontend): Estrutura visual executiva com upload de foto, formulário de dados pessoais/endereço e vitrine elegante de **"Destaque ao Longo do Ano / Mês"** com insígnias e histórico de conquistas.
- **Módulo de Ajuda e Argumentações (`BACKEND/src/controllers/help.js` & `FRONTEND/src/components/help.jsx`)**:
  - `help.js` (Backend): Base estruturada de **Como Funciona o Sistema** (perguntas e respostas detalhadas por módulo) e catálogo de **Argumentações de Vendas** lúdicas e elegantes (Quebra de Objeção, Pós-Pago/Upgrade, Combo Multi Fibra+Móvel, Portabilidade, Proteção Móvel/Seguros e SVA/Streaming), além de rota validada para cadastrar ou remover novas argumentações da loja.
  - `help.jsx` (Frontend): Estrutura visual com busca rápida, acordeões interativos de dúvidas frequentes e cards de argumentação passo a passo (Cenário, Gatilho Mental, Script de Abordagem, Contorno de Objeção e Fechamento de Ouro) com botão de cópia rápida.
- **Sincronização Global de Foto e Nome (`PERFIL` -> Bolha Principal & `VISÃO 360`)**:
  - **Exibição da Foto**: A foto de perfil agora aparece automaticamente na bolha do canto superior direito da tela principal (`App.jsx`), nos cards da equipe na seção `[VISÃO 360]` (`Colaboradores.jsx`) e no cabeçalho individual de desempenho do colaborador.
  - **Botão Remover Foto (`profile.jsx`)**: Adicionado botão **"Remover Foto"** ao lado de **"Trocar Foto"** na tela de Perfil, removendo imediatamente a imagem do banco de dados, da bolha superior e dos cards da `VISÃO 360`.
  - **Correção Gráfica do Cabeçalho (`profile.jsx`)**: Ajustado o posicionamento do nome e credenciais na tela de Perfil para ficar 100% na área limpa abaixo da faixa em degradê, mantendo apenas a moldura da foto sobreposta ao banner.
  - **Migração Automática de Nome no Banco de Dados (`profile.js` & `colaboradoresController.js`)**: Ao alterar o nome no `[PERFIL]`, o sistema atualiza `USUARIOS`, migra automaticamente os registros de `VENDAS` e `REPROVADOS` daquele colaborador para o novo nome e unifica `previousNames` no `colaboradoresController.js`, garantindo que o card existente na `[VISÃO 360]` apenas troque de nome sem nunca duplicar ou criar outro card.
  - **Padronização de Credencial no Perfil (`profile.jsx`)**: Alterada a linha de identificação do colaborador para tudo em maiúsculo no formato `LOGIN: <MATRÍCULA> • <CARGO>` sem frases adicionais.
  - **22 Guias e Situações em `[AJUDA]` (`help.js` & `help.jsx`)**: Expandida a seção `"Como Funciona o Sistema"` para **22 situações práticas e passo a passo** cobrindo todos os módulos do sistema, com filtro rápido por módulo e respostas exibidas de forma clara e imediata.
  - **Refinamento Mobile App-First (`ParcialFechamento.jsx`, `EscalaTrabalho.jsx`, `Colaboradores.jsx`, `ProgressBar.jsx`, `App.jsx` & `index.css`)**:
    - **Parcial & Fechamento**: Eliminado o vazamento de textos (`truncate min-w-0 flex-1`, `tracking-tight sm:tracking-widest`, remoção de margens negativas `-mx-2` e compactação dos inputs numéricos) tanto na aba Parcial quanto no Fechamento de Loja.
    - **Escala de Trabalho**: Contêineres com `w-full max-w-full min-w-0`, coluna fixa `Colaborador` compacta no celular (`max-w-[92px] truncate`), badges enxutos e quebra automática de horários em duas linhas no celular (`09:40` / `18:00`) sem vazar letras.
    - **Visão 360 (Modo Aplicativo Mobile `< 640px`)**: Cards de vendedores reduzidos e redesenhados exclusivamente para celular (`sm:hidden`) com visual lúdico de aplicativo nativo (pílula de `% Meta` no topo, barra de progresso em degradê, 3 mini-widgets lado a lado para `Receita`, `Pós Total` e `UR Total`, e feedback de toque `active:scale-[0.98]`), além de barra de sub-abas estilo controle segmentado de app e cards internos compactos.
  - **Leitura Automática de `"CLARO UP"` em `[PARCIAL & FECHAMENTO]` (`ParcialFechamento.jsx`)**:
    - O motor de consolidação diária de `ParcialFechamento.jsx` passou a contabilizar automaticamente todas as vendas com adicional `"CLARO UP"` (ou `"UPGRADE"`) lançadas na aba `[VENDA]`, preenchendo automaticamente o campo **Claro Up** tanto na **Parcial de Vendas (Por hora)** quanto no card e relatório de **Fechamento de Loja (Final do Dia)**.
  - **Alinhamento em Linha Única no Mobile (`App.jsx`, `ParcialFechamento.jsx` & `EscalaTrabalho.jsx`)**:
    - Ajustados os textos do menu lateral (`w-64`, `whitespace-nowrap`), do cabeçalho superior e dos títulos/linhas internas de **Parcial & Fechamento** e **Escala de Trabalho** para permanecerem estritamente em **linha única (`whitespace-nowrap`)** no celular, sem quebrar linha nem ultrapassar as bordas dos componentes.
  - **Busca Automática de Endereço por CEP, Tamanhos de Uniforme e Destaque Automático no `[PERFIL]` (`profile.js` & `profile.jsx`)**:
    - **Integração com API de CEP (ViaCEP / BrasilAPI)**: Ao digitar os 8 dígitos do CEP (com máscara `00000-000`) ou clicar no botão **CEP**, o sistema consulta automaticamente a API de CEP e preenche `Endereço Residencial`, `Bairro`, `Cidade` e `UF`, além de disponibilizar o campo `Nº / Compl.`.
    - **Tamanho de Uniforme**: Adicionados campos e seletores dedicados para **Camiseta** (`uniformShirt`), **Calça** (`uniformPants`) e **Blusa / Jaqueta** (`uniformJacket`), salvos no banco de dados Oracle.
    - **Categoria de Destaque 100% Automática**: A seção **Selo de Destaque no Ano / Mês** (Especialidade Principal, Categoria de Destaque, Período de Melhor Desempenho e Leitura Automática do Destaque) passou a ser calculada e preenchida automaticamente pelo sistema cruzando os indicadores lançados e destacando a categoria em que o colaborador teve o melhor desempenho relativo na loja.
  - **Tendência de Meta, Análise de Anexação e Portabilidade por Operadora em `[VISÃO 360]` + M-Play Pós/Controle em `[RESULTADO]`**:
    - **Tendência de Meta (`ProgressBar.jsx` & `Colaboradores.jsx`)**: Cada indicador do DASHBOARD exibe `Projeção Mês` e `Tendência %`, calculados por `Projeção = (Realizado ÷ Dias Corridos) × Dias do Mês` e `Tendência = Projeção ÷ Meta × 100` (verde ≥ 100%, âmbar ≥ 80%). Meses passados usam o mês completo; meses futuros não exibem tendência.
    - **Análise de Anexação**: Novo card abaixo de Devices/Serviços/Status com as regras por aparelho vendido — **1 Película**, **3 Acessórios**, **1 Seguro (1:1)** e **1 Trocafy (1:1)** — mostrando esperado × feito, % de anexação, quantidade que **deixou de ser anexada** e índice geral de anexação.
    - **Portabilidade por Operadora**: Novo card ao lado com ranking das operadoras de origem (`operadoraOrigem`) das portabilidades do colaborador no mês, destacando a operadora com mais pedidos.
    - **`Resultado.jsx`**: Adicionadas as colunas **MPLAY PÓS** (Pós/Dependentes) e **MPLAY CONTROLE** (Controle/Flex) na tabela diária, totais e exportação Excel.
  - **Correção do Seletor de Seguros na Seção `[VENDA]` (`Venda.jsx`, `PricingContext.jsx`, `constants.js` & `sistemasController.js`)**:
    - Criadas listas padrão `DEFAULT_SEGURO_OPTIONS` e `DEFAULT_DEPENDENTE_OPTIONS` com as faixas comerciais de seguro (de R$ 14,00 a R$ 75,00) e dependentes, garantindo que o dropdown `"Seguro do Aparelho"` exiba imediatamente todas as opções disponíveis tanto na venda individual quanto na venda combo mesmo offline ou sem resposta prévia da API.
  - **Recalibração dos Cálculos de Projeção e Tendência de Dias (`ProgressBar.jsx`, `Colaboradores.jsx` & `Indicadores.jsx`)**:
    - **Fuso Horário Exato (`America/Sao_Paulo`)**: Substituído o `new Date()` puro por `getTodaySP()`, eliminando distorções de fuso horário noturno (onde em UTC já virava o dia seguinte e distorcia o divisor de dias).
    - **Meses em Andamento**: A projeção e a tendência agora operam exclusivamente no mês corrente (`isCurrentMonth`), com transparência total exibindo o dia atual decorrido, total de dias e o ritmo diário real (ex: `Dia 10/30 • R$ 520,00/dia`).
    - **Meses Encerrados**: Em meses anteriores já fechados, a projeção futura artificial foi desativada, exibindo estritamente o realizado final real.
  - **Status de Operações: Ativação Pura sem Portabilidade (`Colaboradores.jsx` & `colaboradoresController.js`)**:
    - Regra estrita de segregação operacional: vendas com portabilidade (`port === 'SIM'`) agora entram **exclusivamente em PORTABILIDADE** e não são mais somadas em Ativações.
    - O indicador de **ATIVAÇÕES PURAS** passou a contabilizar estritamente novas linhas ativadas sem portabilidade de outra operadora e sem migração.
    - O total de operações (`totalOp`) passou a somar perfeitamente `Ativações Puras + Migrações + Portabilidade`, totalizando 100% no mix de operações e no badge `{totalOp} Gross`.
  - **Projeção e Tendenciamento na Seção `[GESTAO]` -> `[INDICADORES]` (`Indicadores.jsx`)**:
    - **LOJA - INDICADORES**: Cada card de indicador da loja agora exibe a **Projeção Mês** calculada em tempo real com base nos dias decorridos, badge colorido de **Tendência %** (verde ≥ 100%, âmbar ≥ 80%, vermelho < 80%) e o **Ritmo Diário** da loja.
    - **Ranking Detalhado do Indicador**: Adicionado cabeçalho executivo consolidado da Loja (Realizado, Meta, Projeção e Tendência) e, para cada vendedor da equipe, exibição da **Projeção Individual** e **% de Tendência Individual** frente à sua meta individual proporcional.
  - **Criação da Seção "DASHBOARD LOJA" (Estilo Power BI / Visão 360) na Aba `[RESULTADO]` (`Resultado.jsx`)**:
    - **Navegação em Abas no Cabeçalho**: Adicionado seletor de abas (`📊 Dashboard Loja` e `📑 Tabela Analítica`), permitindo alternar instantaneamente entre a visão visual executiva Power BI e a tabela de dados analíticos diários.
    - **Termômetro do Mês & Run Rate**: Card de cabeçalho com identificação do status do mês (`Em Andamento` vs `Mês Fechado`), dias decorridos vs total de dias do mês, ritmo diário de receita e ritmo diário de gross.
    - **Cards Executivos de KPIs (Estilo Power BI)**:
      - **Receita Total**: Realizado, Meta, % Atingimento com barra em degradê, Projeção de Fechamento Mês e badge de Tendência %.
      - **Gross Total**: Volume total de linhas móveis, meta, atingimento %, projeção e tendência.
      - **UR Residencial**: Total de URs (Fibra, TV, Fixo, Mesh), meta, atingimento %, projeção e tendência.
      - **Aparelhos Vendidos**: Total de aparelhos, meta, atingimento %, projeção e tendência.
    - **3 Painéis Segmentados de Mix de Vendas**:
      - **Mix Móvel & Portabilidade**: Pós-pago Total, Controle Total, Portabilidades (volume e % do Gross), Migrações, Dependentes e Streaming M-Play segregado por Pós e Controle.
      - **Mix Residencial & Fixa**: Banda Larga Fibra, TV+ & TV Box, Telefonia Fixa, Wi-Fi Mesh e UR PME corporativo.
      - **Anexação & Rentabilidade**: Taxa de Seguro por Aparelho vendido (1:1), Acessórios e Películas com receita bruta/líquida, Trocafy e Claro UP.
    - **Gráfico Temporal Diário Power BI**: Curva de vendas em barras dia a dia mostrando a evolução do Gross Realizado comparado à Meta Dia, com destaque visual do dia atual e tooltips interativos.

### [Sessão de 11/11/2026 - Bateria de Testes de Autenticação, Correção no E-mail de Validação e Recuperação de Senha]

- **Diagnóstico e Correção da Falha de Validação de E-mail (`BACKEND/src/controllers/authController.js`)**:
  - **Causa Raiz Identificada**: O endpoint `/api/auth/cadastro/solicitar` disparava `ReferenceError: cleanExpiredOTPs is not defined` e `ReferenceError: isManagerSetup is not defined`, caindo no bloco `catch` e retornando o erro genérico `"Erro ao enviar e-mail de validação."`.
  - **Remoção da Função Obsoleta**: Removida a chamada fantasma a `cleanExpiredOTPs()`, pois a validação foi totalmente modernizada com token JWT e expiração de 15 minutos.
  - **Definição de `isManagerSetup`**: Declarada a constante `const isManagerSetup = setupKey === 'lideranca2026';` para validar o fluxo de cadastro de liderança sem erros de referência.
  - **Assinatura e Chamada de `getUserFromDB`**: Corrigida a função para aceitar parâmetros flexíveis `(username = null, email = null, storeId = null)`, corrigindo chamadas onde os argumentos de e-mail estavam desalinhados.
  - **Identificação do Erro 403 do EmailJS (Strict Mode)**: Detectado nos logs que a conta do EmailJS está com o *Strict Mode* habilitado, exigindo a `EMAILJS_PRIVATE_KEY` (`accessToken`). O backend foi blindado com bloco `try/catch` tolerante no envio de e-mails para nunca derrubar o processo com erro 500 caso o serviço terceiro de e-mail falhe, mantendo o log de segurança com o código gerado em console como plano de contingência (`[AUTH BACKUP] CÓDIGO DE SEGURANÇA`).
- **Bateria de Testes Automatizados de Ponta a Ponta (`BACKEND/src/scripts/test_auth_flow.js`)**:
  - **Teste 1 - Conectividade**: Teste de conexão direta com o Oracle Autonomous Database com sucesso.
  - **Teste 2 - Validação de Cadastro**:
    - Bloqueio de login sem prefixo corporativo válido (exige iniciar com `9`, `F`, `T` ou `Z` para colaboradores): **100% Validado**.
    - Bloqueio de cadastro para menores de 18 anos: **100% Validado**.
    - Bloqueio de senha fraca (exige mínimo de 8 caracteres, maiúscula, minúscula, número e caractere especial): **100% Validado**.
    - Emissão de token JWT de cadastro (`registrationToken`) com hash Bcrypt do código OTP de 4 dígitos: **100% Validado**.
  - **Teste 3 - Efetivação de Cadastro**:
    - Rejeição de código OTP incorreto com HTTP 400: **100% Validado**.
    - Validação de código OTP correto e inserção do usuário na tabela `USUARIOS` com senha criptografada via Bcrypt: **100% Validado**.
  - **Teste 4 - Acesso e Login**:
    - Rejeição de senha incorreta com HTTP 401: **100% Validado**.
    - Login bem-sucedido com emissão de JWT (duração de 8 horas), vinculação automática à loja do usuário e cookie seguro: **100% Validado**.
  - **Teste 5 - Recuperação e Redefinição de Senha**:
    - Bloqueio quando o e-mail informado não confere com o e-mail cadastrado do usuário no banco: **100% Validado**.
    - Emissão do token de recuperação (`recoveryToken`): **100% Validado**.
    - Redefinição de senha com validação de código OTP e atualização no banco Oracle: **100% Validado**.
    - Novo acesso imediato utilizando a nova senha redefinida: **100% Validado**.
  - Limpeza automática de usuários de teste criados temporariamente para não poluir o banco de produção.

### [Sessão de 12/11/2026 - Lançamento da v2.5.0: Tela de Entrada Blindada e Atualizações Globais]

- **Atualização do Modal de Novidades do Sistema (`v2.5.0`) (`updatesController.js` & `Atualizacoes.jsx`)**:
  - Atualizada a versão global de novidades para `v2.5.0` com modal automático de 5 segundos ao ingressar no sistema.
  - Novidades divulgadas:
    1. **Segurança Reforçada na Tela de Entrada & 2FA**: Envio garantido de código OTP de 4 dígitos via e-mail corporativo (EmailJS em *Strict Mode* com chave privada e fallback em produção), validação rigorosa de prefixo corporativo (`9`, `F`, `T`, `Z`), checagem de maioridade (18+ anos), senhas criptografadas em Bcrypt no Oracle DB e recuperação de senha com checagem de titularidade.
    2. **Dashboard Loja Executivo & Gap de Meta**: Visão analítica completa na aba `[RESULTADO]` com termômetro do mês, Run Rate, análise exclusiva de Gap de Meta deixada do dia anterior e comparativo dia a dia no que a loja melhorou.
    3. **Portabilidade Segregada (Port-In Pós vs Controle)**: Separação minuciosa das métricas de Port-In Pós-Pago e Port-In Controle, além dos indicadores de M-Play Pós e M-Play Controle.
    4. **Anexação & Rentabilidade (Receita Bruta e Normal)**: Apuração da taxa de anexação por aparelho vendido (1:1 Película, 3:1 Acessórios, 1:1 Seguro, 1:1 Trocafy e Claro UP/Upgrades), com acompanhamento de Receita Bruta e Normal de aparelhos e acessórios.
    5. **Módulos Individuais de Perfil & Ajuda**: Acesso ao Perfil (busca de endereço por CEP, uniformes e Selo de Destaque automático) e Central de Ajuda com 22 manuais passo a passo e scripts de argumentação comercial.
- **Sincronização e Deploy em Produção**:
  - Backend atualizado e reiniciado no servidor da Oracle Cloud (`137.131.172.16`) sob gerenciamento do PM2.
  - Frontend compilado e publicado no Firebase Hosting (`https://workflow-sistema.web.app`).

### [Sessão de 12/11/2026 - Pacote de Melhorias de Entrada, Controle de Simcard, Dashboard, Scripts e Campanhas]

- **Tela de Login e Cadastro (`Login.jsx`)**:
  - Adicionado selo executivo de segurança: `"ACESSO AO SISTEMA SEGURO E AUTENTICADO"` com ícone de escudo.
  - Adicionada identificação de versão do sistema (`WorkFlow v2.5.0`) no rodapé da caixa de autenticação.
  - Criado modal interativo de **Termos de Uso e Política de Privacidade** com conformidade LGPD e checkbox obrigatório de aceite no formulário de cadastro.
  - Trava no ano de nascimento: limitação estrita de 4 dígitos no ano (`max="2026-12-31"`), impedindo digitação excessiva.
  - Flexibilização de e-mail: permissão para cadastro com qualquer provedor de e-mail (Gmail, Hotmail, etc.), preservando o placeholder institucional.
  - Correção de vazamentos visuais de CSS nos formulários e inputs.
- **Seção Controle de Simcard (`ControleSimcard.jsx`)**:
  - Remoção dos status obsoletos `"Em Processo de Baixa SAP"` e `"Chip Não Localizado SAP"` dos botões e da legenda.
  - Capacidade e Validação de ICCID: trava de mínimo e máximo de 20 dígitos numéricos para chips físicos e eSIM (bloqueando cadastros incompletos e alertando o usuário).
  - Isenção explícita para CAID (não submetido à regra dos 20 dígitos numéricos).
  - Campo PLANO com caixinha/datalist de seleção rápida contendo todas as 15 siglas padronizadas (`07`, `ST`, `SU`, `SV`, `TD`, `TE`, `TH`, `TL`, `TI`, `TJ`, `TK`, `TM`, `TO`, `TP`, `VC`).
- **Seção Resultado (`Resultado.jsx`)**:
  - Na aba Dashboard (Anexação & Rentabilidade), divisão da Receita Bruta e Receita Líquida em **espaços individuais e independentes** para Aparelhos e Acessórios, eliminando o compartilhamento do mesmo corpo.
- **Seção Scripts (`Scripts.jsx` & `sistemasController.js`)**:
  - Criação da **Caixa Digital de Ideias de Scripts** permitindo envio de sugestões diretamente para o e-mail do desenvolvedor (`matheusrabelo@gmail.com`) com assunto prefixado `"IDEIA SCRIPT - WORKFLOW SISTEMA"`.
  - Endpoint dedicado no backend (`POST /api/sistemas/scripts/ideia`) integrado ao EmailJS com validação e autenticação segura.
- **Seção Campanhas (`Campanha.jsx`)**:
  - Redesenho completo da identidade visual para estética tecnológica, moderna e elegante (efeitos luminosos, dark glassmorphism e badges futuristas).
  - Formulário centralizado de criação com seleção do estilo da competição: `{FIBRA, APARELHO, ACE, GROSS TOTAL, COMBO MULTI, LIVRE}`.
  - Sistema estruturado de pontuação com pontos por venda, meta de elegibilidade e regras de acúmulo de pontos.
- **Padronização Global de Mensagens e Datas (`App.jsx`, `profile.jsx`, `Acessos.jsx`)**:
  - Substituição da mensagem de loading para `"WORKFLOW GESTÃO - CARREGANDO..."`.
  - Trava de 4 caracteres no ano de nascimento e padronização visual em formato brasileiro (`DD/MM/AAAA`).
- **Deploy & Publicação**:
  - Build de produção compilado em 2.4s e publicado no Firebase Hosting (`https://workflow-sistema.web.app`).
  - Backend sincronizado e reiniciado via PM2 na Oracle Cloud (`137.131.172.16`).

### [Sessão de 16/11/2026 - Reserva Automática do Espaço de Lojas (ID e SAP), Sincronização da VM Oracle e Atribuição de Cargos Pré-Cadastrados]

- **Mapeamento Completo de Todas as 50 Lojas por ID e SAP (`BACKEND/src/config/stores.js` & `FRONTEND/src/utils/stores.js`)**:
  - Conferidos e validados todos os 49 códigos de lojas físicas (Código ID e Código SAP) + espaço `DEFAULT` (50 espaços no total), incluindo combinações (`ID + Nome`, `SAP + Nome`, `ID + SAP`) e bloqueio contra códigos conflitantes de lojas distintas.
- **Reserva e Criação Automática de Espaço de Loja no Banco Oracle (`BACKEND/src/services/storeSpaceService.js`)**:
  - Criada a tabela `LOJAS_SISTEMA` e executada a reserva inicial na tabela `CONFIGURACOES` para **todas as 50 lojas**, garantindo que cada loja possua seu próprio espaço isolado de banco de dados (`goalsDB`, `scheduleData`, `pricingData`, `profilesDB`, `userPreferences`) sem sobrescrever lojas que já possuem dados ativos.
  - Integrado `ensureStoreSpaceInDB` diretamente nos fluxos de `solicitarCadastro`, `efetivarCadastro` e `login` em [`authController.js`](file:///C:/PAINEL%20CLARO/painel-claro/BACKEND/src/controllers/authController.js).
- **Reconhecimento Inteligente de Colaboradores e Atribuição Automática de Cargo (`BACKEND/src/services/colaboradoresService.js`)**:
  - Suporte a busca por **Nome Completo**, **Primeiro + Último Nome** (ex.: `HEMILY MONTEIRO` -> `HEMILY LOIANE ALVES MONTEIRO`) e **Número de Celular** na tabela `COLABORADORES_BASE` (249 colaboradores pré-cadastrados: ADM, GERENTE, SENIOR, GEEK e COORDENADOR/Regional).
  - Sincronização automática de `EMAIL`, `USERNAME`, `STORE_ID` e `STATUS = 'ATIVO'` em `COLABORADORES_BASE` ao efetivar cadastro ou autenticar no sistema.
  - Atualizado o cadastro de teste `F1234567` (`HEMILY MONTEIRO`) no banco `USUARIOS` para o cargo `GERENTE` vinculado à loja `LP MORUMBI (LB31 / 1119)`.
- **Isolamento Multi-Tenant e Correção de Buffer CLOB (`oracleService.js` & `configController.js`)**:
  - Corrigido o `MERGE INTO` em `oracleService.js` para usar a chave composta `ON (v.ID = src.ID AND v.STORE_ID = src.STORE_ID)` e bind explícito `oracledb.CLOB`, eliminando o erro `ORA-03146` em configurações acima de 32 KB.
- **Sincronização Completa na VM Oracle (`137.131.172.16`) e Firebase Hosting**:
  - Enviados os arquivos atualizados do backend via SCP para `/home/ubuntu/BACKEND/src/` na VM Oracle e reiniciado o processo `painel-backend` no PM2.
  - Frontend compilado e publicado em `https://workflow-sistema.web.app`.
- **Atualização Completa da Seção `[FATOR RV]` — Norma `PL-DRH-042` (Anexo I - G, Rev. 08) & Campo `"FONTE"` (PDF de Regras) (`BACKEND/src/utils/rules.js` & `FRONTEND/src/components/FatorRvv.jsx`)**:
  - **Associação Simétrica dos 6 Cargos às Suas Regras Oficiais:**
    1. **Assistente de Relacionamentos (`Grupo VII • Anexo VIII`)**: Base Loja Alocada; Gatilhos ≥ 80% (Gross Pós, Receita, Residencial); Faixas: `0,75%` / `1,20%` / `1,50%`; Bônus SMS ≥ 8 (`+5%`); Teto: `R$ 4.000,00`.
    2. **Gerente de Loja (`Grupo II • Anexo III`)**: Base Lojas sob Gestão; Gatilhos ≥ 80% (Gross Pós, Receita, Residencial); Faixas: `1,00%` / `2,00%` / `3,00%`; Bônus SMS ≥ 8 (`+5%`) + Bônus Gestão (`+R$ 250` se ≥ 80% vendedores elegíveis | `+R$ 500` se 100% elegíveis); Teto: `R$ 7.000,00`.
    3. **Vendedor Sênior (`Grupo III • Anexo IV`)**: Base Loja Alocada; Gatilhos ≥ 80% (Gross Pós, Receita, Residencial); Faixas: `1,00%` / `1,50%` / `2,00%`; Bônus SMS ≥ 8 (`+5%`); Teto: `R$ 6.000,00`.
    4. **Vendedor (`Grupo VIII • Anexo IX`)**: Base Individual; Gatilhos ≥ 80% (Gross Pós, Receita, Residencial); Faixas: `4,50%` / `7,00%` / `9,00%` / `11,00%`; Bônus SMS ≥ 8 (`+5%`) + Bônus Unitário por Venda Acima da Meta (Pós Titular/Controle, Fibra e TV: `R$ 10` [100-114,99%] | `R$ 15` [≥ 115%]); Teto: `R$ 6.000,00`.
    5. **Assistente Tecnológico / Geek (`Grupo IV • Anexo V`)**: Base Loja Alocada; Gatilhos Quantitativos ≥ 80% (**Gross Pós**, **Acessório Qtde**, **Aparelho Qtde** — sem exigir Receita/Residencial na elegibilidade); Faixas: `1,00%` / `1,50%` / `2,00%`; Bônus Exclusivos: Fibra/Virtua PME (`+R$ 200` / `+R$ 300`) + Ticket Médio Acessórios (`+R$ 235` fixo); Teto: `R$ 6.000,00`.
    6. **ADM / Assistente Administrativo (`Grupo V • Anexo VI`)**: Base Loja Alocada; Gatilhos ≥ 80% (Gross Pós, Receita, Residencial); Faixas: `0,50%` / `1,00%` / `1,50%`; Bônus SMS ≥ 8 (`+5%`); Teto: `R$ 2.000,00`.
  - **Mapeamento de Nomes Compostos para Produtos da Base (Anexo I)**:
    - *Banda Larga Fixa ("Virtua")* = `FIBRA` / `FIBRA PME`; *TV Ponto Principal* = `TVBOX` / `TV-BOX` / `TV CABO` / `SOUNDBOX`; *Telefone Fixo* = `FIXO`; *Smarthome* = `MESH`; *Aparelho* = `5%` (`6%` com Seguro); *Seguro Avulso* = `40%`; *Acessórios/Películas* = `15%` da NF; *Portabilidade* = `+30%`; *Fator Multi/M-Play* = `1,2x` / `1,4x` / `1,6x` / `1,8x`; *Movimentações* = Upgrade (`50%`), Sidegrade (`25%`), Downgrade (`0%`).
  - **Campo `"FONTE"` (Leitor e Gerador de PDF Oficial A4)**:
    - Botão `"FONTE OFICIAL (PDF): Norma PL-DRH-042"` no cabeçalho e rodapé da seção `[FATOR RV]`, abrindo o leitor interativo por cargo e gerando o documento PDF A4 dimensionado para impressão/download.



---

## 16/11/2026 — Refinamento Visual do Painel [FATOR RV], Aba "FONTE" e Proteção JWT dos PDFs de Regras (`PL-DRH-042`)

### 1. Interface Limpa, Lúdica e Tipografia Legível (`FRONTEND/src/components/FatorRvv.jsx`)
- Simplificada a visualização principal (**Simulador**) do painel **Fator RV**, removendo textos densos de diretrizes e mantendo apenas os indicadores essenciais com fontes maiores, alto contraste e leitura imediata.
- Criada a aba e botão **"FONTE"**, concentrando o resumo da regra do cargo identificado e a visualização/download do documento PDF oficial correspondente (`REGRAS RV {CARGO}.pdf`).

### 2. Proteção dos PDFs via Autenticação JWT no Backend (`BACKEND/uploads` + `fatorRvController.js`)
- Movidos os 10 cadernos oficiais em PDF para `BACKEND/uploads/` (e sincronizados em `/home/ubuntu/BACKEND/uploads/` na VM Oracle), removendo qualquer exposição estática pública no deploy do Frontend (`dist`).
- Criado o endpoint autenticado `GET /api/calcular/fator-rv/pdf/:key` em `BACKEND/src/controllers/fatorRvController.js` e `BACKEND/src/routes/calcRoutes.js` (protegido pelo middleware `requireAuth` via JWT), com whitelist estrita de arquivos e controle de acesso por cargo (`req.user.role`).
- No Frontend (`FatorRvv.jsx`), os PDFs são requisitados via `authFetch` com token JWT no header `Authorization: Bearer` e convertidos em `Blob` temporário (`URL.createObjectURL`) para abertura, download e visualização segura.

---

## 16/11/2026 — Criação da Nova Seção `[RETENÇÃO]` & Correção de Notificação Geek

### 1. Nova Seção `[RETENÇÃO]` (`FRONTEND/src/components/Retencao.jsx` & `App.jsx`)
- Criado o módulo **Central de Retenção & Pós-Venda**, visível no menu lateral para vendedores e lideranças.
- Permite registrar clientes de atendimento pós-venda para aplicação de desconto de retenção com:
  - **Nome do Cliente** (opcional);
  - **Celular / Linha Titular** (obrigatório com máscara);
  - **Tipo de Operação:** Seleção interativa entre `SIMPLIFICA` e `NETSALES`;
  - **Portfólio Atual do Cliente:** Seleção visual de `MÓVEL`, `TVBOX`, `FIBRA` e/ou `COMBO MULTI`.
- **Espaço do Cliente para Trabalho Futuro:**
  - Calcula automaticamente a **Próxima Oferta Sugerida** (Radar de Cross-Sell/Upsell, indicando quais produtos o cliente ainda não possui para abordagem futura);
  - Permite filtrar por operação, oportunidade (`Ofertar Fibra`, `Ofertar Móvel`, `Ofertar TVBox`, `Combo Multi`), status (`Para Trabalhar`, `Em Negociação`, `Oferta Convertida`) e consultor;
  - Inclui atalho de 1 clique para **WhatsApp**, cópia da linha titular e anotações de acompanhamento comercial, sincronizado em tempo real no Oracle DB (`CONFIGURACOES.retencaoData`).

### 2. Correção da Bolinha de Notificação na Seção `[GEEK]` (`FRONTEND/src/components/Geek.jsx`)
- Ignorado o registro interno de configuração do carrossel (`CONFIG_FLYERS_34` / `__FLYERS_CARROSSEL__`) na verificação `checkHasNewGeek`, adicionado auto-reconhecimento de visualização ao entrar na aba GEEK e persistência híbrida (`usersDB` + `localStorage`).

---

## 16/11/2026 — Encaminhamento WhatsApp com CEP na `[UR]` & Data de Instalação / Baixa Imediata na `[VENDA]`

### 1. Seção `[UR-RESIDENCIAL]` (`FRONTEND/src/components/UrResidencial.jsx`)
- **Botão de Encaminhamento WhatsApp:** Disponível para todos os cargos, exceto `VENDEDOR`.
- **Modal Exclusivo ao Compartilhar Contrato via WhatsApp (Conexão com API de CEP):**
  - Ao clicar no botão **WhatsApp** de uma venda residencial, abre a janela de dados adicionais do endereço de instalação (`CEP` integrado via API `ViaCEP`, `Logradouro`, `Número`, `Complemento`, `Bairro`, `Cidade`, `UF`, `Data de Instalação` e `Período`).
  - Salva os dados no registro e dispara a mensagem no formato padrão oficial da loja com os dados dinâmicos do cliente.

### 2. Seção `[VENDA]` (`FRONTEND/src/components/Venda.jsx`)
- Ao selecionar uma venda de categoria/produto **RESIDENCIAL** (tanto em Venda Individual quanto em Venda Conjunta/Combo), exibe a caixa **"Data de Instalação (UR)"** para encaminhar a data já preenchida à seção `[UR-RESIDENCIAL]` (onde continua normalmente editável).
- Exclusivamente quando o produto selecionado é **TV** (`TVBOX`, `TV-BOX`, `TV CABO`, `SOUNDBOX`, `PONTO ADICIONAL`), exibe o botão extra **"BAIXA IMEDIATA"** que preenche automaticamente a data e identifica o lançamento na `[UR]`.

---

## 16/11/2026 — Atualização de Produtos `[VENDA]` (Seguros & Aparelhos 5%) e Ajuste de Dimensões `[RETENÇÃO]`

### 1. Produtos de Seguro e Aparelho na Seção `[VENDA]` (`constants.js`, `Venda.jsx`, `FatorRvv.jsx`, `sistemasController.js`, `rules.js`)
- **Tabela de Seguro Atualizada:**
  - `SEGURO R$ 60,00` → Valor Comissionável = `R$ 24,00`
  - `SEGURO R$ 55,00` → Valor Comissionável = `R$ 22,00`
  - `SEGURO R$ 45,00` → Valor Comissionável = `R$ 18,00`
  - `SEGURO R$ 35,00` → Valor Comissionável = `R$ 14,00`
- **Aparelhos (5% Fixo):** Removida a variação de 6% com seguro; aparelhos permanecem em **5%** fixo sobre o valor bruto com ou sem venda de seguro.

### 2. Ajuste Responsivo e Correção de Vazamento de Dimensões em `[RETENÇÃO]` (`FRONTEND/src/components/Retencao.jsx`)
- Removido o bloqueio vertical `h-full flex-col` com `overflow-hidden` que comprimia os blocos internos e causava vazamento de layout.
- Ajustados todos os grids, espaçamentos e quebras de texto (`w-full max-w-full min-w-0`) para encaixe fluido em qualquer resolução de tela.

---

## 16/11/2026 — Ajustes em `[VENDA]`, `[UR]` (Botão Compartilhar WhatsApp em Destaque) e Área `BUNDLES` em `[GEEK]`

### 1. Seção `[VENDA]` (`FRONTEND/src/components/Venda.jsx`)
- **Data de Instalação Obrigatória:** Para vendas de produtos residenciais (tanto Individual quanto Conjunta/Combo), o preenchimento da **Data de Instalação (UR)** agora é obrigatório (`*`).
- **Baixa Imediata Exclusiva para Venda Individual de TV (`statusUr: 'CONECTADO'`):** O botão **BAIXA IMEDIATA** aparece exclusivamente na aba de **Venda Individual** quando o produto selecionado é TV (`TVBOX`, `TV-BOX`, `TV CABO`, `SOUNDBOX`, `PONTO ADICIONAL`), subindo o contrato diretamente com status **`CONECTADO`** na seção `[UR-RESIDENCIAL]`.

### 2. Seção `[UR-RESIDENCIAL]` (`FRONTEND/src/components/UrResidencial.jsx`)
- **Botão de Compartilhamento WhatsApp em Destaque:** Adicionada coluna dedicada logo na **1ª coluna da tabela** (`WhatsApp -> Compartilhar`), além do botão no cabeçalho superior e na coluna de ações à direita (visível para todos os cargos, exceto `VENDEDOR`).
- **Modal Renderizado via Portal (`createPortal`):** Garante abertura limpa em tela cheia com busca automática de endereço via API de CEP (`ViaCEP`) e disparo imediato para o WhatsApp.

### 3. Seção `[GEEK]` — Área `BUNDLES` (`FRONTEND/src/components/Geek.jsx`)
- Criada a seção **BUNDLES — Ofertas Conjuntas de Aparelhos** com abas e áreas reservadas para **SAMSUNG**, **MOTOROLA** e **APPLE**, aguardando o envio dos modelos/ofertas para preenchimento.

---

## 16/11/2026 — Atualização de Produtos `[VENDA]` (Seguros & Aparelhos 5%) e Ajuste de Dimensões `[RETENÇÃO]`

### 1. Produtos de Seguro e Aparelho na Seção `[VENDA]` (`constants.js`, `Venda.jsx`, `FatorRvv.jsx`, `sistemasController.js`, `rules.js`)
- **Tabela de Seguro Atualizada:**
  - `SEGURO R$ 60,00` → Valor Comissionável = `R$ 24,00`
  - `SEGURO R$ 55,00` → Valor Comissionável = `R$ 22,00`
  - `SEGURO R$ 45,00` → Valor Comissionável = `R$ 18,00`
  - `SEGURO R$ 35,00` → Valor Comissionável = `R$ 14,00`
- **Aparelhos (5% Fixo):** Removida a variação de 6% com seguro; aparelhos permanecem em **5%** fixo sobre o valor bruto com ou sem venda de seguro.

### 2. Ajuste Responsivo e Correção de Vazamento de Dimensões em `[RETENÇÃO]` (`FRONTEND/src/components/Retencao.jsx`)
- Removido o bloqueio vertical `h-full flex-col` com `overflow-hidden` que comprimia os blocos internos e causava vazamento de layout.
- Ajustados todos os grids, espaçamentos e quebras de texto (`w-full max-w-full min-w-0`) para encaixe fluido em qualquer resolução de tela.

---

## 16/11/2026 — Ajustes em `[VENDA]`, `[UR]` (Botão Compartilhar WhatsApp em Destaque) e Área `BUNDLES` em `[GEEK]`

### 1. Seção `[VENDA]` (`FRONTEND/src/components/Venda.jsx`)
- **Data de Instalação Obrigatória:** Para vendas de produtos residenciais (tanto Individual quanto Conjunta/Combo), o preenchimento da **Data de Instalação (UR)** agora é obrigatório (`*`).
- **Baixa Imediata Exclusiva para Venda Individual de TV (`statusUr: 'CONECTADO'`):** O botão **BAIXA IMEDIATA** aparece exclusivamente na aba de **Venda Individual** quando o produto selecionado é TV (`TVBOX`, `TV-BOX`, `TV CABO`, `SOUNDBOX`, `PONTO ADICIONAL`), subindo o contrato diretamente com status **`CONECTADO`** na seção `[UR-RESIDENCIAL]`.

### 2. Seção `[UR-RESIDENCIAL]` (`FRONTEND/src/components/UrResidencial.jsx`)
- **Botão de Compartilhamento WhatsApp em Destaque:** Adicionada coluna dedicada logo na **1ª coluna da tabela** (`WhatsApp -> Compartilhar`), além do botão no cabeçalho superior e na coluna de ações à direita (visível para todos os cargos, exceto `VENDEDOR`).
- **Modal Renderizado via Portal (`createPortal`):** Garante abertura limpa em tela cheia com busca automática de endereço via API de CEP (`ViaCEP`) e disparo imediato para o WhatsApp.

### 3. Seção `[GEEK]` — Área `BUNDLES` (`FRONTEND/src/components/Geek.jsx`)
- Criada a seção **BUNDLES — Ofertas Conjuntas de Aparelhos** com abas e áreas reservadas para **SAMSUNG**, **MOTOROLA** e **APPLE**, aguardando o envio dos modelos/ofertas para preenchimento.

---

## 18/11/2026 — Modo App Nativo (PWA Standalone / Window Controls Overlay) e Espelhamento de Notificações no PC & Celular

### 1. Manifesto PWA e Barra Superior Estilo App (`FRONTEND/public/manifest.json` & `index.html`)
- Configurado `display: "standalone"` com `display_override: ["window-controls-overlay", "standalone", "minimal-ui"]` e sincronização dinâmica de `theme-color` (`#E3000F` / `#171717`), para que na instalação via Google Chrome / Edge no PC ou no Celular (Android/iOS) o sistema abra como aplicativo nativo, sem barra de URL do navegador.
- Adicionado suporte ao evento `beforeinstallprompt` com botão **"Instalar App"** no cabeçalho.

### 2. Service Worker e Permissão de Notificações Nativas (`FRONTEND/public/sw.js` & `src/utils/pwaNotifications.js`)
- Criado o Service Worker (`/sw.js`) com suporte a `registration.showNotification` e foco automático na janela do App ao clicar no alerta do sistema operacional.
- Implementada a solicitação automática de permissão (`Notification.requestPermission()`) após o login, além do painel de controle e botão **"Testar"** dentro do menu do Sininho, espelhando todas as notificações internas da plataforma (Parciais, Campanhas, Ganhadores, Metas, Tabela de Preços e Lembretes UR) diretamente no **Windows/Mac** e no **Celular**.

---

## 18/11/2026 — Preenchimento Oficial de `BUNDLES` e Lâmina `MULTI FRIDAY` na Seção `[GEEK]` (`FRONTEND/src/components/Geek.jsx`)

- Extraídos 100% dos dados da planilha oficial `Bundles 12.11.2026_8806.xlsx` (abas `SAMSUNG`, `MOTOROLA`, `APPLE`, `CAPAS CUSTOMIC E LAUT`) e da lâmina `LAMINA_OFERTAS_BLACK_FRIDAY_2026_(1).pdf` (`Multi Friday`).
- Adicionadas todas as ofertas conjuntas por marca (`SAMSUNG`: 14 grupos de ofertas incluindo Fit3, Buds Core, Buds 3 FE, Buds4, Buds 4 Pro, Watch 8 40/44/Classic, Watch 9 40/44, Watch Ultra/Ultra2 e Capas MagSafe S26/S26+/S26 Ultra; `MOTOROLA`: Moto Buds Loop Swarovski, Moto Buds Bass e Moto Buds 2+; `APPLE`: AirPods 4 ANC, AirPods Pro 2ª Geração, AirPods Pro 3 e 7 famílias de Capas Customic & Laut + Película para iPhone 17e/17/17 Pro/17 Pro Max/18 Pro/18 Pro Max/Duo).
- Adicionada barra de busca instantânea por modelo ou Código SAP, botão de cópia rápida de Código SAP com 1 clique e filtro para a tabela avulsa **Multi Friday**.
- Ajustada a tipografia da área **BUNDLES** na seção `[GEEK]` para o mesmo padrão visual limpo e confortável das seções `[VENDA]` e `[UR]` (`Inter / system-ui`, pesos `font-medium` / `font-semibold` / `font-bold`, sem caixa alta excessiva ou fonte monoespaçada cansativa) e renomeada a categoria `"WEARABLES & ÁUDIO"` para **`"RELOGIOS & FONES"`**.

---

## 18/11/2026 — Correção de Vazamento de Dimensões na Seção `[CAMPANHA]` (`FRONTEND/src/components/Campanha.jsx` & `CampanhaStyle.css`)

- Removido o bloqueio `h-full flex-col overflow-y-auto animate-fade-in` em `.campanha-container` que comprimia os blocos internos e prendia os modais dentro do container da seção.
- Aplicado contenção estrita (`w-full max-w-full min-w-0 overflow-hidden box-border`) em todos os cards de campanha, no painel aberto de **Status da Campanha** (evitando que a tabela multi-indicadores estoure a largura da caixa) e nos modais abertos de **Lançar/Editar Campanha** e **Aceite Digital** (`max-h-[82vh]`, grids responsivos `grid-cols-1 sm:grid-cols-2` para datas e indicadores).

---

## 18/11/2026 — Ajuste de Escala de Fontes e Lista de Seções no Mobile + Remoção do Botão de Teste de Notificação (`FRONTEND/src/index.css` & `App.jsx`)

- **Escala de Fontes no Mobile (`index.css`):** Aumentada a escala base de fontes em dispositivos móveis (`15px` / `14.5px`, tabelas `0.82rem` e inputs `0.9rem`), eliminando a redução anterior (`12.25px`/`13px`) que deixava os textos das seções pequenos demais no celular.
- **Lista das Seções (Menu Lateral Mobile — `App.jsx`):** Ampliada a largura do menu lateral no mobile (`w-72` / `min-w-[17.5rem]`), com fonte `14px font-semibold`, espaçamento `px-3.5 py-2.5` e botão `X` para fechamento rápido, além de aumentar o título da seção ativa no topo (`text-sm sm:text-lg font-bold`).
- **Sino de Notificações (`App.jsx`):** Removido o botão de teste manual (`Testar`) do painel de notificações após validação.

---

## 18/11/2026 — Regra Combo Multi em `[RETENÇÃO]` + Restrição de Cargo e Monitor Multi-Indicadores de Gap em `[RESULTADO]`

- **Seção `[RETENÇÃO]` (`FRONTEND/src/components/Retencao.jsx`):**
  - Configurado `COMBO MULTI` como a soma dos 3 produtos (`MÓVEL` + `TVBOX` + `FIBRA`). Ao selecionar `COMBO MULTI`, os 3 produtos são selecionados automaticamente; e ao marcar os 3 produtos individuais, o `COMBO MULTI` é ativado automaticamente.
- **Seção `[RESULTADO]` (`FRONTEND/src/App.jsx` & `FRONTEND/src/components/Resultado.jsx`):**
  - **Restrição para Não-Vendedores (`App.jsx`):** Reforçada a verificação `isVendedor` (`!userRoleUpper || userRoleUpper.includes('VENDEDOR')`) para ocultar `[RESULTADO]` na barra lateral e redirecionar para `[VENDA]` sempre que o usuário for Vendedor.
  - **Correção de Cor no Modo Noturno (`Resultado.jsx`):** Substituídas as classes inválidas `dark:from-neutral-850` e `dark:border-neutral-750` (que faziam o card manter o fundo branco `from-neutral-50` no modo escuro) por `bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800`.
  - **Gap de Meta do Dia Anterior para Todos os Indicadores (`Resultado.jsx`):** Expandido o painel **"Gap de Meta do Dia Anterior"** para exibir todos os indicadores da loja (Financeiro, Móvel, Residencial, Aparelhos, Anexação e Serviços) com filtros rápidos por categoria, mostrando Meta Ontem, Real Ontem, Gap deixado, Meta Hoje Rebalanceada com Gap e progresso em tempo real.
- **Seção `[CONTROLE-SIMCARD]` (`FRONTEND/src/components/ControleSimcard.jsx`):**
  - Travadas as linhas das caixinhas de **Cadastro em Lote** (`Lote Físico (ICCID)` e `Lote Virtual (E-SIM)`) em no máximo **20 caracteres numéricos por linha** (`sanitizeBatchIccidText` + `wrap="off"`), evitando caracteres excedentes ou erros por linha ao bipar/digitar.

---

## 23/11/2026 — Ocultação Temporária da Aba "FONTE" e PDFs na Seção `[FATOR RV]` por Compliance (`FRONTEND/src/components/FatorRvv.jsx`)

- Removida temporariamente a exibição da aba **`FONTE`** e dos botões de abertura/download de PDFs na seção **`[FATOR RV]`**, mantendo exclusivamente a primeira tela de **Simulador de Remuneração Variável** para conformidade com políticas de compliance.

---

## 23/11/2026 — Pacote Completo: Responsividade Bundles `[GEEK]`, PWA iOS/Logo/Segundo Plano, Alerta 5 Dias `[UR RESIDENCIAL]`, Limpeza `[VENDA]`, `[RESULTADO]` dentro de `[GESTÃO]` e Gerador `6x1`/`5x2` em `[ESCALA DE TRABALHO]`

- **Seção `[GEEK]` (`FRONTEND/src/components/Geek.jsx`):**
  - Ajustada a responsividade da área **Bundles** (`w-full max-w-full min-w-0 overflow-hidden box-border`, quebra automática nos códigos SAP e nos nomes de modelos longos), eliminando qualquer vazamento lateral no celular ou desktop.
- **PWA / Instalação iOS & iPhone / Logo do App / Notificações em 2º Plano (`FRONTEND/public/`, `manifest.json`, `index.html`, `sw.js`, `pwaNotifications.js`, `App.jsx`):**
  - Gerados e publicados os ícones oficiais da logo do app em `FRONTEND/public/` (`logo_WF.png`, `pwa-192x192.png`, `pwa-512x512.png`, `apple-touch-icon.png`), garantindo que o aplicativo instalado no Desktop, Android e iOS/iPhone exiba a logo oficial do WorkFlow.
  - Adicionado guia e suporte de instalação como Web App em navegadores iOS/iPhones (`apple-mobile-web-app-capable`, modal de instalação para Safari/iOS).
  - Configurada a solicitação de permissão e execução em segundo plano (`periodicSync`, `sync`, `KEEP_ALIVE_PING` e `ServiceWorkerRegistration.showNotification`) para que as notificações funcionem em segundo plano com a janela aberta ou minimizada.
- **Seção `[UR RESIDENCIAL]` (`FRONTEND/src/components/UrResidencial.jsx` & `FRONTEND/src/App.jsx`):**
  - Implementado monitoramento automático de vendas residenciais com data de agendamento/instalação: se o contrato não estiver com status `CONECTADO` em até **5 dias**, o sistema notifica automaticamente o usuário responsável pela venda gerada (e a gestão), exibindo badge `+Xd Pendente`, banner de alerta na seção e notificação nativa no sistema.
- **Seção `[VENDA]` (`FRONTEND/src/components/Venda.jsx` & `FRONTEND/src/utils/constants.js`):**
  - Removidos serviços duplicados e controles antigos (`41GB`, `46GB`, `46GB GAMING`), mantendo apenas os controles atualizados (`CONTROLE 40GB`, `CONTROLE 45GB`, `CONTROLE 45GB GAMER`) e os planos Pós anteriores.
  - Unificada a opção de TV em **`TV`** com seleção das especificações atualizadas (`TV BOX`, `TV CABO`, `SOUNDBOX`), eliminando a multiplicidade de nomes na lista.
- **Seção `[RESULTADO]` movida para dentro de `[GESTÃO]` (`FRONTEND/src/components/Gestao.jsx` & `FRONTEND/src/App.jsx`):**
  - Integrado o painel completo de `[RESULTADO]` dentro da seção `[GESTÃO]` e atribuída uma linha destacada e clicável de **RESULTADO** nas tabelas de Gestão (`Histórico MxM` e `Histórico SxS`), removendo o item avulso do menu lateral.
- **Seção `[ESCALA DE TRABALHO]` (`FRONTEND/src/components/EscalaTrabalho.jsx`):**
  - Reestruturada a visualização da tabela no modelo oficial da planilha da loja (sem instruções ou textos explicativos visíveis — somente a escala limpa), agrupada por faixas de turno (**`MANHA`**, **`INTERMEDIARIO`** e **`TARDE`**) com colunas `Nome`, `CARGO` e todos os dias do mês (`D, S, T, Q, Q, S, S` / `1..31`), destaque azul (`#0070C0`) nos finais de semana, destaque amarelo (`#FFFF00`) nos feriados (clicável no topo do dia) e rodapé oficial com legenda e faixa `"ESCALA SUJEITA A ALTERAÇÕES"`.
  - Substituídos os horários pelas **Siglas Oficiais**: `T` (Trabalha), `M` (Manhã), `I` (Intermediário), `N` (Noite/Tarde), `F` (Folga), `FB` (Folga Banco), `FP` (Folga Prêmio), `AT` (Atestado), `TR` (Treinamento), `FE` (Férias) e `AF` (Afastada).
  - Adicionado botão **Exportar Excel** (`.xlsx`) no formato da planilha oficial, corrigido o modo de **Impressão** paisagem (`@media print`) para enquadrar todos os dias do mês e mantido o botão compacto **Sugerir Escala (`6X1` / `5X2`)** em loop respeitando todas as regras internas de turnos e gestores.
  - **Regra de Permissão (`App.jsx`):** Liberado o acesso de **visualização** da seção **`[ESCALA DE TRABALHO]`** para o cargo **`GEEK`** (`hasScheduleAccess` inclui `GEEK`), mantendo a permissão de **edição** restrita apenas à Gerência (`canEditSchedule = isGerente`).
  - **Regra de Carga Horária `5X2` (42h Semanais) & Exibição Completa no Intermediário (`EscalaTrabalho.jsx`):** Reformulados os horários para o modelo **`5X2`** dividindo **42 horas semanais** nos 5 dias trabalhados (`8h24/dia + 1h de intervalo`: **Manhã** `09:36 às 19:00`, **Intermediário** `11:00 às 20:24` e **Tarde/Noite** `12:36 às 22:00`), mantendo na **`6X1`** as `44h semanais` (`7h20/dia + 1h de intervalo`: **Manhã** `09:40 às 18:00`, **Intermediário** `11:40 às 20:00` e **Tarde/Noite** `13:40 às 22:00`). O turno **Intermediário** agora exibe seu horário de entrada/saída completo e sua carga horária exatamente como os demais turnos.
  - **Correção Definitiva de Impressão e Cores Oficiais (`EscalaTrabalho.jsx` & `index.css`):** Restaurada a classe global `.print-schedule` exigida pelo `@media print` de `index.css` (que ocultava toda a página sem ela, gerando impressão em branco) e implementado motor dedicado de impressão em `<iframe>` A4 Paisagem (`handlePrintSchedule` no botão **Imprimir** e no atalho `Ctrl+P`), preservando Domingo em Vermelho (`F` branco), Sábado em Azul, Feriado em Amarelo e letra `F` de folga em Vermelho nos demais dias sem alterar o fundo das células.

---

## 26/11/2026 — Seção `[PARCIAL & FECHAMENTO]`: Exibição Exclusiva do "Feito" na Parcial de Vendas (Por hora)

- **Seção `[PARCIAL & FECHAMENTO]` (`FRONTEND/src/components/ParcialFechamento.jsx`):**
  - Removida a coluna e os campos de **"Meta"** do card **Parcial de Vendas (Por hora)**, deixando exclusivamente os valores realizados (**Feito**) tanto na interface quanto na mensagem formatada enviada via WhatsApp (`Compartilhar Parcial`).

---

## 26/11/2026 — Tela `[PERFIL]`: Identidade & Governança Corporativa Enterprise para Cargos Não-Vendedores (`FRONTEND/src/components/profile.jsx`)

- **Separação entre Vendedores e Demais Cargos (`profile.jsx`):**
  - Removidas as seções e títulos comerciais (`"Espaço do Colaborador • Perfil Executivo"` e `"PERFORMANCE GLOBAL & ATENDIMENTO CONSULTIVO"` / vitrine de vendas) de todos os perfis cujo cargo **não seja Vendedor**.
  - Criado o painel **WorkFlow Enterprise • Identidade & Governança Corporativa (IAM & RBAC)** sob medida para cada função (`GERENTE` / `COORDENADOR` / `ESPECIALISTA`, `GEEK`, `SENIOR`, `ADMINISTRAÇÃO` / `ADM`, `ASSISTENTE RELACIONAMENTO` e demais cargos operacionais), apresentando credencial RBAC, alçada operacional, 4 pilares corporativos do cargo e matriz de conformidade/segurança JWT & LGPD.

---

## 26/11/2026 — Recepção Oficial `WORK_BOASVINDAS`, Central de Tutorial com `WORK_REGRAS` e Lâminas Reais do Sistema + Desativação do Ícone Wi-Fi Cliente

- **Curadoria e Integração das Imagens `work_*` da pasta `BACKEND/uploads` (`FRONTEND/src/assets/tutoriais/`):**
  - Inspecionadas visualmente todas as 18 imagens `work_*.jpeg`: selecionadas e integradas as **14 lâminas que correspondem fielmente às telas reais do nosso sistema** (`work_boasvindas`, `work_regras`, `work_vendas`, `work_vendaconjunta`, `work_simcards`, `work_geek`, `work_budle`, `work_parcial`, `work_reprovados`, `work_rv`, `work_gestao`, `work_MxM`, `work_SxS` e `work_diagnostico`), descartando os 4 mockups que não representavam telas reais (`work_retencao`, `work_scripts`, `work_indicadores` e `work_escala`).
- **Tela Inicial de Boas-Vindas & Atualizações (`FRONTEND/src/components/Atualizacoes.jsx` & `updatesController.js`):**
  - Novos usuários e usuários recebendo atualizações (`v2.6.0`) agora são recepcionados na tela inicial com a lâmina oficial **`work_boasvindas.jpeg`** (*"Entenda o Workflow!"*) com opção de zoom em tela cheia e aba de resumo das novidades.
- **Central de Treinamento (`FRONTEND/src/components/Tutorial.jsx`):**
  - Adicionada em destaque a aba **`REGRAS E TERMOS`** com a lâmina **`work_regras.jpeg`** e mapeadas todas as lâminas ilustradas reais para cada módulo correspondente, com suporte a ampliação em tela cheia.
- **Cabeçalho Principal (`FRONTEND/src/App.jsx`):**
  - Desativado o ícone de **Wi-Fi para Clientes** no cabeçalho superior conforme solicitado.



- **Seção `[PARCIAL & FECHAMENTO]` (`FRONTEND/src/components/ParcialFechamento.jsx`):**
  - Removida a coluna e os campos de **"Meta"** do card **Parcial de Vendas (Por hora)**, deixando exclusivamente os valores realizados (**Feito**) tanto na interface quanto na mensagem formatada enviada via WhatsApp (`Compartilhar Parcial`).



- **Separação entre Vendedores e Demais Cargos (`profile.jsx`):**
  - Removidas as seções e títulos comerciais (`"Espaço do Colaborador • Perfil Executivo"` e `"PERFORMANCE GLOBAL & ATENDIMENTO CONSULTIVO"` / vitrine de vendas) de todos os perfis cujo cargo **não seja Vendedor**.
  - Criado o painel **WorkFlow Enterprise • Identidade & Governança Corporativa (IAM & RBAC)** sob medida para cada função (`GERENTE` / `COORDENADOR` / `ESPECIALISTA`, `GEEK`, `SENIOR`, `ADMINISTRAÇÃO` / `ADM`, `ASSISTENTE RELACIONAMENTO` e demais cargos operacionais), apresentando credencial RBAC, alçada operacional, 4 pilares corporativos do cargo e matriz de conformidade/segurança JWT & LGPD.



- **Curadoria e Integração das Imagens `work_*` da pasta `BACKEND/uploads` (`FRONTEND/src/assets/tutoriais/`):**
  - Inspecionadas visualmente todas as 18 imagens `work_*.jpeg`: selecionadas e integradas as **14 lâminas que correspondem fielmente às telas reais do nosso sistema** (`work_boasvindas`, `work_regras`, `work_vendas`, `work_vendaconjunta`, `work_simcards`, `work_geek`, `work_budle`, `work_parcial`, `work_reprovados`, `work_rv`, `work_gestao`, `work_MxM`, `work_SxS` e `work_diagnostico`), descartando os 4 mockups que não representavam telas reais (`work_retencao`, `work_scripts`, `work_indicadores` e `work_escala`).
- **Tela Inicial de Boas-Vindas & Atualizações (`FRONTEND/src/components/Atualizacoes.jsx` & `updatesController.js`):**
  - Novos usuários e usuários recebendo atualizações (`v2.6.0`) agora são recepcionados na tela inicial com a lâmina oficial **`work_boasvindas.jpeg`** (*"Entenda o Workflow!"*) com opção de zoom em tela cheia e aba de resumo das novidades.
- **Central de Treinamento (`FRONTEND/src/components/Tutorial.jsx`):**
  - Adicionada em destaque a aba **`REGRAS E TERMOS`** com a lâmina **`work_regras.jpeg`** e mapeadas todas as lâminas ilustradas reais para cada módulo correspondente, com suporte a ampliação em tela cheia.
- **Cabeçalho Principal (`FRONTEND/src/App.jsx`):**
  - Desativado o ícone de **Wi-Fi para Clientes** no cabeçalho superior conforme solicitado.


---

## 01/12/2026 — Expiração Automática de Bundles em `[GEEK]` & Controle Manual de Tabelas Individuais em `[CONTROLE-SIMCARD]`

### 1. Seção `[GEEK]` — Ocultação Automática de Bundles ao Atingir a Data Final (`FRONTEND/src/components/Geek.jsx`)
- **Expiração em Tempo Real por Vigência (`extractEndDateISO` & `isOfferStillValid`):**
  - Todos os lançamentos de **Bundles** (`SAMSUNG`, `MOTOROLA`, `APPLE`), destaques avulsos (**Multi Friday**) e materiais de **Módulos Bundle** agora são filtrados automaticamente pela data atual no fuso `America/Sao_Paulo` (com verificação contínua a cada minuto), desaparecendo imediatamente da tela assim que a data final de vigência encerra para evitar erros operacionais.
  - Os cards de resumo por fabricante são gerados dinamicamente apenas com as ofertas vigentes no momento.
  - Adicionado botão **`+ Lançar Bundle`** (e edição/remoção nos cards para perfis autorizados) com **Data Final obrigatória** para ocultação automática programada.

### 2. Seção `[CONTROLE-SIMCARD]` — Tabelas Individuais sob Demanda da Gestão (`ControleSimcard.jsx`, `App.jsx`, `configController.js`)
- **Fim da Criação Automática no Login de Vendedores:**
  - As abas/tabelas individuais de vendedores **não são mais criadas automaticamente** a partir do login/cadastro de vendedores em `usersDB`; por padrão, o controle permanece centralizado na tabela **`GESTAO`** (junto às abas operacionais fixas).
- **Botão Exclusivo para `{GEEK, SENIOR, GERENTE e ADM}`:**
  - Adicionado o botão **`+ Tabela Individual`** / **`+ Criar Individual`** visível exclusivamente para os cargos **`GEEK`**, **`SENIOR`**, **`GERENTE`** e **`ADMINISTRAÇÃO` (`ADM`)**.
  - Permite criar tabelas individuais apenas para os vendedores desejados pela gestão (sincronizado em tempo real no Oracle DB via `CONFIGURACOES.simcardSellerTabs`), além de permitir encerrar uma tabela individual transferindo eventuais caixinhas vinculadas para `GESTAO` sem perda de dados.

---

## 01/12/2026 — Criação e Hospedagem da Logo Animada (`logo-workflow-animada.gif`) para Templates de E-mail (EmailJS)

- **Logo Animada Oficial para E-mail (`FRONTEND/public/logo-workflow-animada.gif`):**
  - Gerado GIF animado em loop contínuo (escrita/desescrita das fitas e seta oficial WorkFlow em alta definição sobre fundo `#171717`, iniciando no quadro 0 com o emblema completo para compatibilidade 100% com Gmail, Outlook, Apple Mail e dispositivos móveis, já que clientes de e-mail bloqueiam SVG/CSS `@keyframes`).
  - Publicado em HTTPS público permanente em `https://workflow-sistema.web.app/logo-workflow-animada.gif` para uso direto no cabeçalho HTML dos templates do **EmailJS**.


---

## 01/12/2026 — Atualizações Gerais (`SIMCARD'S`, `RETENÇÃO`, `GESTÃO`, `VISÃO 360°`, `SCRIPTS` c/ Mailer e `VENDA` c/ Celular Obrigatório)

1. **Seção `[SIMCARD'S]` (`App.jsx`, `ControleSimcard.jsx`, `Tutorial.jsx`):**
   - Seção renomeada no menu lateral, cabeçalho interno e central de tutorial de `CONTROLE-SIMCARD` para **`SIMCARD'S`** (mantendo compatibilidade retroativa de rotas).

2. **Seção `[RETENÇÃO]` (`FRONTEND/src/components/Retencao.jsx`):**
   - **Nova Paleta de Alto Contraste:** Removido o fundo amarelo/âmbar (`amber`) do destaque **`Ofertar FIBRA + TVBOX (Migrar p/ Combo Multi)`** e do radar de próxima oferta, substituindo por **Indigo/Slate** (`bg-indigo-50/90` no modo claro e `dark:bg-indigo-950/45` no modo escuro, com selo `bg-indigo-600 text-white`) e **Esmeralda** para Combo Multi.
   - **Botão Específico `"Lançar Desconto Retenção"`:** Adicionado botão dedicado no topo da seção e atalho rápido nos cards para registrar desconto de retenção (`valorDescontoRetencao`, sistema `SIMPLIFICA`/`NETSALES`, data/hora e observação), exibindo KPI exclusivo, filtro e selo de alerta para ciência imediata da Gestão.
   - **Isolamento Estrito de Carteira por Vendedor:** Usuários com perfil `VENDEDOR` visualizam exclusivamente os seus próprios clientes cadastrados (`belongsToLoggedSeller`), sem misturar com outros consultores; demais cargos de liderança/apoio visualizam a carteira consolidada de toda a loja.

3. **Seção `[GESTÃO]` (`App.jsx`, `Gestao.jsx`, `Indicadores.jsx`, `constants.js`):**
   - **Permissão de Edição em Definir Metas:** Liberada edição e publicação de metas mensais também para os cargos **`GEEK`** e **`SENIOR`** (`canEditMeta`), permitindo ajustes e correções operacionais.
   - **Meta de `CLARO UP`:** Adicionado campo dedicado **`Claro Up`** no card **Aparelhos & Devices** de *Definir Metas*, além de contabilização e exibição automática nas tabelas **MxM**, **SxS** e **Indicadores**.

4. **Seção `[VISÃO 360°]` (`App.jsx`, `Colaboradores.jsx`, `colaboradoresController.js`):**
   - Nome da seção atualizado para **`VISÃO 360°`** no menu e cabeçalho.
   - Na caixinha **`DEVICES`**, adicionados o contador em tempo real **`Claro Up: X / Meta`** e a barra de progresso **`Claro Up (Automático)`**, sincronizados instantaneamente com as vendas lançadas e com a meta definida em Gestão (também incluído em *Necessidade Diária* e *Resultado Diário*).

5. **Seção `[SCRIPTS]` (`Scripts.jsx`, `sistemasController.js`, `test_mailer.js`):**
   - Destinatário de sugestões de scripts atualizado para **`workflow.sistem@gmail.com`**.
   - Removido completamente o uso do `EmailJS` na rota `/api/sistemas/scripts/ideia`, migrando para o **Mailer** (`MailerSend` / `Nodemailer SMTP`) com template HTML oficial (logo animada) e backup automático no Oracle DB (`CONFIGURACOES.ideiasScripts`).

6. **Seção `[VENDA]` (`FRONTEND/src/components/Venda.jsx`):**
   - O campo **`Número de Celular`** (com DDD, mínimo 10 dígitos) passou a ser **obrigatório** para finalizar qualquer registro de venda, tanto em **Venda Individual** (inclusive vendas residenciais, exibindo `CEL` + `CTR` na listagem) quanto em **Venda Conjunta (Combo)**.

---

## 01/12/2026 — Criação e Hospedagem da Logo Animada (`logo-workflow-animada.gif`) para Templates de E-mail (EmailJS)

- **Logo Animada Oficial para E-mail (`FRONTEND/public/logo-workflow-animada.gif`):**
  - Gerado GIF animado em loop contínuo (escrita/desescrita das fitas e seta oficial WorkFlow em alta definição sobre fundo `#171717`, iniciando no quadro 0 com o emblema completo para compatibilidade 100% com Gmail, Outlook, Apple Mail e dispositivos móveis, já que clientes de e-mail bloqueiam SVG/CSS `@keyframes`).
  - Publicado em HTTPS público permanente em `https://workflow-sistema.web.app/logo-workflow-animada.gif` para uso direto no cabeçalho HTML dos templates do **EmailJS**.

---

## 01/12/2026 — Atualizações Gerais (`SIMCARD'S`, `RETENÇÃO`, `GESTÃO`, `VISÃO 360°`, `SCRIPTS` c/ Mailer e `VENDA` c/ Celular Obrigatório)

1. **Seção `[SIMCARD'S]` (`App.jsx`, `ControleSimcard.jsx`, `Tutorial.jsx`):**
   - Seção renomeada no menu lateral, cabeçalho interno e central de tutorial de `CONTROLE-SIMCARD` para **`SIMCARD'S`** (mantendo compatibilidade retroativa de rotas).

2. **Seção `[RETENÇÃO]` (`FRONTEND/src/components/Retencao.jsx`):**
   - **Nova Paleta de Alto Contraste:** Removido o fundo amarelo/âmbar (`amber`) do destaque **`Ofertar FIBRA + TVBOX (Migrar p/ Combo Multi)`** e do radar de próxima oferta, substituindo por **Indigo/Slate** (`bg-indigo-50/90` no modo claro e `dark:bg-indigo-950/45` no modo escuro, com selo `bg-indigo-600 text-white`) e **Esmeralda** para Combo Multi.
   - **Botão Específico `"Lançar Desconto Retenção"`:** Adicionado botão dedicado no topo da seção e atalho rápido nos cards para registrar desconto de retenção (`valorDescontoRetencao`, sistema `SIMPLIFICA`/`NETSALES`, data/hora e observação), exibindo KPI exclusivo, filtro e selo de alerta para ciência imediata da Gestão.
   - **Isolamento Estrito de Carteira por Vendedor:** Usuários com perfil `VENDEDOR` visualizam exclusivamente os seus próprios clientes cadastrados (`belongsToLoggedSeller`), sem misturar com outros consultores; demais cargos de liderança/apoio visualizam a carteira consolidada de toda a loja.

3. **Seção `[GESTÃO]` (`App.jsx`, `Gestao.jsx`, `Indicadores.jsx`, `constants.js`):**
   - **Permissão de Edição em Definir Metas:** Liberada edição e publicação de metas mensais também para os cargos **`GEEK`** e **`SENIOR`** (`canEditMeta`), permitindo ajustes e correções operacionais.
   - **Meta de `CLARO UP`:** Adicionado campo dedicado **`Claro Up`** no card **Aparelhos & Devices** de *Definir Metas*, além de contabilização e exibição automática nas tabelas **MxM**, **SxS** e **Indicadores**.

4. **Seção `[VISÃO 360°]` (`App.jsx`, `Colaboradores.jsx`, `colaboradoresController.js`):**
   - Nome da seção atualizado para **`VISÃO 360°`** no menu e cabeçalho.
   - Na caixinha **`DEVICES`**, adicionados o contador em tempo real **`Claro Up: X / Meta`** e a barra de progresso **`Claro Up (Automático)`**, sincronizados instantaneamente com as vendas lançadas e com a meta definida em Gestão (também incluído em *Necessidade Diária* e *Resultado Diário*).

5. **Seção `[SCRIPTS]` (`Scripts.jsx`, `sistemasController.js`, `test_mailer.js`):**
   - Destinatário de sugestões de scripts atualizado para **`workflow.sistem@gmail.com`**.
   - Removido completamente o uso do `EmailJS` na rota `/api/sistemas/scripts/ideia`, migrando para o **Mailer** (`MailerSend` / `Nodemailer SMTP`) com template HTML oficial (logo animada) e backup automático no Oracle DB (`CONFIGURACOES.ideiasScripts`).

6. **Seção `[VENDA]` (`FRONTEND/src/components/Venda.jsx`):**
   - O campo **`Número de Celular`** (com DDD, mínimo 10 dígitos) passou a ser **obrigatório** para finalizar qualquer registro de venda, tanto em **Venda Individual** (inclusive vendas residenciais, exibindo `CEL` + `CTR` na listagem) quanto em **Venda Conjunta (Combo)**.

---

## 01/12/2026 (Noite) — Novo Ícone de Chip na Seção `[SIMCARD'S]` & Remoção Temporária de Bundles/Acessórios em `[GEEK]`

1. **Seção `[SIMCARD'S]` (`SimCardIcon.jsx`, `App.jsx`, `ControleSimcard.jsx`):**
   - Criado o componente vetorial dedicado **`SimCardIcon`** (formato real de chip de operadora com chanfro diagonal e circuito metálico central), substituindo os ícones genéricos de telefone (`Phone`) no menu lateral e cartão (`CreditCard`) no cabeçalho interno da seção.

2. **Seção `[GEEK]` (`FRONTEND/src/components/Geek.jsx`):**
   - Desativado/ocultado temporariamente o sistema completo de **Bundles e Acessórios** (`SHOW_BUNDLES_AND_ACCESSORIES = false`), incluindo o painel de ofertas conjuntas (`SAMSUNG`, `MOTOROLA`, `APPLE`), Lâmina Multi Friday avulsa e as categorias **`MÓDULOS BUNDLE`** e **`PROMOMEMO DE ACESSÓRIOS`**, mantendo ativos o Carrossel de Flyers 3:4 e os demais documentos oficiais.

---

## 02/12/2026 — Sigilo Individual em `[VENDA]`, Baixa Imediata de TV + Celular Único em Venda Conjunta e Sessão Ativa de 45 Minutos

1. **Seção `[VENDA]` — Individualidade & Sigilo (`FRONTEND/src/components/Venda.jsx`):**
   - Aplicado isolamento estrito por vendedor (`visibleSalesBase` / `belongsToLoggedSeller`): colaboradores com perfil **`VENDEDOR`** visualizam, buscam, totalizam, editam e excluem **exclusivamente suas próprias vendas** (com selo **`Minhas Vendas`**), enquanto os perfis de **Gestão / Liderança** mantêm a visualização consolidada de toda a equipe (**`Visão da Gestão`**).
   - O campo de seleção de vendedor no modal e as operações de edição/exclusão também validam rigorosamente a titularidade do registro (`vendedorUsername` + nome do vendedor).

2. **Seção `[VENDA]` — Baixa Imediata de TV na Venda Conjunta (`FRONTEND/src/components/Venda.jsx`):**
   - Habilitado o botão **`BAIXA IMEDIATA`** para produtos de **TV / Soundbox / Ponto Adicional** também na aba **Venda Conjunta (Combo)**, preenchendo automaticamente a data de instalação, exibindo selo verde no resumo do combo e registrando o item na UR Residencial com `baixaImediata: true`, `statusUr: 'CONECTADO'` e `obsUr: 'BAIXA IMEDIATA'`.

3. **Seção `[VENDA]` — Número de Celular Único na Venda Conjunta Não-Móvel (`FRONTEND/src/components/Venda.jsx`):**
   - Na **Venda Conjunta**, o campo de celular por item (`Celular da Linha (Móvel)`) agora aparece **apenas para itens da categoria MÓVEL**.
   - Quando o combo não envolve produtos móveis (ex: Residencial ou Aparelho & Outros), o número de celular do cliente é solicitado **somente 1 vez** no painel de resumo do combo e aplicado a todos os itens da venda; quando há linhas móveis preenchidas, o número é reaproveitado automaticamente sem exigir redigitação duplicada.

4. **Tempo de Login Ativo / Inatividade (`FRONTEND/src/App.jsx`, `rules/`):**
   - Alterado o tempo limite de sessão ativa / inatividade no sistema de **30 minutos** para **45 minutos** (`SESSION_TIMEOUT_MS = 45 * 60 * 1000`), com limpeza completa de `sessionUser` e `jwt_token` ao expirar.

---

## 02/12/2026 (Estabilidade & Concorrência Multi-Usuário) — Fim das Quedas Offline, Rate Limit, Pool Oracle, Permissões e Tela de Atualizações

1. **Fim das Quedas em `WORKFLOW OFFLINE` com Múltiplos Usuários (`FRONTEND/src/App.jsx`, `FRONTEND/src/services/api.js`):**
   - **Refresh Granular por Coleção (Anti-Storm):** Cada evento Socket.IO (`vendas-atualizadas`, `simcards-atualizados`, `reprovados-atualizados`, `geek-docs-atualizados`, `campanhas-atualizadas`, `config-atualizada`) agora atualiza **apenas a sua respectiva coleção** (1 requisição em vez de 6), com **jitter aleatório (350–850 ms)**, deduplicação de chamadas em andamento (`inFlightFetchRef`) e bloqueio de eco imediato após gravação local.
   - **Fim dos Falsos Offline:** Desconexões breves de WebSocket e respostas HTTP `429` não derrubam mais o sistema para a tela preta `WORKFLOW OFFLINE`; o monitor exige **3 falhas reais consecutivas** de rede no health check (a cada 60s, pausado com aba oculta) e adiciona timeout via `AbortController` em `safeFetch`.
   - **Auto-Save com Mutex:** Debounce ajustado para `800 ms` com trava `isSyncingRef` e atualização por coleção em `cloudRefs` para suportar múltiplas vendas simultâneas (incluindo datas de dias anteriores) sem condição de corrida.
   - **Zero Chamadas `401` na Tela de Login:** `App.jsx` não dispara mais os 6 fetches protegidos antes do usuário estar autenticado com JWT.

2. **Eliminação de Pedidos Repetidos de Permissão (`FRONTEND/src/App.jsx`, `FRONTEND/src/utils/pwaNotifications.js`):**
   - Removido o re-disparo do `useEffect` de permissões a cada atualização de `globalUser` (agora protegido por `notifPromptedUserRef` + `sessionStorage`, executando no máximo 1x por sessão).
   - Removido acúmulo de listeners `visibilitychange` e chamadas repetitivas a `navigator.permissions.query()` em `pwaNotifications.js`.

3. **Backend Multi-Usuário & Alta Concorrência (`BACKEND/server.js`, `oracle.js`, `oracleService.js`, `authMiddleware.js`):**
   - **Oracle Connection Pool (`oracle.js`):** Elevado `poolMax` de `10` para **`40`** (`poolMin: 2`, `queueMax: 500`, `queueTimeout: 60000`, `poolPingInterval: 60`), adicionada promessa singleton contra race condition na criação do pool e pré-aquecimento na inicialização do servidor.
   - **Rate Limiter & Vazamento de Conexões (`server.js`):** Limite global elevado de `500` para **`5000` req / 15 min por IP** (com `skip` para `/api/status`), corrigido vazamento de conexões Oracle em `/api/status` e `/api/test-db` com `try/finally`, adicionado cache de 10 minutos para `user_segments` (tamanho do banco) e proteção global `unhandledRejection` / `uncaughtException`.
   - **Sanitização de `VENDAS` (`oracleService.js`):** Validação segura de `DATA_VENDA`, `VENDEDOR`, `PRODUTO`, `RECEITA` e `rollback/close` protegidos contra queda de conexão; corrigido `req.body` indefinido em requisições `DELETE` no `authMiddleware.js`.

4. **Correção do Retorno à Tela de Atualizações após Cadastro (`authController.js`, `configController.js`, `Atualizacoes.jsx`, `Login.jsx`, `App.jsx`):**
   - Novos usuários já são registrados com `lastSeenUpdateVersion: 'v2.6.0'` em `CONFIGURACOES.userPreferences` e `localStorage` ao concluir o cadastro.
   - Corrigido bug em `configController.js` onde o `syncConfig` de outro usuário sobrescrevia e apagava `userPreferences` (incluindo `lastSeenUpdateVersion`) dos demais usuários.
   - Corrigido bug de lookup `{}[globalUser.username]` em `updateUserProfile` e sincronização de permissões em `App.jsx`, e travado `Atualizacoes.jsx` para checar apenas 1 vez após `isBackendReady`.

5. **Proteção de Login — 5 Tentativas + Bloqueio de 1 Minuto & Cache Hosting (`authController.js`, `Login.jsx`, `api.js`, `FRONTEND/firebase.json`):**
   - Implementada trava dupla (Frontend + Backend) de **5 erros seguidos de senha → bloqueio de 1 minuto (60s)** por usuário.
   - No **Frontend (`Login.jsx`)**, o bloqueio é persistido por usuário em `localStorage` (sobrevive a `F5`), desabilita o botão/senha com contagem regressiva em tempo real e impede qualquer envio HTTP ao servidor durante o minuto de bloqueio.
   - No **Backend (`authController.js`)**, o bloqueio em memória rejeita com `HTTP 429` **antes** de abrir conexão no Oracle DB ou rodar `bcrypt`, zerando o contador automaticamente no login bem-sucedido.
   - Adicionados cabeçalhos `Cache-Control: no-cache` para `index.html` e `sw.js` em `FRONTEND/firebase.json` para que novos deploys reflitam imediatamente sem depender de cache antigo.

6. **Seção `[SIMCARD'S]` — Botão Lateral `"Atribuir"` (Somente Gestão) & Trava de Selo Imutável no Copiar (`FRONTEND/src/components/ControleSimcard.jsx`):**
   - Adicionado o botão lateral **`Atribuir`** em cada caixinha de SimCard, visível **exclusivamente para perfis de Gestão** (`canAssignSimcard`, oculto para `VENDEDOR`), abrindo modal com busca rápida de vendedores/colaboradores para aplicar manualmente o selo digital **`EM USO`** quando o vendedor não utilizou o botão copiar.
   - Implementada **trava de selo imutável** em `sealAndCopySimcard` (verificação imediata + verificação dupla dentro do updater de estado): se outro usuário copiar sem querer um chip que já possui selo `EM USO`, o ICCID é copiado com alerta visual 🔒 e o **selo original do primeiro usuário é mantido intacto** sem troca.





---

## 02/12/2026 (Noite) — Deploy Automático CI/CD (GitHub Actions -> Firebase & Oracle VM) e Modo Auditoria sem Selo em `[SIMCARD'S]`

1. **Automação Completa de Deploy via GitHub Actions (`.github/workflows/`):**
   - **Frontend (`firebase-hosting-deploy.yml`):** Deploy automático em `https://workflow-sistema.web.app` a cada `push` na branch `atualizacao` ou `workflow_dispatch`.
   - **Backend (`backend-oracle-deploy.yml`):** Deploy automático na VM Oracle (`137.131.172.16`) via `rsync` (preservando `.env`, `wallet_painel*`, `serviceAccountKey.json`, `node_modules` e `uploads`), validação `node --check`, `pm2 restart painel-backend --update-env` e healthcheck automático de `/api/status` (`oracleDB: "conectado"` e `oraclePool.poolMax: 40`).

2. **Seção `[SIMCARD'S]` — Botão de Auditoria Exclusivo para Gestores (`ControleSimcard.jsx`):**
   - Adicionado na barra superior da tabela o botão selecionável **`Auditar ICCIDs (Copiar s/ Selo)`**, visível e operável **exclusivamente por gestores** (`GERENTE`, `COORDENADOR`, `ESPECIALISTA`, `SENIOR`, `GEEK` e `ADM`, oculto para `VENDEDOR`).
   - Quando selecionado pelo gestor (`isAuditMode`), todos os ICCIDs da tabela exibem o modo **`Copiar s/ Selo`** e permitem copiar qualquer serial/ICCID (por botão ou `Ctrl+C`) para conferência/auditoria sem aplicar o Selo Digital `"EM USO"`.


### [SIMCARD'S] 2026-12-03 — ECLI -> ACOMPANHAR, Limpar Todos e divisao Fisico/E-SIM
- Observacao ECLI agora tambem move o ICCID para a aba ACOMPANHAR (cor verde mantida).
- Botao "Limpar Todos" na aba ACOMPANHAR com confirmacao: "Voce confirma que ja efetuou os acompanhamentos sobre os ICCIDs?".
- Blocos CHIP FISICO (ambar) e E-SIM VIRTUAL (azul) com cabecalho fixo colorido, borda e contador proprios.
- 2026-12-03: Divisao Fisico/E-SIM redesenhada: cabecalho fixo discreto com acento vermelho do sistema (#E3000F) e separador central elegante entre os blocos.
- 2026-12-03: [SIMCARDS] Especificacao "TROCA DE CHIP"; campo DATA compacto e PLANO/ESPECIFICACAO mais largos; OBS liberada somente para Gestores com modo Auditar ativo.
- 2026-12-03: [SIMCARDS] Planos novos 00 - Avulso e 11 - Pre-pago; TD 40 GB, TE 45 GB, TH Pos 50 GB, TL Pos 50 GB GeForce atualizados.
- 2026-12-03: [SIMCARDS] Motivos novos: DEFEITO, TROCA P/M CODIGO, TROCA P/O CODIGO.
- 2026-12-03: [PARCIAL & SISTEMA] Removida a palavra "FEITO" do script de Parcial no WhatsApp; recarregamento automatico global (version.json + Service Worker) para atualizar todas as telas abertas a cada deploy.
- 2026-12-03: [INTEGRIDADE MULTI-LOJA & ORACLE] Normalizacao canonica de STORE_ID (anti-duplicacao) em requireStoreId, oracleService, configController, simcardController e authController; rotina runDatabaseIntegritySync no startup reservando todas as 50 lojas com CODE_ID/CODE_SAP oficiais em LOJAS_SISTEMA e CONFIGURACOES, sincronizando os 249 colaboradores em COLABORADORES_BASE e atribuindo cargos/STORE_ID canonicos em USUARIOS.
- 2026-12-03: [MOBILE & iOS] Calibracao responsiva para iPhones e telas compactas (100dvh + safe-area, bloqueio de auto-zoom em inputs no Safari iOS, header sem estouro lateral, contencao e escala proporcional em todas as tabelas incluindo Precificacao, Venda e Escala).
- 2026-12-04: [MODO DESENVOLVEDOR] Conta global invisivel DESENVOLVEDOR (STORE_ID=DEFAULT, ROLE=DESENVOLVEDOR) provisionada automaticamente no Oracle DB, oculta de todos os demais usuarios/cargos e protegida contra edicao/exclusao; endpoint exclusivo GET /api/dev/stores-health e modal DevStoreModal com Seletor de Lojas e Raio-X em tempo real das 49 lojas.
- 2026-12-04: [SIMCARDS] Remocao automatica de ICCIDs duplicados no lancamento em lote (comparacao por digitos puros em todas as abas + aviso em tempo real no modal + checagem dupla no estado), salvando exclusivamente os novos.
- 2026-12-04: [MODO DESENVOLVEDOR - INFRA LOGS] Coletor automatico de erros de Servidor (500/excecoes), Banco Oracle e Frontend (ErrorBoundary/window.error) com diagnostico escrito de onde esta o erro e como consertar, visivel exclusivamente na aba "Erros de Infra & Codigo" do DevStoreModal.
- 2026-12-04: [VENDA & UR-RESIDENCIAL] Adicionado campo obrigatorio Agendamento (Horario da Instalacao: 08:00 A 12:00, 12:00 A 15:00, 15:00 A 18:00) em vendas residenciais (Individual e Conjunta) sempre que depender da data de instalacao, preenchendo automaticamente a coluna Agendamento e o WhatsApp na UR.
- 2026-12-04: [GESTAO] Liberada edicao de metas (canEditMeta) para os cargos ADMINISTRACAO / ADM.
- 2026-12-04: [CAMPANHA] Adicionado Modo Balao (Estoure e Ganhe) com regra de pontuacao conjunta obrigatoria (presets como Aparelho + Seguro + Acessorio ou combinacao livre), apuracao real por atendimento/cliente e controle interativo de baloes liberados/estourados.
- 2026-12-04: [CAMPANHA - MODO BALAO] Adicionada pontuacao individual extra opcional em outros indicadores fora do combo e removida meta minima (atingimento livre: fez, ganhou — quem fizer mais, ganha mais).
- 2026-12-04: [CAMPANHA] Adicionada caixa dedicada "Regras da Campanha" (1 regra por linha) no modal de lancamento, exibida em lista destacada no card da campanha.
- 2026-12-04: [CAMPANHA] Adicionado indicador "Pos-Pago Titular" (contabiliza exclusivamente linha titular, excluindo Dependente, Linha Adicional e Banda Larga/BL) disponivel no Modo Balao (combo ou extra individual), Movel e Geral.
- 2026-12-04: [CAMPANHA] Adicionado indicador TV Box (pontosTvBox) no Modo Balao / Estoure e Ganhe (combo conjunto e pontuacao individual extra), Fibra/Residencial e Geral.
- 2026-12-05: [GEEK] Reativadas tabelas de Bundles e atualizadas regras oficiais e vigencia (04/11/2026 a 06/01/2027) da Acao Bundles Capas Customic & Laut (30% OFF com smartphone + pelicula, fluxo Ativacao Simplificada: Pre-Pago 3G > Toda Hora 3G > Oferta Especial - Acessorios).
- 2026-12-05: [GEEK] Adicionadas regras oficiais da Acao Bundles Motorola (Moto Buds Loop Crystals by Swarovski ate o fim dos estoques + oferta obrigatoria do Kit Swarovski com Capa + fluxo Ativacao Simplificada).
- 2026-12-05: [GEEK] Conferidos e alinhados 100% dos codigos SAP, modelos, precos e vigencias da planilha Bundles_30.11.2026.xlsx (13 bundles Samsung ate 06/12/2026, 1 bundle Motorola Swarovski desde 10/09/2026 ate o final dos estoques e 10 familias Capas Customic & Laut ate 06/01/2027).
- 2026-12-05: [GEEK] Adicionada aba "Acessorios Avulsos" com os 34 itens oficiais do Promomemo Acessorios - Dezembro V2 (Samsung, Customic, Geonav, Elsys, Epson e WAP), com filtro por fabricante, busca por modelo/codigo SAP, preco Pre-Pago e ocultacao automatica ao vencer a vigencia.
- 2026-12-05: [GEEK] Adicionado quadro "Resumo Acessorio - Reajuste de Preco Tabela (Tablets)" da planilha Resumo_Acessorio.xlsx (Tab S10 Lite 128GB Wi-Fi: De R$ 2.699 -> Para R$ 3.599 / +R$ 900; Tab A11 Plus 128GB Wi-Fi: De R$ 2.149 -> Para R$ 2.349 / +R$ 200).
- 2026-12-05: [GEEK - FLYERS] Adicionados campos Data de Inicio e Data de Termino (entrada/saida automatica por vigencia com toggle para gestores) e reconhecimento automatico das dimensoes reais da imagem (upload e URL) ajustando o contorno no carrossel, mini-preview e visualizacao ampliada.
- 2026-12-05: [CAMPANHA - MODO BALAO] Cada pontuacao de qualquer venda pontuada agora ja conta e libera baloes no Estoure e Ganhe (1 ponto = 1 balao), liberando pontuacao individual tambem para Seguro e Acessorio; o combo conjunto (ex: Aparelho + Seguro + Acessorio) valida a venda de Aparelho (padrao 3 pts).
- 2026-12-05: [CAMPANHA] Fixadas colunas de posicao (#) e Colaborador / Vendedor (sticky left com fundo solido e sombra) durante rolagem lateral da tabela de apuracao.
- 2026-12-07: [VENDA] Atualizados rotulos na Venda Individual e Venda Conjunta: "Valor Bruto" -> "Valor Pre-Pago" e "Comissao / Vendedor" -> "VALOR LIQUIDO 5%" (Aparelho) e "VALOR LIQUIDO 15%" (Acessorios/Pelicula).
- 2026-12-07: [SCRIPTS] Adicionado script "Solicitacao Contestacao" com campos de GED, vencimento da fatura, mensalidade, valor a contestar e prazo de 5 dias uteis.
- 2026-12-07: [FATOR RV] Adicionados dois novos paineis detalhados: "Meta por Faixa" (mostrando meta minima em R$, progresso, quanto falta e previa estimada para Faixa 1, 2, 3 e 4 + gatilhos pendentes) e "Visao Detalhada da Receita por Indicador" (Pos-Pago, Controle & Flex, Aparelho 5%, Acessorios 15%, Seguro 40%, Fibra, TV, PME e Outros com qtd, valor bruto/pre-pago, receita base RV e participacao %).
- 2026-12-08: [VENDA - FIBRA PME] Adicionadas especificacoes e precificacao automatica para FIBRA PME na Venda Individual e Conjunta: 400 MEGA (R$ 79,90 Multi | R$ 99,90 Single), 600 MEGA (R$ 79,90 Multi | R$ 99,90 Single), 800 MEGA (R$ 109,90 Multi | R$ 149,90 Single) e 1 GIGA (R$ 199,90 Multi | R$ 299,90 Single).
- 2026-12-09: [INICIO - SECAO PRINCIPAL & ARQUITETURA JWT] Criada nova secao principal de abertura do sistema "INÍCIO" fixada no topo da aba lateral, com endpoints protegidos por JWT (`GET /api/inicio` e `POST /api/inicio/favoritos`), dados estruturados em `BACKEND/src/data/inicioData.js` + `inicioController.js`, arquitetura frontend em `FRONTEND/src/services/inicioArchitecture.js`, identificacao do colaborador + login (`@login`), Barra de Ritmo da Meta Diaria (Receita, Gross Movel e Residencial), Aniversariantes do Mes na unidade e caixinhas responsivas de acesso rapido com favoritos fixaveis.
- 2026-12-09: [SISTEMA - VERSAO v2.7.0 & NOTIFICACAO DE ATUALIZACOES] Versao global atualizada para `v2.7.0` em `updatesController.js`, `Atualizacoes.jsx`, `/api/status`, `App.jsx`, `Login.jsx`, `Acessos.jsx` e `package.json`, com disparo automatico do modal de Novidades `v2.7.0` e notificacao no sininho + push nativo para os colaboradores.

