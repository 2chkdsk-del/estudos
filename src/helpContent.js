// helpContent.js
// Tutorial do app, dividido por aba e por função.
// Blocos aceitos: { p }, { steps: [] }, { list: [] }, { tip }, { warn }.
// "tab: true" = a seção pertence a uma aba do app (aparece também no painel "Como usar esta aba").

export const HELP_SECTIONS = [
  /* ============================ GERAL ============================ */
  {
    key: "geral",
    title: "Começando",
    short: "Começando",
    tab: false,
    intro: "O Diário Oficial da Aprovação reúne, num só lugar, tudo o que você precisa para estudar para concursos.",
    items: [
      {
        id: "o-que-e",
        title: "O que é o app",
        blocks: [
          { p: "Um app de estudos para concursos públicos que combina:" },
          {
            list: [
              "Cronograma semanal automático, que distribui as matérias por prioridade e dificuldade.",
              "Agenda com datas de prova, editais e lembretes.",
              "Pomodoro com alertas em tela cheia e notificação do sistema.",
              "Flashcards com o algoritmo FSRS (o mesmo do Anki moderno), com 4 botões de resposta.",
              "Biblioteca de PDFs com marca-texto colorido, escrita e borracha.",
              "Geração de questões por inteligência artificial (Gemini, opcional).",
              "Gráficos de desempenho e estimativa de término.",
              "Gamificação: XP, níveis, cargos, streak e conquistas.",
            ],
          },
          { p: "Tudo fica salvo no seu aparelho. Nada é enviado para servidor nenhum, exceto as questões geradas pela IA (que passam pelo Netlify e pelo Gemini, sem guardar seus dados). O app funciona offline depois da primeira visita." },
        ],
      },
      {
        id: "primeiros-passos",
        title: "Primeiros passos",
        blocks: [
          { p: "Ao abrir o app pela primeira vez, você verá três matérias de exemplo (Direito Constitucional, Língua Portuguesa, Raciocínio Lógico) para entender a estrutura. Pode apagá-las ou editá-las à vontade." },
          { p: "O app tem 11 abas na barra superior: Cronograma, Agenda, Pomodoro, Flashcards, Questões, Biblioteca, Desempenho, Conquistas, Dicas, Concursos e Ajuda. Você pode começar por qualquer uma. A ordem sugerida é:" },
          {
            steps: [
              "Cronograma: cadastre as matérias e os horários da semana.",
              "Agenda: coloque a data da prova.",
              "Flashcards: crie os primeiros cartões.",
              "Biblioteca: envie o PDF da apostila.",
              "Pomodoro: comece a estudar.",
            ],
          },
          { tip: "Em cada aba, o botão \"Como usar esta aba\" (no topo) explica cada função daquela tela." },
        ],
      },
      {
        id: "instalar",
        title: "Instalar no celular ou no computador (PWA)",
        blocks: [
          { p: "O app abre no navegador, mas pode ser \"instalado\" como um aplicativo, com ícone na tela inicial e funcionamento offline." },
          { p: "Android (Chrome):" },
          { steps: ["Abra o link do app no Chrome.", "Toque no menu (⋮) no canto superior direito.", "Toque em \"Adicionar à tela inicial\" ou \"Instalar app\".", "Confirme. O ícone dourado aparece na tela inicial."] },
          { p: "iPhone (Safari):" },
          { steps: ["Abra o link no Safari.", "Toque no botão de compartilhar (quadrado com seta para cima).", "Role e toque em \"Adicionar à Tela de Início\".", "Toque em \"Adicionar\"."] },
          { p: "Computador (Chrome ou Edge):" },
          { steps: ["Abra o link no navegador.", "Clique no ícone de instalar (⊕) na barra de endereço.", "Confirme. O app abre numa janela separada, como um programa."] },
        ],
      },
      {
        id: "lembretes-rapidos",
        title: "Lembretes rápidos (post-it)",
        blocks: [
          { p: "O botão flutuante \"notas\" (canto inferior direito, acima do som binaural e do Pomodoro) abre um painel de lembretes rápidos. É um post-it global: você escreve uma frase e ela fica salva até você concluir ou apagar." },
          {
            steps: [
              "Toque no botão \"notas\" (ou pressione a tecla N fora de um campo de texto).",
              "Escreva o lembrete e aperte Enter (Shift+Enter quebra linha).",
              "Para concluir, toque no quadrado ao lado; para editar, no lápis; para apagar, na lixeira.",
              "O número ao lado do ícone mostra quantos lembretes estão abertos. Esc fecha o painel.",
            ],
          },
          { tip: "Os lembretes ficam no seu aparelho, não vão para a internet, e entram no registro (backup .json). O botão \"limpar\" no topo do painel apaga de uma vez só os que você já concluiu." },
        ],
      },
    ],
  },

  /* ============================ CRONOGRAMA ============================ */
  {
    key: "cronograma",
    title: "Cronograma — planejando os estudos",
    short: "Cronograma",
    tab: true,
    intro: "A aba central: aqui você cadastra as matérias, as submatérias e os horários disponíveis na semana.",
    items: [
      {
        id: "cadastrar-materia",
        title: "Cadastrar uma matéria",
        blocks: [
          {
            steps: [
              "Toque em \"+ Matéria\" (seção \"Matérias\").",
              "Preencha o nome (ex.: Direito Constitucional) e os subtemas separados por vírgula.",
              "Escolha a prioridade: Alta (vermelho), Média (ouro) ou Baixa (verde).",
              "Escolha a dificuldade de 1 a 5 (arraste o controle).",
              "Toque em \"Adicionar matéria\".",
            ],
          },
          { p: "Prioridade e dificuldade são usadas na organização automática (matérias de prioridade e dificuldade altas recebem mais horários) e no cálculo da estimativa de término." },
        ],
      },
      {
        id: "editar-materia",
        title: "Editar uma matéria",
        blocks: [
          { steps: ["Toque no lápis (✏️) ao lado do nome.", "Altere o que quiser.", "Toque em \"Concluir edição\"."] },
          {
            list: [
              "Renomear a matéria e mudar prioridade e dificuldade.",
              "Renomear, adicionar ou excluir submatérias.",
              "Definir horas de estudo por submatéria (o padrão vem do campo \"Horas por submatéria\").",
              "Marcar uma submatéria como concluída (✓ à esquerda).",
            ],
          },
        ],
      },
      {
        id: "concluir-submateria",
        title: "Marcar uma submatéria como concluída",
        blocks: [
          { p: "Toque no quadrado (□) ao lado do nome da submatéria. Ele fica verde e a submatéria passa a contar como concluída. Você ganha XP e pode receber uma mensagem de incentivo." },
        ],
      },
      {
        id: "horarios",
        title: "Cadastrar horários na semana",
        blocks: [
          { steps: ["Na seção \"Cronograma semanal\", escolha o dia (Segunda a Domingo).", "Digite o horário de início e de fim (ex.: 19:00 até 20:00).", "Toque em \"Adicionar horário\".", "Repita para cada dia."] },
          { tip: "Esses horários são a base de tudo: eles alimentam a estimativa de término e o organizador automático." },
        ],
      },
      {
        id: "organizar-auto",
        title: "Organizar automaticamente",
        blocks: [
          { p: "Toque em \"Organizar automaticamente\" (topo da seção). O app distribui as matérias pelos horários vazios, respeitando:" },
          {
            list: [
              "Prioridade × dificuldade: matérias de alta prioridade recebem mais blocos.",
              "Variação entre dias: evita repetir a mesma matéria duas vezes seguidas.",
              "Submatérias pendentes primeiro: as concluídas ficam de fora, a menos que todas estejam concluídas.",
            ],
          },
          { p: "Depois você pode ajustar manualmente, trocando a matéria e a submatéria de cada horário." },
        ],
      },
      {
        id: "atribuir-manual",
        title: "Atribuir manualmente",
        blocks: [
          { p: "Em cada horário, use o seletor \"Sem matéria\" para escolher a matéria e o segundo seletor para escolher a submatéria. Se não escolher a submatéria, o app pega a primeira pendente da matéria." },
        ],
      },
      {
        id: "marcar-feito",
        title: "Marcar um horário como feito",
        blocks: [
          { p: "Toque em \"Marcar feito\". O horário fica verde e a submatéria associada também é marcada como concluída. Você ganha XP por isso." },
        ],
      },
      {
        id: "limpar-dia",
        title: "Limpar atribuições do dia",
        blocks: [
          { p: "Toque em \"Limpar atribuições do dia\" para deixar todos os horários do dia sem matéria. Útil para reorganizar." },
        ],
      },
    ],
  },

  /* ============================ AGENDA ============================ */
  {
    key: "agenda",
    title: "Agenda — datas e lembretes",
    short: "Agenda",
    tab: true,
    intro: "Registre provas, editais e sessões de estudo com data e hora.",
    items: [
      {
        id: "adicionar-evento",
        title: "Adicionar um evento",
        blocks: [
          {
            steps: [
              "Preencha o título (ex.: Prova — TRF 1ª Região) e escolha a data no calendário.",
              "Se quiser, informe a hora.",
              "Escolha o tipo: Sessão de estudo, Data da prova, Publicação de edital ou Outro.",
              "Escolha o lembrete: sem lembrete, 15 min, 30 min, 1 hora ou 1 dia antes.",
              "Se quiser, adicione observações ou o link do edital.",
              "Toque em \"Adicionar à agenda\".",
            ],
          },
        ],
      },
      {
        id: "lembrete",
        title: "Como funciona o lembrete",
        blocks: [
          { p: "Com o app aberto no navegador, toca um som e (se você autorizou) o sistema envia uma notificação no horário configurado. Para ativar as notificações, toque em \"Ativar notificações do navegador\" (só uma vez)." },
          { warn: "Os lembretes só disparam enquanto o app está aberto. O app não cria alarmes no relógio do aparelho: para um alarme com o app fechado, use o app de relógio do celular." },
        ],
      },
      {
        id: "agenda-conecta",
        title: "Como a Agenda se conecta ao resto",
        blocks: [
          { p: "A data de prova é usada no cálculo \"seu ritmo atual vs. a data da prova\", na aba Desempenho." },
        ],
      },
    ],
  },

  /* ============================ POMODORO ============================ */
  {
    key: "pomodoro",
    title: "Pomodoro — foco com pausas",
    short: "Pomodoro",
    tab: true,
    intro: "A técnica Pomodoro alterna blocos de foco com pausas curtas.",
    items: [
      {
        id: "pomo-usar",
        title: "Como usar",
        blocks: [
          {
            steps: [
              "Toque em \"Iniciar\" para começar um bloco de foco (25 min por padrão).",
              "Ao fim do foco: toca um som, vibra (no celular), mostra um aviso em tela cheia e envia uma notificação do sistema (se autorizado). A pausa curta começa automaticamente.",
              "Ao fim da pausa: toca outro som e mostra um aviso. O timer para: toque em \"Iniciar foco agora\" para o próximo bloco.",
            ],
          },
        ],
      },
      {
        id: "pomo-ciclos",
        title: "Ciclos e pausa longa",
        blocks: [
          { p: "A cada 4 ciclos (configurável), a pausa é longa (15 min por padrão). O contador \"ciclos de foco concluído(s) hoje\" mostra o progresso do dia." },
        ],
      },
      {
        id: "pomo-config",
        title: "Configurações",
        blocks: [
          { p: "Toque em \"Configurações\" na aba Pomodoro e altere:" },
          { list: ["Foco (min)", "Pausa curta (min)", "Pausa longa (min)", "Ciclos para pausa longa"] },
        ],
      },
      {
        id: "pomo-alertas",
        title: "Alertas (som, vibração e notificação)",
        blocks: [
          { p: "Toque em \"Testar alerta\" para conferir som, vibração e notificação. Na primeira vez, autorize as notificações do sistema." },
          { tip: "Se as notificações estiverem bloqueadas, libere nas configurações do site no navegador. Deixe o app aberto para o som tocar no fim do ciclo." },
        ],
      },
      {
        id: "pomo-binaural",
        title: "Som binaural — segurança",
        blocks: [
          { p: "Na aba Pomodoro, \"Ativar som binaural\" toca batidas binaurais geradas no próprio aparelho (não usa internet). O efeito depende de fones de ouvido, e o som funciona melhor em volume baixo. Enquanto toca, um chip flutuante permite pausar, silenciar ou parar em qualquer aba." },
          { p: "Não use se você tem epilepsia, condições cardíacas, marcapasso ou está grávida. Em caso de tontura, enjoo, dor de cabeça ou desconforto, pare imediatamente. Faça pausas a cada 30–45 minutos." },
          { tip: "Este som é um auxílio, não tratamento médico. As pesquisas sobre o efeito das batidas binaurais na concentração são inconclusivas: se não ajudar você, não precisa usar." },
        ],
      },
      {
        id: "pomo-chip",
        title: "Chip flutuante do Pomodoro",
        blocks: [
          { p: "Enquanto o timer roda, um chip flutuante no canto inferior direito mostra o tempo restante, em qualquer aba. Toque nele para voltar à aba Pomodoro." },
        ],
      },
    ],
  },

  /* ============================ FLASHCARDS ============================ */
  {
    key: "flashcards",
    title: "Flashcards — revisão espaçada (FSRS)",
    short: "Flashcards",
    tab: true,
    intro: "Usa o FSRS, o mesmo algoritmo do Anki moderno, para agendar as revisões.",
    items: [
      {
        id: "fc-baralho",
        title: "Criar um baralho",
        blocks: [{ steps: ["Digite o nome no campo \"Nome do baralho\".", "Toque em \"Criar\"."] }],
      },
      {
        id: "fc-sub",
        title: "Sub-baralhos (hierarquia)",
        blocks: [
          {
            list: [
              "\"+ Baralho\" cria um baralho na raiz.",
              "O \"+\" ao lado de um baralho cria um sub-baralho dentro dele.",
              "A seta (▸/▾) expande ou recolhe.",
              "Renomear ou mover um baralho leva os sub-baralhos junto. Para mover, use o ícone de pasta com seta (📂).",
              "O nome do sub-baralho é guardado com \"::\" (ex.: Direito::Constitucional). Importar e exportar do Anki preserva a hierarquia.",
            ],
          },
        ],
      },
      {
        id: "fc-cartao",
        title: "Criar um cartão",
        blocks: [
          { steps: ["Selecione o baralho.", "No campo \"Frente\", escreva a pergunta. No \"Verso\", a resposta.", "Use a barra de ferramentas para formatar.", "Toque em \"Adicionar cartão\"."] },
          {
            list: [
              "Negrito (B), itálico (I), sublinhado (U) e riscado (S).",
              "Alinhamento: esquerda, centro, direita e justificado.",
              "Cor da fonte (paleta) e marca-texto.",
              "Inserir imagem: do arquivo ou colando do clipboard com Ctrl+V.",
              "Borracha: limpa a formatação da seleção, de tudo, ou mantém só as imagens.",
            ],
          },
        ],
      },
      {
        id: "fc-estudo",
        title: "Modo estudo",
        blocks: [
          { p: "Com um baralho ativo, o modo estudo abre automaticamente. Cada cartão mostra a frente; toque no cartão para virar e ver o verso. Depois escolha uma das 4 respostas:" },
          {
            list: [
              "De novo (errei): o cartão volta ao aprendizado e o intervalo cai.",
              "Difícil (acertei com esforço): o intervalo cresce pouco.",
              "Bom (acertei normal): o intervalo cresce no ritmo alvo.",
              "Fácil (acertei fácil): o intervalo cresce mais.",
            ],
          },
          { p: "Cada botão mostra o tempo estimado até a próxima revisão (ex.: \"4 dias\", \"2 meses\")." },
        ],
      },
      {
        id: "fc-fsrs",
        title: "O que o FSRS faz",
        blocks: [
          {
            list: [
              "Meta de retenção de 90% (configurável no código, em src/fsrs.js).",
              "Cartão novo ou errado passa pelos passos curtos de aprendizado (1 min, 10 min) e reaparece no fim da sessão.",
              "Ao ir para revisão, a próxima data passa a ser em dias.",
            ],
          },
        ],
      },
      {
        id: "fc-desfazer",
        title: "Desfazer uma resposta",
        blocks: [
          { p: "Se errou a resposta, toque em \"Desfazer\" (ou Ctrl+Z fora de campo de texto). O cartão volta à caixa e à data anteriores, sem desfazer edições de texto." },
          { tip: "A pilha de desfazer vale só para a sessão atual." },
        ],
      },
      {
        id: "fc-anki",
        title: "Importar e exportar (Anki)",
        blocks: [
          { p: "Role até o painel \"Importar e exportar (Anki)\"." },
          { p: "Exportar:" },
          { list: ["Texto (.txt): frente e verso em TSV, que o Anki importa.", "Pacote Anki (.apkg): preserva baralhos e, opcionalmente, o progresso de revisão. Cartões que vieram do Anki voltam com o estado real (intervalo, facilidade, revisões, erros e histórico); só os que você revisou ou editou no app aparecem como alterados."] },
          { p: "Importar:" },
          {
            list: [
              ".apkg / .colpkg: baralhos completos, com o estado real do Anki (sem conversão), a formatação e as imagens. Os cartões importados são estudados com as regras do Anki e as opções do baralho (passos, intervalo máximo etc.). Importar de novo um pacote do Anki atualiza os cartões que já existem no app.",
              "Texto, CSV ou TSV: cartões exportados do Anki ou de planilhas.",
              "Colar vários cartões de uma vez: uma linha por cartão, no formato \"frente ; verso\".",
            ],
          },
        ],
      },
      {
        id: "fc-mover",
        title: "Mover e selecionar cartões",
        blocks: [
          {
            list: [
              "Em cada cartão, o ícone de lápis edita e o de pasta move para outro baralho. Editar mantém a caixa e a data de revisão do cartão.",
              "Toque em \"Selecionar\" para ativar o modo seleção: marque vários cartões, mova em lote, fixe/desafixe ou exclua.",
            ],
          },
        ],
      },
    ],
  },

  /* ============================ QUESTÕES ============================ */
  {
    key: "questoes",
    title: "Questões — geração automática",
    short: "Questões",
    tab: true,
    intro: "Usa a IA do Google Gemini para gerar 3 questões de múltipla escolha sobre um tema.",
    items: [
      {
        id: "q-usar",
        title: "Como usar",
        blocks: [
          {
            steps: [
              "Digite o tema (ex.: Princípios da Administração Pública).",
              "Toque em \"Gerar 3 questões\".",
              "Escolha uma alternativa em cada questão.",
              "Toque em \"Corrigir\".",
              "Veja o resultado e as explicações.",
            ],
          },
          { tip: "Gerar questões precisa de internet." },
        ],
      },
      {
        id: "q-config",
        title: "Configuração",
        blocks: [
          { p: "Este recurso exige uma chave da API do Gemini (GEMINI_API_KEY) configurada no Netlify, pelo responsável pelo app. Sem a chave, a aba fica indisponível e as demais continuam funcionando normalmente." },
        ],
      },
      {
        id: "q-xp",
        title: "XP por questão certa",
        blocks: [{ p: "Cada questão certa dá 3 XP e também conta para as missões semanais." }],
      },
    ],
  },

  /* ============================ BIBLIOTECA ============================ */
  {
    key: "biblioteca",
    title: "Biblioteca — PDFs, resumos e anotações",
    short: "Biblioteca",
    tab: true,
    intro: "Guarda seus materiais de estudo: PDFs de apostilas, resumos próprios e anotações soltas.",
    items: [
      {
        id: "b-pdf",
        title: "Enviar um PDF",
        blocks: [
          { steps: ["Toque em \"Enviar PDF\".", "Escolha o arquivo (limite de 50 MB)."] },
          { p: "O PDF vai para o IndexedDB do seu dispositivo (não vai para servidor)." },
        ],
      },
      {
        id: "b-resumo",
        title: "Criar um resumo ou uma anotação",
        blocks: [
          { steps: ["Toque em \"Novo resumo\" ou \"Nova anotação\".", "Escreva usando o mesmo editor rico dos flashcards.", "Se quiser, vincule a uma matéria e a um tópico."] },
        ],
      },
      {
        id: "b-topico",
        title: "Organizar por tópico",
        blocks: [
          {
            list: [
              "Cada item tem um campo \"Tópico\" (ex.: Aula 1, Direitos fundamentais, Revisão).",
              "A lista agrupa por tópico, em ordem alfabética. Itens sem tópico vão para \"Sem tópico\", no fim.",
              "Use o filtro de tópico na barra de busca.",
            ],
          },
        ],
      },
      {
        id: "b-ordem",
        title: "Reordenar e fixar",
        blocks: [{ p: "Em cada item, use as setas ↑↓ para mover dentro do tópico e o alfinete (📌) para fixar no topo." }],
      },
      {
        id: "b-selecionar",
        title: "Selecionar vários",
        blocks: [{ p: "Toque em \"Selecionar\" no topo, marque os itens e use a barra que aparece para mover em lote, fixar/desafixar ou excluir." }],
      },
      {
        id: "b-anotar",
        title: "Anotações no PDF",
        blocks: [
          { p: "Abra um PDF e use a barra de ferramentas:" },
          {
            list: [
              "Marca-texto: selecione um trecho e ele vira destaque na cor escolhida (amarelo, verde, rosa, azul, preto ou branco).",
              "Texto: clique em qualquer ponto do PDF e digite. Enter confirma.",
              "Borracha: clique num destaque ou texto para excluir.",
              "Zoom: de 50% a 400%, pelos botões + e −, pela tecla + / −, ou Ctrl + roda do mouse. O botão de setas (ou a tecla 0) ajusta o PDF à largura da tela.",
              "Páginas: ◀ ▶, as setas ← → do teclado, Home/End (primeira/última), ou digite o número da página e aperte Enter. Rolando a roda do mouse até o fim da página, o leitor passa para a próxima.",
              "Rolagem: a área do PDF tem barras de rolagem próprias. Use PgUp/PgDn, Espaço ou as setas ↑ ↓ (Shift + ← → rola para o lado).",
              "O botão \"Atalhos\" mostra a lista completa de teclas.",
              "Desfazer: Ctrl+Z ou botão \"Desfazer\".",
            ],
          },
          { tip: "As anotações ficam no seu aparelho (localStorage). O PDF original não é modificado: elas são uma \"película\" por cima." },
        ],
      },
      {
        id: "b-baixar",
        title: "Baixar o PDF",
        blocks: [
          { p: "\"Baixar original\" salva o PDF limpo (sem anotações) de volta no dispositivo. Gerar um PDF com as anotações \"achatadas\" é a Fase 2 e ainda não está incluído." },
        ],
      },
    ],
  },

  /* ============================ DESEMPENHO ============================ */
  {
    key: "desempenho",
    title: "Desempenho — progresso e estimativas",
    short: "Desempenho",
    tab: true,
    intro: "Mostra quanto falta e se o seu ritmo atual dá conta da prova.",
    items: [
      {
        id: "d-estimativa",
        title: "Estimativa de término",
        blocks: [
          { p: "Quantos dias faltam para concluir o conteúdo, com base nas horas pendentes das submatérias, nas horas dos seus horários semanais e na repartição por prioridade × dificuldade." },
          { p: "Se houver uma prova na Agenda, o app compara seu ritmo com a data dela:" },
          { list: ["\"Você termina X dias antes\" (verde), ou", "\"Você termina X dias depois\" (vermelho), com quanto você precisaria estudar por semana para terminar a tempo."] },
        ],
      },
      {
        id: "d-materia",
        title: "Gráfico por matéria",
        blocks: [
          { p: "Cada matéria tem um gráfico radial com o percentual concluído, o número de subtemas concluídos e o tempo estimado para terminar. Um comentário automático avalia o progresso (ex.: \"Excelente domínio\", \"Início do caminho\", \"Atenção\")." },
        ],
      },
    ],
  },

  /* ============================ CONQUISTAS ============================ */
  {
    key: "conquistas",
    title: "Conquistas — gamificação",
    short: "Conquistas",
    tab: true,
    intro: "Transforma o estudo num jogo, com recompensas por constância.",
    items: [
      {
        id: "g-xp",
        title: "XP e níveis",
        blocks: [
          {
            list: [
              "Submatéria concluída: 50 XP.",
              "Matéria inteira: 200 XP.",
              "Bloco de foco (Pomodoro): 10 XP.",
              "Cartão \"Sabia\": 2 XP.",
              "Questão certa: 3 XP.",
              "Enviar um PDF à Biblioteca: 5 XP.",
              "Importar um pacote do Anki: 10 XP (uma vez por arquivo).",
              "Salvar um registro (backup): 3 XP (uma vez por dia).",
            ],
          },
          { p: "O nível sobe com o XP acumulado e cada nível exige mais XP que o anterior. O cabeçalho do app mostra o nível, o cargo e a barra de progresso." },
        ],
      },
      {
        id: "g-cargos",
        title: "Cargos",
        blocks: [
          {
            list: [
              "Nível 1: Estagiário",
              "Nível 4: Assistente",
              "Nível 8: Técnico",
              "Nível 12: Analista",
              "Nível 18: Especialista",
              "Nível 25: Auditor",
              "Nível 35: Delegado",
              "Nível 50: Juiz",
            ],
          },
        ],
      },
      {
        id: "g-streak",
        title: "Streak (ofensiva de dias)",
        blocks: [
          {
            list: [
              "Estudar em dias consecutivos aumenta o streak (🔥 no cabeçalho).",
              "Pular 1 dia com freeze disponível mantém o streak (e consome 1 freeze).",
              "Pular 1 dia sem freeze, ou 3 dias ou mais, zera o streak.",
            ],
          },
        ],
      },
      {
        id: "g-meta",
        title: "Meta diária",
        blocks: [{ p: "Cada dia tem uma meta de XP, que você ajusta na aba Conquistas. Bater a meta dá um bônus de XP e conta para uma missão." }],
      },
      {
        id: "g-missoes",
        title: "Missões semanais",
        blocks: [
          { p: "A cada semana, 3 missões são sorteadas entre:" },
          {
            list: [
              "10 pomodoros de foco.",
              "Concluir 6 submatérias.",
              "40 cartões \"Sabia\".",
              "5 dias seguidos estudando.",
              "30 questões corretas.",
              "Bater a meta em 5 dias.",
            ],
          },
          { p: "Completar uma missão dá 100 XP." },
        ],
      },
      {
        id: "g-carimbos",
        title: "Conquistas (carimbos)",
        blocks: [
          { p: "São 19 conquistas desbloqueáveis:" },
          {
            list: [
              "Primeiro Passo (1 submatéria).",
              "Matéria Fechada (1 matéria inteira).",
              "Constância (3 dias).",
              "Semana Perfeita (7 dias).",
              "Mês de Ferro (30 dias).",
              "Maratonista (100 dias seguidos).",
              "Foco Inicial (10 ciclos).",
              "Máquina de Foco (100 ciclos).",
              "Memória de Aço (50 cartões).",
              "Mira Certeira (100 questões).",
              "Bibliotecário (1 PDF na Biblioteca).",
              "Importador (1 pacote do Anki).",
              "Backup Feito (1 registro salvo).",
              "Promoção (nível 5).",
              "Concursando Sério (nível 10).",
              "Coruja (estudar após 22h).",
              "Madrugador (estudar antes das 6h).",
              "Dia Perfeito (bater a meta).",
              "De Olho no Edital (cadastrar concurso).",
            ],
          },
        ],
      },
    ],
  },

  /* ============================ DICAS ============================ */
  {
    key: "dicas",
    title: "Dicas — métodos de estudo",
    short: "Dicas",
    tab: true,
    intro: "7 métodos comprovados, cada um com uma descrição curta do que fazer e por quê.",
    items: [
      {
        id: "dicas-lista",
        title: "O que tem nesta aba",
        blocks: [
          {
            list: [
              "Leitura dinâmica.",
              "Recordação ativa (active recall).",
              "Repetição espaçada.",
              "Técnica Pomodoro.",
              "Mapas mentais.",
              "Simulados cronometrados.",
              "Regra dos 2 minutos para revisão.",
            ],
          },
        ],
      },
    ],
  },

  /* ============================ CONCURSOS ============================ */
  {
    key: "concursos",
    title: "Concursos — acompanhamento",
    short: "Concursos",
    tab: true,
    intro: "Cadastre os concursos que você está de olho.",
    items: [
      {
        id: "c-cadastrar",
        title: "Cadastrar um concurso",
        blocks: [
          {
            steps: [
              "Preencha o órgão ou instituição.",
              "Escolha a abrangência: federal, estadual ou municipal.",
              "Informe o estado (UF) e o município, quando aplicável.",
              "Escolha o status: aguardando edital, edital publicado, inscrições abertas, prova marcada ou encerrado.",
              "Se quiser, informe a data da prova e o link do edital.",
              "Toque em \"Adicionar concurso\".",
            ],
          },
        ],
      },
      {
        id: "c-filtrar",
        title: "Filtrar",
        blocks: [{ p: "Use o filtro por estado. Os concursos federais aparecem em todos os filtros." }],
      },
      {
        id: "c-limites",
        title: "O que esta aba não faz",
        blocks: [
          { p: "O app não acessa a internet sozinho e não monitora editais em tempo real. O acompanhamento é manual: confira os sites oficiais das bancas e dos órgãos e registre aqui o que encontrar." },
        ],
      },
    ],
  },

  /* ============================ BACKUP ============================ */
  {
    key: "backup",
    title: "Backup e restauração",
    short: "Backup",
    tab: false,
    intro: "O app salva tudo no seu dispositivo. Faça backup com frequência.",
    items: [
      {
        id: "bk-salvar",
        title: "Salvar registro",
        blocks: [
          { steps: ["Toque em \"Salvar registro\" no topo do app.", "Um arquivo .json é baixado.", "Guarde em local seguro (nuvem ou HD externo)."] },
        ],
      },
      {
        id: "bk-conteudo",
        title: "O que vai (e o que não vai) no backup",
        blocks: [
          { p: "Vai no backup:" },
          {
            list: [
              "Cronograma, matérias e submatérias.",
              "Agenda.",
              "Flashcards e progresso de revisão.",
              "Gamificação (XP, streak, conquistas, missões).",
              "Concursos.",
              "Metadados e anotações da Biblioteca (destaques, textos, tópicos, ordem).",
              "Configurações do Pomodoro.",
            ],
          },
          { p: "Não vai no backup:" },
          { list: ["Os PDFs em si (ficam no IndexedDB e pesariam centenas de MB).", "As imagens dos flashcards (também ficam no IndexedDB)."] },
        ],
      },
      {
        id: "bk-abrir",
        title: "Abrir registro",
        blocks: [
          { steps: ["Toque em \"Abrir registro\" no topo.", "Escolha o .json que você salvou.", "O app substitui os dados atuais e recarrega."] },
          { p: "Na Biblioteca, os itens voltam com as películas, mas os PDFs precisam ser vinculados de novo: abra o item, toque em \"Vincular PDF\" e escolha o arquivo original. As anotações são preservadas." },
        ],
      },
      {
        id: "bk-completo",
        title: "Backup completo (com PDFs)",
        blocks: [
          { steps: ["Salve o .json (\"Salvar registro\").", "Baixe cada PDF pelo botão \"Baixar original\" na Biblioteca.", "No aparelho de destino, importe o .json (\"Abrir registro\"), reenvie os PDFs e vincule aos itens correspondentes."] },
        ],
      },
    ],
  },

  /* ============================ FAQ ============================ */
  {
    key: "faq",
    title: "Perguntas frequentes",
    short: "FAQ",
    tab: false,
    intro: "Respostas rápidas para as dúvidas mais comuns.",
    items: [
      { id: "faq-offline", title: "O app funciona sem internet?", blocks: [{ p: "Sim, depois da primeira visita. O PDF.js e as bibliotecas do Anki (JSZip, sql.js) ficam em cache após o primeiro uso. Só a geração de questões precisa de internet." }] },
      { id: "faq-nuvem", title: "Meus dados vão para a nuvem?", blocks: [{ p: "Não. Tudo fica no seu aparelho, no armazenamento local do navegador. As questões do Gemini passam pela API do Google, sem guardar seus dados." }] },
      { id: "faq-aparelhos", title: "Posso usar o app em dois aparelhos?", blocks: [{ p: "Sim, mas os dados não sincronizam automaticamente. Use o backup .json para levar cronograma, flashcards e progresso. Os PDFs precisam ser baixados e reenviados." }] },
      { id: "faq-backup", title: "Como faço backup?", blocks: [{ p: "\"Salvar registro\" gera um .json com todos os metadados e anotações. Guarde em local seguro. Para os PDFs, baixe um por um." }] },
      { id: "faq-anki", title: "Posso importar meus flashcards do Anki?", blocks: [{ p: "Sim. Na aba Flashcards, use \"Importar\" e escolha o .apkg ou .colpkg. O estado real de revisão do Anki (intervalo, facilidade, revisões, erros e histórico), a formatação e as imagens são mantidos, e os cartões importados continuam sendo agendados pelas regras do Anki. Exportar também funciona, com opção de incluir o progresso." }] },
      { id: "faq-xp", title: "Como ganho XP?", blocks: [{ p: "Submatéria concluída (50), matéria inteira (200), bloco de foco (10), cartão \"Sabia\" (2) e questão certa (3). Bater a meta diária dá bônus. Missões semanais dão 100 XP cada." }] },
      { id: "faq-streak", title: "O que é streak?", blocks: [{ p: "Dias consecutivos estudando. Se pular 1 dia com freeze, mantém. Se pular 1 dia sem freeze, ou 3 dias ou mais, zera." }] },
      { id: "faq-estimativa", title: "Como funciona a estimativa de término?", blocks: [{ p: "Divide as horas pendentes das submatérias pelas horas dos seus horários semanais, repartindo por prioridade × dificuldade. Se houver uma prova na Agenda, compara com a data dela." }] },
      { id: "faq-editar-card", title: "Posso editar um flashcard já respondido?", blocks: [{ p: "Sim. Editar mantém a caixa e a data de revisão do cartão. O progresso continua." }] },
      { id: "faq-desfazer", title: "Como desfaço uma resposta?", blocks: [{ p: "Ctrl+Z fora de campo de texto, ou o botão \"Desfazer\". A pilha vale só para a sessão atual." }] },
      { id: "faq-pdf", title: "O PDF é modificado pelas anotações?", blocks: [{ p: "Não. As anotações ficam numa \"película\" por cima, no localStorage. O PDF original fica intocado no IndexedDB, e \"Baixar original\" entrega o PDF limpo." }] },
      { id: "faq-som", title: "Como faço o app tocar som no fim do Pomodoro?", blocks: [{ p: "Deixe o app aberto no navegador. Toque em \"Testar alerta\" (aba Pomodoro) para conferir som e vibração e autorize as notificações na primeira vez." }] },
      { id: "faq-perdi", title: "Perdi meus dados. Dá para recuperar?", blocks: [{ p: "Se você tinha backup (.json), importe com \"Abrir registro\". Os PDFs precisam ser baixados de novo." }] },
      { id: "faq-idioma", title: "O app tem versão em inglês?", blocks: [{ p: "Não. O app é em português do Brasil." }] },
    ],
  },

  /* ============================ ATALHOS ============================ */
  {
    key: "atalhos",
    title: "Atalhos e referência rápida",
    short: "Atalhos",
    tab: false,
    intro: "Teclado, botões rápidos e cores.",
    items: [
      {
        id: "at-teclado",
        title: "Teclado",
        blocks: [
          {
            list: [
              "Ctrl+B / Ctrl+I / Ctrl+U: negrito / itálico / sublinhado (no editor rico).",
              "Ctrl+V: colar imagem do clipboard.",
              "Ctrl+Z: desfazer (fora de campo de texto).",
              "Esc: cancelar edição.",
            ],
          },
        ],
      },
      {
        id: "at-botoes",
        title: "Botões rápidos",
        blocks: [
          {
            list: [
              "\"+ Matéria\": adicionar matéria.",
              "\"Enviar PDF\": adicionar PDF à Biblioteca.",
              "\"Selecionar\": ativar seleção múltipla (flashcards ou Biblioteca).",
              "\"Salvar registro\" / \"Abrir registro\": backup e restauração.",
              "\"Testar alerta\": testar som, vibração e notificação.",
            ],
          },
        ],
      },
      {
        id: "at-cores",
        title: "Cores",
        blocks: [
          {
            list: [
              "🔴 Vermelho (rose): prioridade alta, \"De novo\", exclusão.",
              "🟡 Ouro (gold): prioridade média, recompensa, XP.",
              "🟢 Verde-azulado (teal): prioridade baixa, \"Sabia\", destaque.",
            ],
          },
          { p: "O app é escuro por padrão (tema \"Ink navy\"). Não há modo claro." },
        ],
      },
    ],
  },
];

export const HELP_BY_KEY = Object.fromEntries(HELP_SECTIONS.map((s) => [s.key, s]));
