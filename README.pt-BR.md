# DipStick H4 em português brasileiro

**Experimental. Sem teste no equipamento. Não instalar antes de identificar a placa e verificar o backup.** Somente NanoVNA-H4 de 4", F303. Base [DT-1.17](https://github.com/HamRadioDude/NanoVNA-DipStick/releases/tag/DT-1.17), e420fe9b5fc1c7f511be7a3464509d5c5fd68e99. O README original, os créditos e a licença GPL permanecem no repositório.

## Abrir e navegar

No pacote compilado, abra DipStick-H4.html no computador ou sirva a pasta do site com `python3 -m http.server 8136 --directory dist/site`. Abra http://localhost:8136/ e use /galeria/ para os 72 pares de imagens. No ZIP do site, execute o comando dentro da pasta extraída, omitindo `--directory dist/site`. O arquivo único dispensa servidor e não inclui a galeria. Prefira HTTPS no iPhone.

Toque em uma linha para entrar ou no título para ajuda. Use ▲/▼, Enter ou Jog. Segurar o jog central por 600 ms, Esc ou Voltar retorna. O painel externo fica abaixo do LCD no celular. Use PNG para salvar a tela. Ampliar depende do suporte do navegador. Inspeção registra entradas e as telas que faltam na sessão. Repetir aplica os eventos a partir do estado atual, sem restaurar o cenário inicial. Reiniciar conserva configurações, calibrações e resultados virtuais no armazenamento local da origem. Apagar os dados desse site zera a bancada. Trocar o idioma recarrega o módulo e mantém a memória virtual.

- Para a primeira calibração, entre em Calibrar, escolha HF e selecione OPEN (aberto), SHORT (curto) e LOAD (carga de 50 Ω) antes de cada medição. Repita OPEN na segunda etapa para testar o erro. Os nomes gravados nos acessórios aparecem em instruções e avisos.
- Em Teste de antena, escolha HF e 20m. Compare a antena de 14,05 MHz com curta, longa e as cargas. Toque na meta para digitar. Em Avançado, abra Smith, R + jX e o teste de impedância do coaxial. Para testar o cabo, alterne a ponta aberta e em curto mantendo o mesmo cabo, VF, perda e comprimento.
- ROE corresponde a SWR. HI indica leitura alta fora da escala. VF é o fator de velocidade, RL é a perda de retorno. Teste de cabo estima o comprimento e as perdas. Modo de ajuste acompanha uma frequência. Os planos ITU são os originais.

## Como funciona

O build extrai a tag com git archive em diretório temporário. O código original permanece disponível. pt/pt.json contém o catálogo UTF-8 e pt/expected.json as expectativas específicas de testes. pt/localize.py converte os caracteres em bytes 0x85–0x9E por escapes octais. Os símbolos técnicos 0x7F–0x84 são preservados. Cada glifo continua a ocupar um byte de texto, inclusive na quebra, largura e cópia. O gerador tools/dtfont.py usa Atkinson e DejaVu Sans. As máscaras compactadas têm quatro níveis de cobertura, exceto os dígitos gigantes em RLE original. Isso reduz a suavidade de alguns contornos. Ver pt/fonts e vna_modules/FONTS-LICENSE.md. Os avisos do LCD legado de toque e DFU usam frases curtas compatíveis com a fonte original.

O inglês e o português têm imagens independentes. O BIN inglês deixa apenas 20 bytes até a calibração de fábrica. Não há seletor no H4 nem novo campo persistente. No navegador, pt/web.c inclui tools/sim/dt_sim.c, que inclui dt_ui.c e dt_analyzer.c. A compilação liga dt_screens.c, dt_gfx.c e dt_fonts.c da mesma árvore usada no ARM. O canvas mostra pixels RGB do LCD em retrato 320 × 480. O vidro físico é 480 × 320. O relógio avança em passos virtuais, e os eventos usam dt_ui_input. O toque é processado na soltura usando o ponto inicial e a duração. A UI desta versão consome o primeiro ponto e espera a soltura, sem gesto contínuo de arraste. O jog simula a duração ao soltar, limitada a 5 s.

O navegador simula RF, acessórios, varreduras, flash, bateria, jog e LCD. Não executa o BIN nem emula o STM32, DMA, ADC, USB, cartão SD ou bootloader. A rotina física dos alvos de toque é um stub upstream. O modo DFU não grava nada no simulador. A inversão física do LCD e o brilho não são reproduzidos opticamente. A validação de peças e os gráficos rodam em C. Os erros de RF e a correção da calibração são modelos simplificados. Não use as leituras como medições.

## Reproduzir e atualizar

No Ubuntu 24.04 use git, make, gcc, gcc-arm-none-eabi 13.2.1, libnewlib-arm-none-eabi, Emscripten 3.1.6, Node, fontes fonts-dejavu-core e Python com Pillow 12.3.0. O checkout precisa conter a tag. Em um clone local do bundle, o remoto origin já aponta para o arquivo local.

```bash
git switch pt-br/h4
pt/build.sh
python3 -m http.server 8136 --bind 127.0.0.1 --directory dist/site
# Em outro terminal
npm install --no-save playwright@1.61.1
npx playwright install chromium webkit
node pt/browser.cjs
(cd dist && sha256sum -c SHA256SUMS)
```

Para gerar somente os fontes e inspecionar o diff, execute `stage=$(pt/tree.sh pt)`. Para o ARM use `SOURCE_DATE_EPOCH=1797508800 make -C "$stage" -j2 TARGET=F303 VERSION=DT-1.17-PT`. Use pt/tree.sh en, época 1797280046 e VERSION=DT-1.17 para a referência. O horário incorporado é fixo para reprodução. O manifesto registra o horário real. Caminhos temporários podem variar no ELF e MAP. A compilação normal na raiz sem o gerador continua em inglês.

Para atualizar, configure o remoto upstream para https://github.com/HamRadioDude/NanoVNA-DipStick.git e rode `git fetch upstream --tags`. Compare o novo código, os testes, as constantes de hardware, o linker e as notas da release. Atualize explicitamente tag, versões, épocas e hash de referência nos scripts. Classifique novos literais e obsoletos comparando inventory.json com pt/inventory.json. Revise escapes, tamanhos de buffers, usos distintos de uma mesma palavra, símbolos, glifos, galeria e margem física. Não aceite automaticamente um inventário novo. A série 2 requer revisão específica da geração e instalação.

## Publicação opcional

Não houve push ou publicação pública. Para um fork já criado e autorizado, após configurar Pages com GitHub Actions, publique a branch de trabalho e incorpore o workflow à branch padrão por revisão. Substitua SEU_USUARIO pelo dono do fork.

```bash
git remote add meu-fork https://github.com/SEU_USUARIO/NanoVNA-DipStick.git
git push -u meu-fork pt-br/h4
# Depois de integrar o workflow à branch padrão
gh workflow run pt-h4.yml --repo SEU_USUARIO/NanoVNA-DipStick --ref pt-br/h4 -f publish=true
```

A automação remota não foi executada. Para uma distribuição pública, mantenha disponível o código correspondente e as licenças junto ao site. A entrega privada atual usa Tailscale Serve. O site só contém o simulador, fontes de licença e galeria. Para retirar este serviço privado no host, desative somente as portas dedicadas com `sudo tailscale serve --https=8463 off`, `sudo tailscale serve --tcp=8464 off` e `systemctl --user disable --now dipstick-h4`.

## Verificação física obrigatória e recuperação futura

Consulte as [instruções da tag](https://github.com/HamRadioDude/NanoVNA-DipStick/blob/DT-1.17/README.md) antes de qualquer operação. A DT-1.17 original foi testada pelo upstream em 4.2, 4.3_MS e 4.4_ZK. A revisão deste aparelho é desconhecida. A 4.4_ZK usa SWC5351. Confirme o gerador real entre Si5351, MS5351 e SWC5351. O nome SI isolado não confirma uma revisão testada. Unidades que reportam 128 KiB não têm garantia do banco superior. Suspenda a instalação nesses casos, especialmente pelo [relato de perda de calibração](https://github.com/HamRadioDude/NanoVNA-DipStick/issues/34).

1. Obtenha foto da etiqueta e da versão, confirme H4, gerador, capacidade informada, firmware anterior e calibrações. Registre leituras de referência. Guarde cópia adicional em SD quando suportado.
2. Somente com o proprietário e placa confirmada, entrar em DFU segurando o jog ao ligar. Tela escura é esperada. Identificar 0483:df11 com dfu-util -l e confirmar que só o H4 pretendido está presente.
3. Em unidade compatível de 256 KiB, o comando de leitura documentado é `dfu-util -d 0483:df11 -a 0 -s 0x08000000:262144 -U h4-backup.bin`. Repetir com outro nome, conferir os 262144 bytes, comparar com cmp e guardar os hashes e duas cópias independentes. Parar se houver divergência, erro de leitura ou dúvida sobre a restauração.
4. Só após conferir os requisitos, a imagem e obter autorização para o teste físico, o procedimento da série 1 usa o BIN H4 em 0x08000000 via DFU, opção leave. A sintaxe é `dfu-util -d 0483:df11 -a 0 -s 0x08000000:leave -D ARQUIVO_H4.bin`. Não usar erase total, não tocar option bytes e não aplicar esta receita a DT-2. Não confundir o arquivo HEX com o BIN.
5. Desligar e ligar, verificar gerador, toque, jog, gráficos, bateria, leituras em cargas conhecidas, importação e persistência após desligamento. Se não iniciar ou perder calibrações, parar, reentrar em DFU pelo jog e restaurar o backup integral verificado do mesmo aparelho no endereço inicial pelo procedimento anterior. Isso reverte também os dados posteriores ao backup. Não houve gravação física neste projeto.

Veja [o relatório](RELATORIO-H4.md) para resultados e limites.
