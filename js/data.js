// Conteúdo clínico: questionários validados e biblioteca de exercícios

export const QUESTIONNAIRES = {
  vhi10: {
    id: 'vhi10',
    name: 'VHI-10',
    full: 'Índice de Desvantagem Vocal',
    area: 'Voz',
    color: 'violet',
    minutes: 2,
    desc: 'Impacto da voz na vida diária, social e emocional.',
    instr: 'Indique com que frequência vive cada uma das situações seguintes.',
    ref: 'Rosen CA et al., Laryngoscope 2004.',
    translation: { validated: false, note: 'Tradução de trabalho. Existe versão portuguesa europeia validada do VHI-10 (Centro Hospitalar Universitário do Porto, J Voice) — substituir pelo texto oficial antes de uso clínico.' },
    options: [
      { v: 0, label: 'Nunca' },
      { v: 1, label: 'Quase nunca' },
      { v: 2, label: 'Às vezes' },
      { v: 3, label: 'Quase sempre' },
      { v: 4, label: 'Sempre' },
    ],
    items: [
      'A minha voz faz com que as pessoas tenham dificuldade em ouvir-me.',
      'As pessoas têm dificuldade em compreender-me num local com ruído.',
      'As minhas dificuldades de voz limitam a minha vida pessoal e social.',
      'Sinto-me excluído(a) das conversas por causa da minha voz.',
      'O meu problema de voz faz-me perder rendimentos.',
      'Sinto que tenho de fazer esforço para produzir a voz.',
      'A clareza da minha voz é imprevisível.',
      'O meu problema de voz incomoda-me.',
      'A minha voz faz-me sentir em desvantagem.',
      'As pessoas perguntam-me: "O que se passa com a sua voz?"',
    ],
    max: 40,
    interpret(s) {
      if (s <= 11) return { level: 'ok', label: 'Dentro do normal', text: 'Pontuação ≤ 11: sem desvantagem vocal significativa percebida.' };
      if (s <= 20) return { level: 'warn', label: 'Desvantagem ligeira a moderada', text: 'Pontuação > 11 (limiar de anormalidade). Considere avaliação por ORL/Terapeuta da Fala.' };
      return { level: 'bad', label: 'Desvantagem acentuada', text: 'Impacto vocal elevado. Recomenda-se avaliação laringológica e em Terapia da Fala.' };
    },
    cutoff: 11,
  },
  rsi: {
    id: 'rsi',
    name: 'RSI',
    full: 'Índice de Sintomas de Refluxo',
    area: 'Refluxo',
    color: 'amber',
    minutes: 2,
    desc: 'Sintomas sugestivos de refluxo laringofaríngeo.',
    instr: 'No último mês, quanto é que cada um destes problemas o(a) afetou?',
    ref: 'Belafsky PC et al., J Voice 2002.',
    translation: { validated: false, note: 'Tradução de trabalho. Não há, até ao momento, validação publicada do RSI para o português europeu (existe a do RSS-12).' },
    options: [
      { v: 0, label: 'Sem problema' },
      { v: 1, label: '1' },
      { v: 2, label: '2' },
      { v: 3, label: '3' },
      { v: 4, label: '4' },
      { v: 5, label: 'Problema grave' },
    ],
    scale: true,
    items: [
      'Rouquidão ou outro problema com a voz',
      'Necessidade de pigarrear / limpar a garganta',
      'Excesso de muco na garganta ou escorrência nasal posterior',
      'Dificuldade em engolir alimentos, líquidos ou comprimidos',
      'Tosse depois de comer ou depois de se deitar',
      'Dificuldade em respirar ou episódios de engasgamento',
      'Tosse incómoda ou persistente',
      'Sensação de algo preso ou de um "nó" na garganta',
      'Azia, dor no peito, indigestão ou ácido a subir',
    ],
    max: 45,
    interpret(s) {
      if (s <= 13) return { level: 'ok', label: 'Dentro do normal', text: 'Pontuação ≤ 13: sintomas pouco sugestivos de refluxo laringofaríngeo.' };
      if (s <= 25) return { level: 'warn', label: 'Sugestivo de refluxo', text: 'Pontuação > 13: sugestivo de refluxo laringofaríngeo. Discuta com o seu médico.' };
      return { level: 'bad', label: 'Sintomas marcados', text: 'Sintomatologia acentuada. Recomenda-se avaliação por ORL/Gastroenterologia.' };
    },
    cutoff: 13,
  },
  eat10: {
    id: 'eat10',
    name: 'EAT-10',
    full: 'Instrumento de Avaliação da Deglutição',
    area: 'Deglutição',
    color: 'cyan',
    minutes: 2,
    desc: 'Rastreio de disfagia e risco de aspiração.',
    instr: 'Até que ponto cada uma das seguintes situações é um problema para si?',
    ref: 'Belafsky PC et al., Ann Otol Rhinol Laryngol 2008.',
    translation: { validated: true, note: 'Itens da adaptação portuguesa europeia com estudo de validação preliminar: Queirós A, Moreira S, Silva A, Costa R, Lains J. Rev Soc Port Med Fís Reabil 2013;24(2). Versão de referência: P-EAT-10, Nogueira DS et al., Dysphagia 2015;30:511–520. EAT-10 © Nestlé Health Science.' },
    options: [
      { v: 0, label: 'Sem problema' },
      { v: 1, label: '1' },
      { v: 2, label: '2' },
      { v: 3, label: '3' },
      { v: 4, label: 'Problema grave' },
    ],
    scale: true,
    items: [
      'O meu problema de engolir fez-me perder peso.',
      'O meu problema de engolir interfere com o ir comer fora.',
      'Engolir líquidos exige um esforço maior.',
      'Engolir sólidos exige um esforço maior.',
      'Engolir comprimidos exige um esforço maior.',
      'Engolir é doloroso.',
      'O prazer de comer é afetado pelas minhas dificuldades em engolir.',
      'Quando engulo a comida fica presa na minha garganta.',
      'Tusso quando como.',
      'Engolir causa-me stresse.',
    ],
    max: 40,
    interpret(s) {
      if (s < 3) return { level: 'ok', label: 'Dentro do normal', text: 'Pontuação < 3: sem sinais de disfagia no rastreio.' };
      if (s < 15) return { level: 'warn', label: 'Possível disfagia', text: 'Pontuação ≥ 3: rastreio positivo. Recomenda-se avaliação da deglutição.' };
      return { level: 'bad', label: 'Risco aumentado de aspiração', text: 'Pontuação ≥ 15 associa-se a maior risco de aspiração. Procure avaliação especializada.' };
    },
    cutoff: 3,
  },
  grbas: {
    id: 'grbas',
    name: 'GRBAS',
    full: 'Escala perceptivo-auditiva de Hirano',
    area: 'Clínico',
    color: 'pink',
    minutes: 1,
    desc: 'Avaliação perceptiva da qualidade vocal pelo clínico.',
    instr: 'Ouça a gravação e classifique cada parâmetro de 0 (normal) a 3 (grave).',
    ref: 'Hirano M, Clinical Examination of Voice, 1981.',
    clinician: true,
    params: [
      { k: 'G', name: 'Grau', desc: 'Grau global de alteração da voz.' },
      { k: 'R', name: 'Rugosidade', desc: 'Irregularidade da vibração; voz áspera/rouca.' },
      { k: 'B', name: 'Soprosidade', desc: 'Escape de ar audível; voz com "sopro".' },
      { k: 'A', name: 'Astenia', desc: 'Fraqueza, falta de energia ou potência.' },
      { k: 'S', name: 'Tensão', desc: 'Esforço, hiperfunção; voz apertada.' },
    ],
    levels: ['Normal', 'Ligeiro', 'Moderado', 'Grave'],
    max: 15,
    interpret(s, ans) {
      const g = ans?.G ?? 0;
      const l = ['Voz normal', 'Disfonia ligeira', 'Disfonia moderada', 'Disfonia grave'][g];
      return { level: g === 0 ? 'ok' : g === 1 ? 'warn' : 'bad', label: l, text: 'Notação: ' + ['G', 'R', 'B', 'A', 'S'].map((k) => k + (ans?.[k] ?? 0)).join('') };
    },
  },
};

// ---------------- Exercícios ----------------
export const CATEGORIES = [
  { id: 'all', label: 'Todos' },
  { id: 'sovt', label: 'Trato semi-ocluído' },
  { id: 'reson', label: 'Ressonância' },
  { id: 'func', label: 'Função vocal' },
  { id: 'relax', label: 'Relaxamento' },
  { id: 'resp', label: 'Respiração' },
  { id: 'swallow', label: 'Deglutição' },
];

export const CAT_STYLE = {
  sovt: { g: 'linear-gradient(135deg,#8B5CF6,#6366F1)', icon: 'straw' },
  reson: { g: 'linear-gradient(135deg,#EC4899,#8B5CF6)', icon: 'waves' },
  func: { g: 'linear-gradient(135deg,#6366F1,#22D3EE)', icon: 'chart' },
  relax: { g: 'linear-gradient(135deg,#14B8A6,#22D3EE)', icon: 'leaf' },
  resp: { g: 'linear-gradient(135deg,#0EA5E9,#6366F1)', icon: 'wind' },
  swallow: { g: 'linear-gradient(135deg,#F59E0B,#EC4899)', icon: 'drop' },
};

const W = (secs, label = 'Executar', kind = 'work') => ({ label, secs, kind });
const R = (secs, label = 'Descansar') => ({ label, secs, kind: 'rest' });

export const EXERCISES = [
  {
    id: 'palhinha', cat: 'sovt', title: 'Fonação em palhinha', subtitle: 'Aquecimento SOVT · eficiência vocal',
    level: 'Iniciante', pitch: true,
    objective: 'Reduz a carga sobre as pregas vocais e equilibra pressões no trato vocal, promovendo uma fonação mais eficiente.',
    steps: [
      'Coloque uma palhinha (diâmetro médio) entre os lábios, bem selada.',
      'Produza um "uuu" suave pela palhinha, sem ar a sair pelo nariz.',
      'Mantenha um tom confortável e, depois, faça sirenes suaves do grave ao agudo.',
      'Sinta a vibração na boca e lábios, com a garganta relaxada.',
    ],
    tips: ['Pode fazer na água (2–5 cm de profundidade) para feedback de bolhas.', 'Os ombros e o pescoço devem estar soltos.'],
    cycle: [W(10, 'Fonação pela palhinha'), R(5)], reps: 8,
  },
  {
    id: 'labios', cat: 'sovt', title: 'Vibração de lábios', subtitle: 'Lip trill · fluxo de ar e coordenação',
    level: 'Iniciante', pitch: true,
    objective: 'Melhora a coordenação entre respiração e fonação e reduz a tensão laríngea.',
    steps: [
      'Lábios soltos e ligeiramente juntos; se necessário, apoie as bochechas com os dedos.',
      'Sopre para pôr os lábios a vibrar ("brrr") juntando voz.',
      'Mantenha um tom confortável e depois deslize em escalas ou sirenes.',
    ],
    tips: ['O som deve ser contínuo e sem esforço.', 'Se não conseguir, experimente a vibração de língua.'],
    cycle: [W(8, 'Brrr com voz'), R(5)], reps: 8,
  },
  {
    id: 'lingua', cat: 'sovt', title: 'Vibração de língua', subtitle: 'Tongue trill · "rrr" vibrante',
    level: 'Intermédio', pitch: true,
    objective: 'Promove fluxo aéreo estável e vibração livre das pregas vocais.',
    steps: ['Ponta da língua atrás dos dentes superiores.', 'Produza um "rrr" vibrante e contínuo com voz.', 'Faça glissandos ascendentes e descendentes.'],
    tips: ['Mantenha a mandíbula solta.'],
    cycle: [W(8, 'Rrr com voz'), R(5)], reps: 6,
  },
  {
    id: 'humming', cat: 'reson', title: 'Humming ressonante', subtitle: 'Voz ressonante · "mmm" na máscara',
    level: 'Iniciante', pitch: true,
    objective: 'Desenvolve uma voz ressonante, com sensação de vibração na face, e baixa colisão entre as pregas vocais.',
    steps: [
      'Lábios fechados, dentes afastados, língua relaxada.',
      'Produza "mmm" como quem concorda ("hmm-hmm").',
      'Procure a vibração nos lábios, nariz e face.',
      'Passe para palavras: "mmm-mia", "mmm-mãe", "mmm-mel".',
    ],
    tips: ['Se sentir vibração na garganta, suavize e suba ligeiramente o tom.'],
    cycle: [W(6, 'Mmm…'), R(4)], reps: 10,
  },
  {
    id: 'sirene', cat: 'reson', title: 'Sirenes / glissandos', subtitle: 'Flexibilidade de tom',
    level: 'Intermédio', pitch: true,
    objective: 'Aumenta a extensão vocal e a flexibilidade dos músculos laríngeos.',
    steps: ['Com "uuu" ou vibração de lábios, deslize do tom mais grave ao mais agudo.', 'Regresse do agudo ao grave sem quebras.', 'Use o biofeedback para ver a curva de tom.'],
    tips: ['Não force os extremos; a extensão aumenta com a prática.'],
    cycle: [W(6, 'Sobe ↗'), W(6, 'Desce ↘'), R(4)], reps: 6,
  },
  {
    id: 'vfe1', cat: 'func', title: 'Função vocal · /i/ sustentado', subtitle: 'Exercícios de Função Vocal (Stemple) — 1',
    level: 'Intermédio', pitch: true, stopwatch: true,
    objective: 'Aquecimento: sustentar a vogal /i/ o máximo de tempo possível num tom confortável (Fá4 mulheres, Fá3 homens), com foco anterior.',
    steps: ['Inspire calmamente.', 'Sustente "iii" o mais tempo possível, suave e com foco frontal.', 'Toque em "Terminei" quando parar — o tempo fica registado.'],
    tips: ['Faça 2 vezes, 2 vezes por dia.', 'Registe a evolução do tempo ao longo das semanas.'],
    cycle: [W(3, 'Inspire', 'in'), W(null, 'Sustente "iii"')], reps: 2,
  },
  {
    id: 'vfe2', cat: 'func', title: 'Função vocal · glissando ascendente', subtitle: 'Exercícios de Função Vocal (Stemple) — 2',
    level: 'Intermédio', pitch: true,
    objective: 'Alongamento: deslizar do tom mais grave ao mais agudo com a palavra "nôl" (lábios arredondados).',
    steps: ['Diga "nôl" e deslize do grave para o agudo.', 'Evite quebras de voz; se ocorrerem, continue.'],
    tips: ['2 repetições, 2 vezes por dia.'],
    cycle: [W(3, 'Inspire', 'in'), W(8, 'Glissando ↗'), R(5)], reps: 2,
  },
  {
    id: 'vfe3', cat: 'func', title: 'Função vocal · glissando descendente', subtitle: 'Exercícios de Função Vocal (Stemple) — 3',
    level: 'Intermédio', pitch: true,
    objective: 'Contração: deslizar do tom mais agudo ao mais grave com "nôl".',
    steps: ['Comece no agudo confortável e desça até ao grave.', 'Mantenha os lábios arredondados e a voz suave.'],
    tips: ['2 repetições, 2 vezes por dia.'],
    cycle: [W(3, 'Inspire', 'in'), W(8, 'Glissando ↘'), R(5)], reps: 2,
  },
  {
    id: 'vfe4', cat: 'func', title: 'Função vocal · notas sustentadas', subtitle: 'Exercícios de Função Vocal (Stemple) — 4',
    level: 'Avançado', pitch: true, stopwatch: true,
    objective: 'Força adutora: sustentar as notas Dó-Ré-Mi-Fá-Sol com "ôl", o máximo de tempo possível, suave.',
    steps: ['Sustente cada nota com "ôl" o mais tempo possível.', 'Toque em "Terminei" ao parar — o tempo fica registado.'],
    tips: ['Lábios arredondados, como dentro de uma palhinha.'],
    cycle: [W(3, 'Inspire', 'in'), W(null, 'Sustente "ôl"')], reps: 5,
  },
  {
    id: 'acento', cat: 'func', title: 'Método de acento', subtitle: 'Ritmo, respiração abdominal e voz',
    level: 'Intermédio', pitch: false,
    objective: 'Coordena respiração abdominal e fonação com padrões rítmicos acentuados.',
    steps: ['Em pé, mão no abdómen.', 'Produza "hu-HU-hu" em ritmo de largo (3/4), com impulso abdominal no acento.', 'Avance para andante e allegro, mantendo a voz solta.'],
    tips: ['O acento vem do abdómen, não da garganta.'],
    cycle: [W(10, 'hu-HU-hu…'), R(5)], reps: 6,
  },
  {
    id: 'projecao', cat: 'func', title: 'Projeção vocal', subtitle: 'Intensidade saudável',
    level: 'Intermédio', pitch: true,
    objective: 'Aumentar a intensidade vocal com apoio respiratório e sem tensão (útil em hipofonia).',
    steps: ['Inspire profundamente.', 'Diga "AAA" forte e sustentado, como para chamar alguém do outro lado da sala.', 'Passe a frases funcionais: "Bom dia!", "Olá, está bom?"'],
    tips: ['Pense "forte", não "gritado". Pare se houver dor.'],
    cycle: [W(3, 'Inspire', 'in'), W(6, '"AAA" forte'), R(5)], reps: 8,
  },
  {
    id: 'bocejo', cat: 'relax', title: 'Bocejo-suspiro', subtitle: 'Relaxamento da laringe',
    level: 'Iniciante', pitch: false,
    objective: 'Baixa a laringe, alarga a faringe e reduz a hiperfunção vocal.',
    steps: ['Inicie um bocejo com a boca aberta.', 'Na expiração, deixe sair um suspiro sonoro do agudo ao grave ("haaa").', 'Sinta a garganta aberta e solta.'],
    tips: ['Ótimo antes de usar muito a voz.'],
    cycle: [W(4, 'Bocejo', 'in'), W(5, 'Suspiro "haaa"'), R(3)], reps: 6,
  },
  {
    id: 'massagem', cat: 'relax', title: 'Massagem circunlaríngea', subtitle: 'Libertar tensão do pescoço',
    level: 'Iniciante', pitch: false,
    objective: 'Diminui a tensão da musculatura extrínseca da laringe.',
    steps: ['Com o polegar e o indicador, localize o osso hióide (acima da maçã-de-adão).', 'Faça pequenos círculos suaves de trás para a frente.', 'Desça pelos lados da cartilagem tiroideia, com pressão ligeira.', 'Puxe suavemente a laringe para baixo enquanto diz "mmm".'],
    tips: ['Nunca deve doer. Evite pressionar a zona das carótidas.'],
    cycle: [W(20, 'Massagem'), R(5)], reps: 4,
  },
  {
    id: 'pescoco', cat: 'relax', title: 'Alongamentos cervicais', subtitle: 'Ombros e pescoço soltos',
    level: 'Iniciante', pitch: false,
    objective: 'Reduz tensão musculoesquelética que interfere com a voz.',
    steps: ['Incline a cabeça para a direita (orelha ao ombro).', 'Volte ao centro e incline para a esquerda.', 'Rode os ombros para trás em círculos lentos.'],
    tips: ['Movimentos lentos e respiração tranquila.'],
    cycle: [W(10, 'Direita'), W(10, 'Esquerda'), W(10, 'Rodar ombros')], reps: 3,
  },
  {
    id: 'diafragma', cat: 'resp', title: 'Respiração diafragmática', subtitle: 'Base para a voz',
    level: 'Iniciante', pitch: false, breath: true,
    objective: 'Treina a respiração costo-diafragmática que suporta a fonação.',
    steps: ['Uma mão no peito e outra no abdómen.', 'Inspire pelo nariz: só a mão do abdómen sobe.', 'Expire lentamente pela boca com "sss".'],
    tips: ['Siga o círculo: expande ao inspirar, recolhe ao expirar.'],
    cycle: [W(4, 'Inspire', 'in'), W(2, 'Pausa', 'hold'), W(6, 'Expire "sss"', 'out')], reps: 6,
  },
  {
    id: 'sz', cat: 'resp', title: 'Controlo expiratório /s/', subtitle: 'Sopro sustentado e regular',
    level: 'Iniciante', pitch: false, stopwatch: true,
    objective: 'Melhora o controlo do fluxo expiratório. Comparar o tempo de /s/ com o de /z/ (relação s/z).',
    steps: ['Inspire profundamente.', 'Sustente "sss" o mais tempo possível, de forma regular.', 'Toque em "Terminei" quando acabar o ar.'],
    tips: ['Relação s/z > 1,4 pode sugerir alteração glótica.'],
    cycle: [W(3, 'Inspire', 'in'), W(null, 'Sustente "sss"', 'out')], reps: 3,
  },
  // ---- Deglutição ----
  {
    id: 'masako', cat: 'swallow', title: 'Manobra de Masako', subtitle: 'Língua entre os dentes · parede faríngea',
    level: 'Intermédio', pitch: false, caution: true,
    objective: 'Fortalece a parede posterior da faringe (exercício, sem alimentos).',
    steps: ['Coloque a ponta da língua suavemente entre os dentes da frente.', 'Mantenha a língua nessa posição e engula saliva.'],
    tips: ['Nunca realize com alimentos ou líquidos.'],
    cycle: [W(5, 'Engolir com língua presa'), R(10)], reps: 10,
  },
  {
    id: 'shaker', cat: 'swallow', title: 'Exercício de Shaker', subtitle: 'Elevação da cabeça · abertura do EES',
    level: 'Avançado', pitch: false, caution: true,
    objective: 'Fortalece os músculos supra-hióideos e melhora a abertura do esfíncter esofágico superior.',
    steps: ['Deitado de costas, sem almofada, ombros no chão.', 'Eleve a cabeça para olhar para os pés, sem levantar os ombros.', 'Isométrico: mantenha a posição; depois repetições rápidas.'],
    tips: ['Evitar em patologia cervical. Interrompa se tiver dor ou tonturas.'],
    cycle: [W(60, 'Manter elevação', 'hold'), R(60)], reps: 3,
  },
  {
    id: 'ctar', cat: 'swallow', title: 'Queixo contra resistência', subtitle: 'CTAR · alternativa ao Shaker',
    level: 'Intermédio', pitch: false, caution: true,
    objective: 'Ativa os supra-hióideos, sentado, com uma bola entre o queixo e o esterno.',
    steps: ['Sentado, coloque uma bola de borracha (12 cm) sob o queixo.', 'Pressione o queixo contra a bola e mantenha.', 'Depois faça 30 compressões rápidas.'],
    tips: ['Mantenha as costas direitas.'],
    cycle: [W(60, 'Pressionar a bola', 'hold'), R(30)], reps: 3,
  },
  {
    id: 'esforco', cat: 'swallow', title: 'Deglutição com esforço', subtitle: 'Força da base da língua',
    level: 'Iniciante', pitch: false, caution: true,
    objective: 'Aumenta a pressão da base da língua e reduz resíduos na valécula.',
    steps: ['Engula saliva apertando com força todos os músculos da boca e garganta.', 'Imagine engolir algo grande e espesso.'],
    tips: ['Com alimentos, apenas por indicação do Terapeuta da Fala.'],
    cycle: [W(4, 'Engolir com força'), R(8)], reps: 10,
  },
  {
    id: 'mendelsohn', cat: 'swallow', title: 'Manobra de Mendelsohn', subtitle: 'Prolongar elevação laríngea',
    level: 'Avançado', pitch: false, caution: true,
    objective: 'Prolonga a elevação da laringe e a abertura do esfíncter esofágico superior.',
    steps: ['Engula saliva e sinta a "maçã-de-adão" a subir.', 'No ponto mais alto, segure-a lá em cima 2–3 segundos.', 'Relaxe e termine a deglutição.'],
    tips: ['Use a mão no pescoço para sentir a elevação.'],
    cycle: [W(5, 'Engolir e segurar', 'hold'), R(10)], reps: 8,
  },
  {
    id: 'lingua_forca', cat: 'swallow', title: 'Força da língua', subtitle: 'Pressão língua-palato',
    level: 'Iniciante', pitch: false,
    objective: 'Fortalece a língua para melhor propulsão do bolo alimentar.',
    steps: ['Pressione a língua com força contra o céu da boca.', 'Mantenha, relaxe e repita.', 'Varie: ponta, meio e parte posterior da língua.'],
    tips: ['Pode usar uma espátula para resistência, por indicação clínica.'],
    cycle: [W(5, 'Pressionar', 'hold'), R(5)], reps: 10,
  },
];

export const exerciseDuration = (e) => {
  const per = e.cycle.reduce((s, c) => s + (c.secs ?? 10), 0);
  return Math.max(1, Math.round((per * e.reps) / 60));
};

// Valores de referência (adultos) para análise acústica
export function norms(sex) {
  const f0 = sex === 'M' ? [85, 180] : sex === 'F' ? [165, 255] : [85, 255];
  return {
    f0: { range: f0, unit: 'Hz' },
    jitter: { max: 1.04, unit: '%' },
    shimmer: { max: 3.81, unit: '%' },
    hnr: { min: 20, unit: 'dB' },
    mpt: { min: sex === 'M' ? 15 : sex === 'F' ? 12 : 12, low: 10, unit: 's', typical: sex === 'M' ? '25–35 s' : sex === 'F' ? '15–25 s' : '15–35 s' },
  };
}
