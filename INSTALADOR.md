# Instalador WebDFU do H4 e H

[Abrir o instalador](https://wendells01.github.io/DipStick_PT-BR/installer/) · [Simulador](https://wendells01.github.io/DipStick_PT-BR/)

**A gravação e a restauração no aparelho estão bloqueadas.** Os controles físicos desta versão só permitem leitura. O firmware experimental não foi testado no H4 do proprietário. A liberação exige revisão técnica posterior, inclusive da forma de reconectar e conferir a flash antes de o firmware importar as calibrações. Não existe opção de URL, armazenamento local ou botão que ative escrita.

## Backup e validação do H4

1. Use Chrome ou Edge de computador em HTTPS ou localhost. O Safari do iPhone permite simular, mas o fluxo de USB exige WebUSB. Feche dfu-util e outros programas que possam disputar a interface. Confira etiqueta, modelo H4 de 4 polegadas, revisão e gerador. Use cabo de dados e alimentação confiável.
2. Selecione a revisão e confirme. Somente 4.2, 4.3_MS e 4.4_ZK entram nesta triagem. O teste físico do upstream para essas revisões não garante compatibilidade da tradução. O ID USB STM32 não prova que o aparelho é um H4.
3. Segure o jog ao ligar, confirme DFU e selecione explicitamente o dispositivo. A página exige 0483:df11, configuração 1, interface 0, alternativa 0, DfuSe 1.1a, transferência de 2048 e mapa interno de 128 páginas de 2 KiB. Bloqueia mapas de 128 KiB e descritores desconhecidos. Não tente forçar um mapa.
4. Leia a flash duas vezes. Mantenha a página aberta, salve o arquivo e reabra o BIN salvo. O SHA-256 consta no nome do arquivo e na tela. Guarde o hash separado e duas cópias independentes. Não publique dumps. Desconectar invalida a sessão.
5. A página confere o tamanho, os vetores, o fim da última página e o SHA-256 fixado em pt/installer/safety.mjs. O arquivo autorizado é o BIN H4 PT-BR de 143144 bytes gerado em 07f56b2. A última página termina em 0x08023000 exclusivo. A calibração antiga inicia em 0x08023800. A série 2.x é segmentada e sempre recusada. Não concatene segmentos.
6. O ensaio em RAM executa o laço do WebDFU com transporte virtual sem handle USB. Confere a leitura resultante, o preenchimento FF e toda a região preservada. A restauração repõe apenas as páginas tocadas e exige o SHA-256 do dump completo. A comparação de arquivos aceita duas leituras integrais e o hash original. Um primeiro boot que migre calibrações pode causar divergência. Investigue qualquer diferença antes de prosseguir.

## Contingência

Para backup e recuperação futura com dfu-util consulte o [procedimento H4](README.pt-BR.md#verificação-física-obrigatória-e-recuperação-futura) e as [instruções oficiais da tag](https://github.com/HamRadioDude/NanoVNA-DipStick/blob/DT-1.17/README.md). Não apagar toda a flash, não alterar option bytes e não usar a cópia de outro aparelho. A restauração integral por dfu-util também repõe os dados antigos. Não execute nenhuma gravação nesta etapa.

## Auditoria

A [referência funcional N0LUV](https://nanovna.n0luv.com/) orientou o fluxo de seleção, leitura dupla e validação local. Não copiamos código nem elementos visuais do site. [WebDFU de Devan Lai](https://github.com/devanlai/webdfu/tree/56d5d1d961587aca381a1ce97acbc8ff5d807acd/dfu-util) está incluído sem alterações sob licença ISC. O protocolo DfuSe usa um comando SET_ADDRESS antes da leitura. O adaptador real permite só esse payload no endereço inicial e impede apagar ou baixar dados para a flash. O ensaio usa um objeto separado sem acesso ao USB.

Execute pt/build.sh com Node 24 e as dependências descritas no README. Para atualizar o site com um build local já pronto, use pt/site.sh. Testes adicionais com o servidor local ativo e Playwright instalado:

```bash
node --test pt/test-dfu.mjs
node pt/dfu-browser.cjs
node pt/browser.cjs
```

Os testes de navegador usam USB sintético em Chromium e verificam a indisponibilidade do USB no WebKit. Não comprovam comunicação com um bootloader físico. Alterações de firmware exigem revisão independente do mapa, vetores, regiões reservadas, tamanho e hash fixados. Nunca atualize automaticamente a lista de imagens permitidas.

## NanoVNA-H Lite Smith de 2,8″

Selecione H na prévia, confirme separadamente o STM32F072 e a capacidade física de 128 KiB. A descrição USB sozinha não distingue o H de um H4. Se a capacidade estiver incerta ou indicada como 64 KiB, interrompa. Consulte o [manual Lite](https://github.com/HamRadioDude/NanoVNA-DipStick/blob/lite-0.16/INSTALL-Lite.md). Remova o cartão SD para Smith. O instalador mantém bloqueadas a gravação e a restauração físicas também neste modelo.

O perfil exige 64 páginas de 2 KiB. As duas leituras precisam ter 131.072 bytes cada. O ensaio com H.bin termina em 0x08016800 exclusivo após arredondar a página. A área de 0x08018000 até 0x08020000 exclusivo contém cinco espaços de calibração de 6 KiB e 2 KiB de configuração. Não use arquivos do H4. A página mostra os comandos de leitura com dfu-util correspondentes ao modelo selecionado. Uma eventual restauração requer o backup integral daquele mesmo aparelho, validado pelo hash, e liberação técnica posterior.
