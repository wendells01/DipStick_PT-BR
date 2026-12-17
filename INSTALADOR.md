# Instalador WebDFU do H4 e H

[Abrir o instalador](https://wendells01.github.io/DipStick_PT-BR/installer/) · [Simulador](https://wendells01.github.io/DipStick_PT-BR/)

**Instalação experimental para H e H4, sem validação em hardware.** O proprietário precisa identificar a placa, conferir a capacidade e ter um plano de recuperação. Não prossiga se o equipamento precisar permanecer operacional, se o gerador ou a revisão forem incertos ou se não puder recuperar por DFU.

## Instalação e retorno

1. Em Chrome ou Edge de computador com HTTPS, selecione H ou H4 no campo Modelo. A troca reinicia a identificação. Confira a prévia, o tamanho da tela, a revisão e o firmware. O iPhone serve para simulação.
2. Use um perfil normal do navegador. Conecte em DFU, faça a leitura dupla, use **Salvar e verificar** com um novo nome ou baixe o BIN e selecione novamente o arquivo salvo. Guarde uma segunda cópia e o SHA-256 fora do computador. Um número de série USB é necessário para registrar localmente a associação do backup à instalação. Ele sozinho não identifica o modelo.
3. Confira o BIN, execute o ensaio em RAM, aceite o risco e confirme digitando a ação e o modelo mostrados. O site repete a leitura dupla antes de alterar a flash. Mantenha a alimentação, o cabo e a aba ativos. Só reinicie manualmente depois da verificação completa. Erro ou desconexão durante a escrita exige permanecer em DFU ou voltar a esse modo.
4. Para voltar, use o mesmo perfil, endereço do site, revisão e aparelho. Conecte em DFU e selecione o BIN integral original em Backup original para restauração. Confirme o risco e a ação. O site exige o hash registrado localmente antes da instalação. Não limpe os dados do site. Se perder o registro, preserve o arquivo e recorra à contingência. Não use backups de outros aparelhos.
5. A restauração web recupera apenas as páginas da aplicação abrangidas pelo BIN aprovado. Preserva o restante no estado atual, incluindo calibrações que o próprio firmware possa ter migrado. A comparação integral de arquivos é destinada a intervenções externas. Uma aplicação diferente ou várias páginas desconhecidas impedem a recuperação automática.

## Backup e validação do H4

1. Use Chrome ou Edge de computador em HTTPS ou localhost. O Safari do iPhone permite simular, mas o fluxo de USB exige WebUSB. Feche dfu-util e outros programas que possam disputar a interface. Confira etiqueta, modelo H4 de 4 polegadas, revisão e gerador. Use cabo de dados e alimentação confiável.
2. Selecione a revisão e confirme. Somente 4.2, 4.3_MS e 4.4_ZK entram nesta triagem. O teste físico do upstream para essas revisões não garante compatibilidade da tradução. O ID USB STM32 não prova que o aparelho é um H4.
3. Segure o jog ao ligar, confirme DFU e selecione explicitamente o dispositivo. A página exige 0483:df11, configuração 1, interface 0, alternativa 0, DfuSe 1.1a, transferência de 1024 ou 2048 bytes e mapa interno de 128 páginas de 2 KiB. Bloqueia mapas de 128 KiB e descritores desconhecidos. Não tente forçar um mapa.
4. Leia a flash duas vezes. Mantenha a página aberta, salve o arquivo e reabra o BIN salvo. O SHA-256 consta no nome do arquivo e na tela. Guarde o hash separado e duas cópias independentes. Não publique dumps. Desconectar invalida a sessão.
5. A página confere o tamanho, os vetores, o fim da última página e o SHA-256 fixado em pt/installer/safety.mjs. O arquivo autorizado é o BIN H4 PT-BR de 143144 bytes gerado em 07f56b2. A última página termina em 0x08023000 exclusivo. A calibração antiga inicia em 0x08023800. A série 2.x é segmentada e sempre recusada. Não concatene segmentos.
6. O ensaio em RAM executa o laço do WebDFU com transporte virtual sem handle USB. Confere a leitura resultante, o preenchimento FF e toda a região preservada. A restauração repõe apenas as páginas tocadas e exige o SHA-256 do dump completo. A comparação de arquivos aceita duas leituras integrais e o hash original. Um primeiro boot que migre calibrações pode causar divergência. Investigue qualquer diferença antes de prosseguir.

## Diagnóstico de backup

A transferência USB pode usar 1 ou 2 KiB por bloco. A página física continua sendo de 2 KiB. Com blocos de 1 KiB o instalador permite apenas backup. Antes da primeira leitura, o instalador encerra uma leitura anterior pendente ou limpa um erro DFU recuperável com CLRSTATUS. Isso não apaga a flash. Um dispositivo ocupado ou uma recusa errVENDOR interrompe o fluxo. Não tente desbloquear a proteção de leitura.

Se o backup falhar, preserve o texto de **Diagnóstico → Salvar registro**. Ele informa modelo, revisão escolhida, descritor da memória, tamanho do bloco, estado DFU e progresso em bytes quando disponíveis. Não compartilhe o BIN de backup. O teste em Chromium usa USB simulado e arquivo local privado do navegador para testar gravação e releitura do arquivo. O seletor de arquivos nativo e o equipamento real exigem validação no computador do proprietário.

## Contingência

Para backup e recuperação futura com dfu-util consulte o [procedimento H4](README.pt-BR.md#verificação-física-obrigatória-e-recuperação-futura) e as [instruções oficiais da tag](https://github.com/HamRadioDude/NanoVNA-DipStick/blob/DT-1.17/README.md). Não apagar toda a flash, não alterar option bytes e não usar a cópia de outro aparelho. A restauração integral por dfu-util também repõe os dados antigos.

## Auditoria

A [referência funcional N0LUV](https://nanovna.n0luv.com/) orientou o fluxo de seleção, leitura dupla e validação local. Não copiamos código nem elementos visuais do site. [WebDFU de Devan Lai](https://github.com/devanlai/webdfu/tree/56d5d1d961587aca381a1ce97acbc8ff5d807acd/dfu-util) está incluído sem alterações sob licença ISC. O protocolo DfuSe usa um comando SET_ADDRESS antes da leitura. O adaptador usa erase, dfuseCommand, download e poll_until_idle do WebDFU para páginas de 2 KiB, sem manifestação automática. O programa confere os bytes e o SHA-256 da leitura de retorno antes do reinício manual. Não existe comando de apagamento total. O ensaio usa um objeto separado sem acesso ao USB.

Execute pt/build.sh com Node 24 e as dependências descritas no README. Para atualizar o site com um build local já pronto, use pt/site.sh. Testes adicionais com o servidor local ativo e Playwright instalado:

```bash
node --test pt/test-dfu.mjs
node pt/dfu-browser.cjs
node pt/browser.cjs
```

Os testes de navegador usam USB sintético em Chromium e verificam a indisponibilidade do USB no WebKit. Não comprovam comunicação com um bootloader físico. Alterações de firmware exigem revisão independente do mapa, vetores, regiões reservadas, tamanho e hash fixados. Nunca atualize automaticamente a lista de imagens permitidas.

## NanoVNA-H Lite Smith de 2,8″

Selecione H na prévia, confirme separadamente o STM32F072 e a capacidade física de 128 KiB. A descrição USB sozinha não distingue o H de um H4. Se a capacidade estiver incerta ou indicada como 64 KiB, interrompa. Consulte o [manual Lite](https://github.com/HamRadioDude/NanoVNA-DipStick/blob/lite-0.16/INSTALL-Lite.md). Remova o cartão SD para Smith.

O perfil exige 64 páginas de 2 KiB. As duas leituras precisam ter 131.072 bytes cada. O ensaio com H.bin termina em 0x08016800 exclusivo após arredondar a página. A área de 0x08018000 até 0x08020000 exclusivo contém cinco espaços de calibração de 6 KiB e 2 KiB de configuração. Não use arquivos do H4. A página mostra os comandos de leitura com dfu-util correspondentes ao modelo selecionado. Uma eventual restauração requer o backup integral daquele mesmo aparelho, validado pelo hash.
