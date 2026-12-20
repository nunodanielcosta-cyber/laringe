# Glote · Voz & Deglutição

<img src="assets/logo.svg" width="96" alt="Logótipo Glote">

![Ecrãs da Glote](docs/screens.png)

Aplicação web progressiva (PWA) de **laringologia, voz e deglutição**, pensada para o telemóvel.
Funciona offline, instala-se no ecrã inicial e guarda todos os dados **apenas no dispositivo**.

## Funcionalidades

### 🎙️ Análise acústica da voz (no telemóvel)
- **F0** (média, mediana, desvio-padrão em Hz e semitons, mín./máx.) por autocorrelação normalizada.
- **Jitter** (local, absoluto, RAP) e **Shimmer** (local, dB, APQ3) com deteção ciclo-a-ciclo
  e refinamento por correspondência de forma de onda.
- **HNR** (relação harmónico-ruído).
- **Tempo máximo de fonação (TMF)** com 3 tentativas e registo da melhor.
- Visualização em tempo real (forma de onda, curva de tom, nota musical, nível), contorno de F0,
  semáforo face a valores de referência por sexo e avisos de qualidade (saturação, sinal fraco, instabilidade).
- Áudio captado em bruto (sem cancelamento de eco, supressão de ruído ou ganho automático).

### 📋 Questionários
| Escala | Itens | Ponto de corte |
|---|---|---|
| **VHI-10** — Índice de Desvantagem Vocal | 10 (0–4) | > 11 |
| **RSI** — Índice de Sintomas de Refluxo | 9 (0–5) | > 13 |
| **EAT-10** — Avaliação da Deglutição | 10 (0–4) | ≥ 3 (≥ 15: maior risco de aspiração) |
| **GRBAS** — escala perceptiva (clínico) | 5 (0–3) | G ≥ 1 |

Fluxo pergunta-a-pergunta, resultado com interpretação e histórico com tendência.

**Estado das traduções** (indicado na app em cada questionário):
- **EAT-10** — itens da adaptação portuguesa europeia (Queirós et al., *Rev Soc Port Med Fís Reabil* 2013;24(2)).
  Versão de referência validada: P-EAT-10 (Nogueira et al., *Dysphagia* 2015;30:511–520). EAT-10 © Nestlé Health Science.
- **VHI-10** — tradução de trabalho. Existe versão portuguesa europeia validada (CHU Porto, *J Voice*);
  o texto oficial deve substituir a tradução atual em `js/data.js` antes de uso clínico.
- **RSI** — tradução de trabalho. Não há validação publicada para o português europeu
  (o RSS-12 tem: *J Voice* 2023).
No GRBAS é possível ouvir a última gravação feita na app.

### 💪 Biblioteca de terapia
22 exercícios em 6 categorias — trato vocal semi-ocluído (palhinha, vibração de lábios/língua),
ressonância (humming, sirenes), função vocal (Exercícios de Função Vocal de Stemple, método de acento, projeção),
relaxamento (bocejo-suspiro, massagem circunlaríngea), respiração e **deglutição** (Masako, Shaker, CTAR,
deglutição com esforço, Mendelsohn, força da língua).
Cada exercício tem player guiado com temporizador, fases (inspirar/executar/manter/descansar), sinais sonoros
e hápticos, cronómetro para tempos máximos e **biofeedback de tom** em tempo real.

### 📈 Progresso
Tendências de cada parâmetro acústico, histórico das escalas, sequência de dias de treino, mapa de atividade
e exportação em **JSON/CSV** para partilhar com a equipa clínica.

## Executar

Não há passo de compilação — são ficheiros estáticos.

```bash
python3 -m http.server 8080
# abrir http://localhost:8080
```

O microfone exige **HTTPS** (ou `localhost`). Para usar no telemóvel, publique num serviço com HTTPS
e use "Adicionar ao ecrã principal".

### Publicação no GitHub Pages

O workflow `.github/workflows/pages.yml` publica a app automaticamente a cada push para `main`
(ou manualmente em *Actions → Publicar no GitHub Pages → Run workflow*).

Configuração única:
1. *Settings → Pages → Build and deployment → Source*: **GitHub Actions**.
2. Repositórios privados só têm Pages com GitHub Pro/Team/Enterprise; caso contrário, torne o repositório público.

A app fica em `https://<utilizador>.github.io/laringe/`.

## Estrutura

```
index.html            estrutura + barra de navegação
css/styles.css        design system (tema escuro, glassmorphism, gradientes)
js/app.js             ecrãs, navegação, player de exercícios, gráficos
js/dsp.js             motor de análise acústica (F0, jitter, shimmer, HNR, TMF)
js/worker.js          análise em segundo plano (Web Worker)
js/mic.js             captura de áudio bruto
js/data.js            questionários, exercícios e valores de referência
js/store.js           persistência local
sw.js, manifest       PWA / offline
assets/               logótipo e ícones
```

## Aviso

A Glote é uma ferramenta de apoio e monitorização, **não é um dispositivo médico** e não substitui a avaliação
por médico ORL ou Terapeuta da Fala. Os microfones de telemóvel variam: os valores absolutos podem diferir de
software clínico (Praat/MDVP) e são sobretudo úteis para acompanhar a evolução individual em condições semelhantes.
