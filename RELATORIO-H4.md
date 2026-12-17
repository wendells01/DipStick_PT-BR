# Entrega experimental H4 · 17/12/2026

Firmware gerado no commit 07f56b25753b6c4a1f3116f70e3c06fdc3ce8674. Entrega do HTML portátil em 9ff323f. A branch pt-br/h4 preserva os módulos upstream. O coordenador fez a integração, o ARM e o adaptador WebAssembly. Dois pesquisadores GPT-6 Luna High consultaram o upstream e prepararam o catálogo. GPT-6.1 Terra Medium fez inspeção visual. Sem Claw ou gravação física.

A [DT-1.17](https://github.com/HamRadioDude/NanoVNA-DipStick/releases/tag/DT-1.17) corrige o [problema de sobreposição da 1.16](https://github.com/HamRadioDude/NanoVNA-DipStick/issues/127) via [PR 138](https://github.com/HamRadioDude/NanoVNA-DipStick/pull/138). As [pré-releases da série 2 até test6](https://github.com/HamRadioDude/NanoVNA-DipStick/releases/tag/DT-2.0-test6) já mudam o formato e dividem a imagem. A [discussão 147](https://github.com/HamRadioDude/NanoVNA-DipStick/issues/147) explica a pressão de memória. A tag estável já tem a bancada C automatizada, sem frontend interativo encontrado nela. Não foi feita busca exaustiva em todos os forks.

## Auditoria em bytes

| Medida | EN | PT-BR |
|---|---:|---:|
| BIN |145388|143144|
| Até 0x08023800 |20|2264|
| .text |84940|85060|
| .rodata |59728|57364|
| .data |264|264|
| .bss |31640|31640|
| Vetores / exidx |416 / 8|416 / 8|
| .mstack / .pstack |256 / 512|256 / 512|
| RAM fixa até __heap_base__ |32672|32672|
| Margem até 32 KiB garantidos |96|96|
| .heap nominal |8288|8288|

O agregado GNU size inclui outras seções, especialmente o heap em bss. A RAM fixa termina em 0x20007FA0 e o linker modela 40 KiB em ram0. A margem de 96 bytes não mede a pilha em execução. Não houve medição dinâmica de pico no STM32. hardware.h e o linker reservam 74 KiB de 0x0802D800 até 0x08040000 exclusivo, sete calibrações de 10 KiB, resultados em 0x0803F000 e configuração em 0x0803F800. O limite mais restritivo protege o slot antigo antes da importação. O arquivo MAP confirma os ASSERT originais. O layout lógico não prova a capacidade da placa. Não foi gerado contêiner DFU, pois a série 1.17 distribui BIN para gravação via DFU.

## Critérios

| Nº | Resultado | Evidência em dist/ |
|---|---|---|
|1|PASSOU|en/H4.bin reproduz byte a byte o SHA oficial, após fixar a data de compilação.|
|2|PASSOU|pt/H4.bin, HEX, ELF, MAP e rebuild.txt.|
|3|PASSOU|19 valores de V_MENU a V_ADV, todos visitados em browser.log.|
|4|PARCIAL|441 chaves, 368 valores diferentes incluindo ajustes de formato. Classificação em pt/inventory.json. Não há prova exaustiva dos textos de todos os ramos físicos.|
|5|PASSOU|26 letras acentuadas, símbolos preservados e auditoria de glifos nas cenas exercitadas, pt/issues.log vazio.|
|6|PASSOU|browser.log, portable.log e tailscale.log, 19/19 em cada motor.|
|7|PASSOU|pt/web.c usa dt_sim.c e o mesmo conjunto de fontes C da imagem.|
|8|PASSOU|Touch Playwright em 390 × 844 e após mudança para 1100 × 850. Sem validação no iPhone.|
|9|PASSOU|Setas, jog curto, longo, tecla Esc e retorno.|
|10|PASSOU|Antena, acessórios e cabo alimentam a varredura. Ver pt/tests.log e numeric.txt.|
|11|PASSOU|OPEN repetido gera aviso, SHORT e LOAD completam a sequência, reinício preserva o slot.|
|12|PASSOU|Gráficos ROE, Smith e R + jX. Ver capturas 34–36 e *-chart.png.|
|13|PASSOU|site/galeria tem 72 pares reais, 144 PNG. Não esgota todas as combinações de dados e estados.|
|14|PASSOU|pt/audit.log, pt/issues.log, inspeção visual dos 72 estados. O tema vermelho tem contraste secundário baixo.|
|15|PASSOU|host.log, en/tests.log e pt/tests.log, 703 verificações ok por idioma, zero falhas. ASan e UBSan com exceção object-size do CI upstream.|
|16|PASSOU|sections.txt, H4.map, SHA256SUMS e tabela acima. Auditoria estática.|
|17|PASSOU|Algoritmos intactos. numeric.txt confere cabo de 10 m, perdas de 0,26 e 0,60 dB, tabela e ROE 1,200 e 1,250 com as mesmas entradas.|
|18|PARCIAL|BIN PT reproduzido em segunda árvore, inglês igual ao oficial. ELF/MAP contêm caminhos temporários. Actions não executado remotamente.|
|19|PASSOU|README.pt-BR.md e pt/build.sh.|
|20|PASSOU|Ausência de teste físico documentada. Instalação segue bloqueada.|

Corrigidos durante os testes um nome de banda longo demais para o buffer de calibração, ajuda cortada, conflito entre ABRIR e ABERTO, nomes internos de telas traduzidos, teclas largas, falta de glifos no indicador gigante e rótulo de banda fora do gráfico. HI foi preservado no indicador. Os avisos de compilação remanescentes incluem CMSIS sobre sp, diagnósticos de formatação dos testes e funções de análise sem protótipos no teste de importação que descarta essas rotinas ao linkar. O código original também os emite. Não são evidência de validação física.

O navegador é um simulador com passos virtuais. Não cobre temporização elétrica, alvos físicos de toque, memória real, bootloader, RF ou SD físico. Não foram executados Firefox, Edge e Safari em aparelho. O serviço Tailscale foi verificado pela própria máquina, com HTTPS e endereço explicitamente resolvido e com navegação pelos dois motores via IP da tailnet. O teste remoto desde o iPhone permanece pendente.

## Revisão de sobreposições

O teste anterior verificava bordas, listas e teclas, mas falhou em detectar colisões entre textos independentes. A nova auditoria compara os limites dos glifos no mesmo quadro, descontando texto coberto por um retângulo opaco, e acrescenta 48 combinações de cabo, unidade, comprimento e terminação. A indicação de ponta fica no cabeçalho. O tamanho da leitura considera a largura da unidade e da conversão. A indicação de desvio da antena usa a diferença seguida de “acima da meta” ou “abaixo da meta”. Os gráficos reservam as laterais para as escalas e evitam desenhar o numeral 2 sobre 2:1. Nenhum cálculo de RF foi alterado.
