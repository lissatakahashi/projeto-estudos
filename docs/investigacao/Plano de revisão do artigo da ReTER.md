# Plano de revisão do artigo da ReTER

23 de dez. de 2026

## 1. Diagnóstico e estratégia

Somente reescrever o artigo dificilmente bastará: parte das críticas recai sobre o desenho da gamificação e sobre a falta de evidências. Os dois avaliadores recomendaram rejeição. O Avaliador C diz que o estudo “carece de resultados”, e o Avaliador B pede os cenários e resultados dos testes funcionais.

| Rota | O que envolve | O que responde | Avaliação |
| --- | --- | --- | --- |
| A. Só texto | Reescrita com o que já existe | Clareza, coerência, regras e comparação | Insuficiente: mantém as falhas do pet, das recompensas e dos testes |
| **B. Texto, melhorias e testes (recomendada)** | Rota A, ajustes na gamificação e testes funcionais documentados | Quase todos os pontos dos pareceres | Melhor relação entre esforço e ganho |
| C. Rota B e estudo com usuários | Rota B e avaliação de usabilidade com estudantes | Também a ausência de evidência empírica | Mais forte, porém depende de apreciação ética e de mais tempo |

**Enquadramento na revista.** A ficha do Avaliador B pergunta sobre a “análise da tecnologia”. Isso sugere a seção Análise de Tecnologias Educacionais Inovadoras, embora o manuscrito siga a estrutura de artigo original. Confirme no portal qual seção foi escolhida. A recomendação é submeter nessa seção, com 12 a 20 páginas e esta estrutura ([diretrizes da ReTER](https://periodicos.ufsm.br/reter/about/submissions)):

1. Introdução
2. Tecnologias correlatas
3. Análise da tecnologia e discussões (critérios, desenho da gamificação, testes, potencialidades e fragilidades)
4. Conclusões

**Forma da nova submissão.** A decisão foi de não aceite, e a carta informa que a revista aceita novas submissões em fluxo contínuo. Trate o texto como um trabalho substancialmente revisado e informe o editor, com transparência, sobre a versão anterior.

**Sobre a Rota C.** Pesquisa com estudantes exige consultar o Comitê de Ética em Pesquisa antes da coleta. Menores de idade exigem, em regra, assentimento e consentimento dos responsáveis. Restringir a amostra a universitários maiores de 18 anos simplifica o processo. O instrumento pode ser o SUS (System Usability Scale), que mede usabilidade, e não redução de procrastinação.

## 2. Matriz de respostas aos pareceres

Há 13 pontos a tratar. A coluna Tipo indica se a solução está no texto, no projeto ou na produção de evidência.

| Nº | Apontamento | Ação | Tipo | Prioridade |
| --- | --- | --- | --- | --- |
| B1 | Não diz como os requisitos foram definidos | Descrever fontes, técnica e critérios realmente usados (seção 4.4) | Texto | Alta |
| B2 | Faltam cenários e resultados de testes, sobretudo de invalidação e recompensa | Automatizar testes e incluir quadro de cenários (P1, P2) | Projeto e evidência | Alta |
| B3 | Falta comparação com Estudo360 e Study Bunny | Incluir quadro comparativo (seção 4.3) | Texto | Alta |
| B4 | Análise superficial e pouco crítica | Discutir potencialidades, fragilidades e contribuições | Texto | Alta |
| C1 | Elementos sem relação clara com o estudo; não há níveis nem desafios | Mapear cada elemento a um comportamento de estudo; criar níveis e desafios; narrativa leve (P5, P6) | Projeto e texto | Alta |
| C2 | “Alimentar o pet aumenta a fome” | Renomear Fome para Saciedade na interface, no código e no texto (P3) | Projeto e texto | Alta, baixo esforço |
| C3 | Regra da outra guia “caiu de paraquedas” no resumo | Apresentar a finalidade junto da regra | Texto | Alta |
| C4 | Tecnologias incoerentes entre resumo, introdução e Seção 3.2 | Citar React, TypeScript e Supabase nas três; ferramentas de apoio em uma única frase | Texto | Alta |
| C5 | Seções 2, 3 e 4 sem parágrafo de abertura | Inserir preâmbulos | Texto | Média |
| C6 | Parâmetros 25/5/15/4 sem justificativa | Declarar que são a configuração clássica, não um valor derivado de evidência | Texto | Alta |
| C7 | Não informa moedas, preços nem calibração | Extrair as regras do código, calibrar e publicar em quadro (P3) | Projeto e texto | Alta |
| C8 | Recompensa ignora o cumprimento do planejado | Criar bônus por meta cumprida (P4) | Projeto | Alta |
| C9 | Pet desconectado: sem decaimento, evolução ou consequência | Vincular o pet à rotina de estudo (P5) | Projeto e texto | Alta |

O ponto geral do Avaliador C sobre a falta de evidência de redução da procrastinação só se resolve com estudo empírico. Testes funcionais demonstram que as regras funcionam, não que a plataforma produz efeito. O artigo deve manter essa distinção.

## 3. Problemas não apontados pelos avaliadores

O mais grave está nas capturas de tela: os saldos de moedas não fecham. O painel de progresso mostra 25 moedas ganhas. A loja mostra três itens adquiridos, de 20, 35 e 70 moedas, que somam 125, além de gastos de 5 moedas com o pet. Pode ser carga manual de dados de teste, alteração posterior de preços ou falha na carteira. É preciso descobrir a causa antes de publicar novas telas (I3).

| Problema | Por que importa | Correção |
| --- | --- | --- |
| Falta a declaração de uso de IA generativa antes das referências | As diretrizes da ReTER a exigem | Incluir declaração com ferramentas, finalidades e etapas |
| Estados do pet se sobrepõem (Feliz ≥ 60 e Satisfeito ≥ 85) e não há precedência entre Fome e Feliz | As regras ficam ambíguas | Definir a ordem de avaliação |
| RN7 diz que a sessão “poderá ser invalidada” | Uma regra de negócio precisa ser determinística | Informar exatamente quando invalida |
| Há 7 conquistas, sequência de dias e recomendações que o texto não descreve | O Avaliador C não viu níveis nem desafios; o que existe ficou invisível | Acrescentar quadro de conquistas e regras das recomendações |
| Usar IA aparece como objetivo específico e como diferencial | É método de desenvolvimento, não contribuição educacional | Manter apenas na metodologia e na declaração |
| Seções 2.4 e 2.5 tratam de frameworks, código limpo e IA | Ocupam espaço sem sustentar a análise | Remover ou reduzir a um parágrafo |
| A Seção 2.4 cita testes unitários, mas o artigo não relata teste automatizado | Expõe uma lacuna | Implementar os testes ou remover a menção |
| A discussão afirma que a invalidação procura reduzir atividades ligadas à procrastinação | A redação sugere efeito não avaliado | Escrever “foi concebida para desestimular” |
| Referências sem DOI ou URL e incompletas (Silva, 2025; Hessel e Lemes, sem ano) | A revista pede DOI ou URL quando houver | Revisar pela NBR 6023 |
| Citação “JÚNIOR, 2017” | A entrada correta é SILVA JÚNIOR | Corrigir no texto e na lista |
| Painel mostra 65,9% de sessões invalidadas | Dados de teste parecem resultado de uso | Gerar capturas com uma conta de demonstração coerente |
| Capturas da loja e do painel têm texto ilegível em página | Prejudica a avaliação das regras | Recortar as áreas relevantes |
| Público-alvo oscila entre estudos escolares e universitários | Afeta justificativa e ética | Definir o público e manter em todo o texto |

O Quadro 3 (síntese dos casos de uso) pode ser removido para abrir espaço aos quadros de regras e testes.

## 4. Reescrita do artigo

Os trechos abaixo são propostas. O que está entre colchetes depende de informação dos autores ou dos resultados do projeto, e não deve ser preenchido por suposição.

### 4.1 Resumo

> A procrastinação acadêmica está associada ao acúmulo de tarefas, à ansiedade e ao menor rendimento. Este trabalho analisa uma plataforma web que integra o método Pomodoro a elementos de gamificação para apoiar a organização dos estudos. A aplicação, desenvolvida com React, TypeScript e Supabase, oferece sessões configuráveis, moedas virtuais, conquistas, ambiente personalizável, *pet* virtual e painel de progresso. Para desestimular a dispersão, a sessão abandonada não gera recompensa; o estudante pode, contudo, autorizar a troca de guia para consultar materiais de estudo. A análise considerou \[critérios\] e \[N\] cenários de teste funcional, dos quais \[N\] apresentaram o resultado esperado. \[Principal potencialidade e principal fragilidade observadas.\] Não houve avaliação com usuários, portanto não se afirmam efeitos sobre motivação, desempenho ou procrastinação.

### 4.2 Introdução: objetivo e contribuição

> O objetivo deste trabalho é apresentar e analisar uma plataforma web gamificada, baseada no método Pomodoro, para apoio à organização dos estudos. A contribuição está em um conjunto explícito e testável de regras que condiciona as recompensas ao comportamento de estudo: conclusão válida do ciclo de foco, cumprimento da meta planejada e regularidade.

Use a segunda frase somente depois de implementar P4 e P5. Reduza os seis objetivos específicos a três: especificar, implementar e analisar.

### 4.3 Tecnologias correlatas

| Critério | [Study Bunny](https://apps.apple.com/us/app/id1478345385) | [Estudo360](https://ric.cps.sp.gov.br/bitstream/123456789/27977/1/20242S_Andressa%20Evelyn%20de%20Sa%20Silva_OD2415.pdf) | Proposta |
| --- | --- | --- | --- |
| Ambiente | Aplicativo móvel | Aplicativo Android | Web |
| Temporizador | Cronômetro de estudo com pausa | Pomodoro configurável | Pomodoro configurável |
| Recompensa | Moedas e loja | Pontos, níveis e recompensas por nível | Moedas, loja e conquistas |
| Personagem | Coelho personalizável | Não identificado | *Pet* alimentado com moedas |
| Abandono de sessão | Não identificado | Não identificado | Invalida, com opção de trocar de guia |
| Organização | Lista de tarefas, *flashcards* e acompanhamento | Calendário e notas | Objetivo por sessão e painel |

Esse quadro se baseia na página da loja do Study Bunny e em leitura parcial do TCC do Estudo360. Instalem o Study Bunny e leiam o trabalho integralmente antes de publicar. “Não identificado” não significa que o recurso não exista.

A simples integração de cronômetro, moedas e personagem não é inédita, pois o Study Bunny já a oferece. A contribuição deve se apoiar nas regras de recompensa, na invalidação e na documentação verificável.

### 4.4 Método: definição dos requisitos e critérios de análise

> Os requisitos foram definidos a partir de \[análise dos trabalhos correlatos / experiência da autora / reuniões com o orientador\]. Cada necessidade identificada foi registrada como requisito funcional, requisito não funcional ou regra de negócio e priorizada segundo \[critério\]. A plataforma foi analisada quanto a: (i) conformidade funcional, por cenários de teste; (ii) coerência entre elementos de gamificação e comportamentos de estudo; e (iii) comparação com tecnologias correlatas.

### 4.5 Justificativa dos tempos do Pomodoro

> A plataforma adota como padrão 25 minutos de foco, 5 de pausa curta, 15 de pausa longa e 4 ciclos, que correspondem à configuração clássica do método (CIRILLO; FERNÁNDEZ, 2020). Trata-se de uma convenção, e não de valores demonstrados como ótimos. Comparações entre pausas sistemáticas e autorreguladas têm resultados mistos (BIWER et al., 2023; SMITS; WENZEL; DE BRUIN, 2025), razão pela qual os tempos são configuráveis.

Fontes: [Biwer et al. (2023)](https://pubmed.ncbi.nlm.nih.gov/36859717/) observaram benefícios de humor com pausas sistemáticas, sem diferença em esforço mental ou conclusão de tarefas. Os esquemas testados foram de 24/6 e 12/3 minutos. [Smits, Wenzel e de Bruin (2025)](https://doi.org/10.3390/bs15070861) observaram aumento mais rápido da fadiga com 25/5, sem diferença global em produtividade. Leiam ambos antes de citar.

Na fundamentação da gamificação, acrescentem a meta-análise de [Sailer e Homner (2020)](https://doi.org/10.1007/s10648-019-09498-w) e substituam, quando possível, TCCs citados como evidência por artigos revisados por pares.

### 4.6 Quadro de desenho da gamificação

Este quadro responde diretamente ao item C1. As linhas marcadas como propostas só entram após a implementação.

| Elemento | Comportamento de estudo | Regra | Situação |
| --- | --- | --- | --- |
| Moedas | Concluir o ciclo de foco | \[moedas por minuto\] | Existente |
| Bônus de meta | Cumprir o que foi planejado | \[valor\] | Proposta (P4) |
| Conquistas | Iniciar e persistir | 1, 4 e 10 sessões válidas, entre outras | Existente |
| *Pet* | Manter a rotina | Decaimento e evolução | Proposta (P5) |
| Níveis e desafios | Progredir a cada semana | \[limiares\] | Proposta (P6) |
| Invalidação | Evitar dispersão | \[condições exatas\] | Existente |

### 4.7 Preâmbulos

> **Seção de tecnologias correlatas:** Esta seção apresenta os conceitos que orientam o desenho da plataforma e compara soluções similares, a fim de situar a contribuição proposta.

> **Seção de análise:** Esta seção descreve os critérios de análise, a plataforma, suas regras de gamificação e os testes realizados, e discute potencialidades e fragilidades.

### 4.8 Declaração de uso de IA

> Os autores utilizaram GitHub Copilot \[versão ou modelo\] no apoio à implementação do código. \[Informar ferramentas usadas na redação ou revisão do texto, com finalidade e etapa.\] Todo o conteúdo foi revisado pelos autores, que assumem integral responsabilidade por ele.

Declare também qualquer assistente usado na redação, inclusive o apoio recebido nesta revisão.

## 5. Prompts de investigação do projeto

Execute a investigação antes de alterar qualquer linha, pois o código é a fonte de verdade do artigo. Os prompts foram escritos para o GitHub Copilot em modo agente no VS Code. Use uma conversa por prompt e confira as respostas no código.

**Preâmbulo, a colar no início de cada prompt de investigação:**

```
Atue como engenheiro de software revisor. Não altere nenhum arquivo.
Baseie cada afirmação no código ou nas migrações do repositório e cite
arquivo e linha. Se algo não existir ou não puder ser determinado,
escreva "não encontrado". Não suponha. Responda em português e grave
o relatório em docs/investigacao/<nome>.md.
```

A última linha é a única gravação permitida.

**I1. Mapa do projeto**

```
Mapeie a arquitetura: rotas, componentes, stores Zustand, serviços,
tabelas e funções do Supabase, políticas RLS e testes existentes.
Monte uma matriz RF1-RF11, RNF1-RNF6 e RN1-RN8 com: implementado,
parcial ou ausente, e a evidência de cada um.
```

**I2. Sessão, invalidação e recompensa**

```
Documente a máquina de estados da sessão Pomodoro. Informe todas as
condições que levam a concluída, cancelada ou invalidada, incluindo:
troca de guia com a opção ligada e desligada, recarregar a página,
fechar o navegador, navegar para outra rota, suspender o computador,
perder a conexão e abrir duas guias. Informe como o tempo é medido
(timestamps ou contagem em setInterval) e a fórmula exata das moedas,
com exemplos para 5, 25 e 50 minutos. Há risco de recompensa dupla?
Gere um diagrama de estados em Mermaid.
```

**I3. Economia e integridade da carteira**

```
Liste todas as operações que alteram o saldo de moedas e o inventário.
Informe se o cálculo ocorre no cliente ou no banco, se é atômico e se
um usuário autenticado consegue alterar o próprio saldo pela API do
Supabase. Verifique as políticas RLS e a proteção da área de
administração no servidor. Investigue esta inconsistência: o painel
mostra 25 moedas ganhas, mas a conta possui itens de 20, 35 e 70
moedas e registra alimentações de 5 moedas. Liste as causas possíveis
e a consulta SQL somente de leitura que confirma cada uma.
```

**I4. Pet virtual**

```
Informe como Fome e Humor são armazenados, valores iniciais, limites,
se diminuem com o tempo ou com a falta de estudo, a ordem de avaliação
dos estados Fome, Neutro, Feliz e Satisfeito e como o intervalo de
60 segundos é garantido. Liste todos os pontos em que o termo "fome"
aparece na interface, no código e no banco.
```

**I5. Conquistas, estatísticas e recomendações**

```
Documente cada conquista (critério e onde é avaliada), o cálculo da
sequência de dias, da taxa de conclusão, da taxa de invalidação e da
média diária, e cada regra de recomendação com seu limiar. Informe o
tratamento de fuso horário.
```

**I6. Qualidade, acessibilidade e LGPD**

```
Execute lint, verificação de tipos e testes existentes e relate os
resultados reais. Avalie rótulos, navegação por teclado e contraste nas
telas. Verifique a validação da idade mínima, o registro do
consentimento e a possibilidade de excluir a conta e os dados.
Classifique os achados por gravidade.
```

## 6. Prompts de implementação

Implemente uma história por branch, com testes e revisão humana antes do merge. Os valores numéricos abaixo são propostas de projeto, sem validação empírica, e o artigo deve apresentá-los assim.

**Preâmbulo, a colar no início de cada prompt de implementação:**

```
Leia os relatórios em docs/investigacao. Antes de codificar, apresente
um plano curto e os arquivos afetados e aguarde aprovação. Preserve o
comportamento existente fora do escopo. Alterações de banco devem ser
feitas por migração, com RLS. Escreva testes para cada critério de
aceite. Ao final, execute lint, tipos e testes e mostre a saída real.
```

**P1. Base de testes (itens B2)**

História: como autor, quero testes automatizados para demonstrar que as regras funcionam.

```
Configure Vitest e Testing Library, e Playwright para os fluxos de
ponta a ponta, em ambiente de teste separado da produção. Isole as
regras de sessão, recompensa e pet em funções puras testáveis, sem
mudar o comportamento. Controle o relógio nos testes.
```

**P2. Cenários de invalidação e recompensa (item B2)**

```
Implemente e identifique os cenários abaixo. Se o comportamento atual
divergir do esperado, registre a falha antes de corrigir. Gere
docs/testes/resultados.md com ID, pré-condição, passos, esperado,
obtido, situação, data e hash do commit.
CT01 conclusão válida credita as moedas uma única vez
CT02 cancelamento não credita
CT03 troca de guia com opção desligada invalida
CT04 troca de guia com opção ligada mantém a sessão
CT05 recarregar a página durante a sessão segue a regra documentada
CT06 pausa e retomada preservam o tempo restante
CT07 duas guias não geram crédito duplicado
CT08 saldo insuficiente impede compra e alimentação
CT09 usuário comum não acessa a administração
CT10 cliente não consegue alterar o próprio saldo diretamente
```

**P3. Saciedade e economia explícita (itens C2 e C7)**

História: como estudante, quero entender quanto ganho, quanto custa cada item e o efeito de alimentar o pet.

```
Renomeie Fome para Saciedade na interface, no código e no banco, com
migração que preserve os dados. Renomeie o estado Fome para "Com fome".
Defina a precedência: Com fome, Satisfeito, Feliz, Neutro. Centralize
a tabela de recompensas e preços em um único local no servidor. Mostre
antes de iniciar a sessão quantas moedas ela renderá. Aceite: alimentar
aumenta a Saciedade, e a regra exibida coincide com a creditada.
```

Para calibrar, registre uma meta de projeto. Exemplo: se 25 minutos renderem 5 moedas (a confirmar em I2), um item de 70 moedas exige 14 ciclos, ou 5 h 50 min de foco.

**P4. Recompensa pelo cumprimento do planejado (item C8)**

História: como estudante, quero ser recompensado por cumprir o que planejei.

```
Ao concluir uma sessão válida, pergunte se o objetivo foi cumprido:
sim, parcialmente ou não. Credite bônus proposto de 2 moedas para sim,
1 para parcialmente e 0 para não, uma única vez por sessão. Exija
duração mínima e limite os bônus diários. Registre a resposta e mostre
a taxa de metas cumpridas no painel. Responder "não" não penaliza.
```

O cumprimento é autodeclarado. O artigo deve reconhecer essa limitação.

**P5. Pet ligado à rotina (item C9)**

História: como estudante, quero que o pet reflita minha constância.

```
Implemente decaimento da Saciedade e do Humor calculado no servidor a
partir do último registro. Proposta: 10 pontos por dia sem sessão
válida, com piso de 20. Implemente evolução em três estágios por número
de dias com estudo, com imagem própria para cada estágio e estado.
Sem morte nem perda de itens: a consequência é reversível. Mostre na
interface por que o pet mudou.
```

**P6. Níveis, desafios e narrativa (item C1)**

```
Crie níveis baseados em sessões válidas acumuladas e três desafios
semanais ligados a estudo: dias com sessão, metas cumpridas e ciclos
completos. Apresente a progressão como a jornada da coruja, com textos
curtos por nível. Não crie ranking. Mantenha os limiares configuráveis.
```

**P7. Demonstração e capturas**

```
Crie um script de carga para uma conta de demonstração, apenas no
ambiente de teste, cujo saldo seja derivado das próprias transações.
Não use dados pessoais reais.
```

Identifique no artigo que as capturas usam dados fictícios de demonstração.

## 7. Sprints, decisões e checklist

Quatro sprints curtas organizam a Rota B, cada uma com entrega verificável. A duração de cada sprint depende da disponibilidade da equipe.

| Sprint | Conteúdo | Entrega | Critério de pronto |
| --- | --- | --- | --- |
| 1. Diagnóstico | I1 a I6 | Relatórios e causa da inconsistência de moedas | Toda afirmação conferida no código |
| 2. Correções e testes | P1 a P3 | Cenários CT01 a CT10 executados | Testes aprovados e resultados registrados |
| 3. Gamificação | P4 a P6 | Metas, pet e níveis funcionando | Critérios de aceite demonstrados |
| 4. Artigo | P7 e seção 4 | Manuscrito revisado | Checklist completo |

Se o prazo for curto, P6 é o primeiro item a adiar. Nesse caso, declare níveis e desafios como trabalho futuro.

### Decisões dos autores

- [ ] Confirmar a seção da revista usada e a da nova submissão
- [ ] Escolher a rota A, B ou C
- [ ] Informar como os requisitos foram realmente definidos
- [ ] Definir o público-alvo
- [ ] Aprovar os valores de bônus, decaimento e níveis
- [ ] Informar todas as ferramentas de IA usadas no código e no texto

### Checklist de submissão

- [ ] Template oficial da ReTER, em DOC, DOCX ou ODT, com 12 a 20 páginas
- [ ] Título, resumo e palavras-chave em duas línguas
- [ ] Autoria anonimizada no texto, nas capturas, nos links e nos metadados
- [ ] Declaração de uso de IA antes das referências
- [ ] Citações (NBR 10520) e referências (NBR 6023) com DOI ou URL
- [ ] Todos os números do texto rastreáveis ao código ou aos testes
- [ ] ORCID e afiliação de cada autor nos metadados do portal
- [ ] Nenhuma afirmação de efeito sobre motivação ou procrastinação sem estudo
