# Plano e relatório de testes — Costco Parking Lot

## Estratégia

Os testes automatizados validam as classes do domínio sem precisar de navegador ou serviços externos. São executados com o test runner nativo do Node.js: `node --test`. Para verificar também interface, responsividade e persistência no navegador, use o roteiro manual desta página depois de iniciar a aplicação conforme o [`README.md`](../README.md).

## Casos de teste

| ID | Cenário | Resultado esperado |
| --- | --- | --- |
| CT01 | Informar placa tradicional ou Mercosul em minúsculas e com hífen. | Placa aceita e normalizada em maiúsculas, sem hífen. |
| CT02 | Informar placa inválida ou tipo não cadastrado. | Operação rejeitada com mensagem de validação. |
| CT03 | Registrar uma entrada em vaga livre. | Tíquete criado e vaga marcada como ocupada. |
| CT04 | Registrar veículo em vaga já ocupada. | Operação rejeitada; ocupação existente preservada. |
| CT05 | Estacionar uma placa que já possui entrada ativa. | Operação rejeitada; tíquete ativo preservado. |
| CT06 | Calcular tarifa para carro, moto e SUV. | Tarifa por hora iniciada de R$ 12,00, R$ 7,00 e R$ 16,00, respectivamente. |
| CT07 | Encerrar tíquete após 1 h e 20 min. | Total de duas horas e duração correta; vaga liberada. |
| CT08 | Encerrar tíquete antes do horário de entrada. | Operação rejeitada; tíquete permanece ativo. |
| CT09 | Encerrar o mesmo tíquete mais de uma vez. | Segunda saída rejeitada. |
| CT10 | Consultar arrecadação do dia dos tíquetes finalizados. | Soma dos valores finalizados no dia solicitado. |
| CT11 | Restaurar estacionamento serializado. | Histórico, vagas ocupadas e sequência preservados como instâncias de domínio. |
| CT12 | Consultar o painel após recarregar a aplicação. | Dados registrados permanecem visíveis no mesmo navegador. |
| CT13 | Consultar ou alterar cópias de listas e tentar alterar os campos privados. | O encapsulamento impede alterações fora das operações públicas. |
| CT14 | Criar carros, motos e SUVs e calcular a tarifa pelo mesmo método de tíquete. | Subclasses mantêm seus dados e tarifa; o cálculo usa o preço polimórfico. |
| CT15 | Salvar e restaurar um estacionamento por um armazenamento substituível. | Repositório persiste e restaura os objetos sem exigir acesso direto ao navegador. |
| CT16 | Tentar encerrar tíquete sem forma de pagamento ou com forma inválida. | Saída rejeitada e vaga continua ocupada. |
| CT17 | Confirmar pagamento por Pix, dinheiro, cartão de débito ou crédito. | Valor cobrado, forma e horário ficam no tíquete e no relatório de movimentações. |
| CT18 | Adicionar uma ou mais horas de teste a um veículo estacionado. | Estimativa, duração e cobrança aumentam; hora real de entrada permanece igual; valor é persistido e marcado no relatório. |
| CT19 | Adicionar horas inválidas ou tentar simular um tíquete finalizado. | Operação rejeitada e estado do tíquete permanece inalterado. |
| CT20 | Confirmar pagamento em dinheiro sem valor recebido ou com valor abaixo do total. | Operação rejeitada, tíquete permanece ativo e vaga ocupada. |
| CT21 | Confirmar pagamento em dinheiro com valor exato ou superior. | Valor recebido e troco correto são registrados e persistidos. |
| CT22 | Confirmar pagamento sem ser em dinheiro com valor recebido informado. | Operação rejeitada sem encerrar o tíquete. |
| CT23 | Confirmar cobrança na interface. | Exibe estado de espera por 3 segundos, impede fechar/enviar novamente e mantém o instante de cálculo do total. |
| CT24 | Gerar o relatório do dia com entradas, saídas e veículos ativos. | O resumo considera a data local e os valores registrados; tíquetes que atravessam dias aparecem no dia de sua entrada e de sua saída. |
| CT25 | Exportar o relatório diário. | O CSV contém resumo e movimentações, incluindo pagamento, recebido, troco e total; a opção de impressão permite salvar como PDF. |

## Roteiro de verificação manual

1. Inicie o servidor pelo README e abra a aplicação. Confirme 36 vagas livres e nenhum registro.
2. Tente cadastrar uma placa inválida. Confirme a validação e que o mapa não muda.
3. Cadastre `ABC-1234` como carro na vaga P01. Confirme o estado ocupado, o contador atualizado e a placa na tabela.
4. Tente ocupar P01 com outra placa e cadastre a placa `ABC1234` em uma segunda vaga. Ambas as operações devem ser rejeitadas, pois a primeira vaga está ocupada e a segunda tentativa repete a placa ativa.
5. Cadastre uma moto em outra vaga. Confirme que o valor estimado usa a tarifa de moto.
6. Abra os detalhes do veículo. Clique em **+1 hora (teste)** e confirme que o valor e a permanência aumentam, a entrada real não muda e o aviso de teste aparece.
7. Abra a tela de cobrança. Confira a permanência simulada e o total final. Confirme que o botão fica desabilitado até selecionar uma forma de pagamento.
8. Selecione dinheiro e informe um valor abaixo do total; a confirmação deve permanecer desabilitada. Informe um valor suficiente e confira o troco em tempo real.
9. Confirme a saída. Confira a mensagem **Simulação de resposta do terminal**, aguarde 3 segundos e verifique que os controles ficaram bloqueados durante a espera.
10. Confira a vaga liberada e o relatório: status finalizado, forma e horário do pagamento, valor cobrado e, em dinheiro, valor recebido e troco; se aplicável, identificação `TESTE +N h`.
11. Recarregue a página. Confirme que a cobrança e o histórico continuam visíveis.
12. Pesquise parte da placa no campo da tabela; confirme a filtragem. Limpe a busca e confira os indicadores do painel.
13. Redimensione o navegador para um celular e confirme que o menu, formulário e mapa continuam utilizáveis.
14. Clique em **Relatório do dia**. Confira contagens, arrecadação e linhas do dia; exporte o CSV e valide o arquivo em uma planilha. Use **Imprimir / Salvar em PDF** para abrir a impressão do navegador.

## Relatório de execução

Execute `node --test` na pasta do projeto. O comando valida os testes automatizados de [`../tests/domain/parking.test.js`](../tests/domain/parking.test.js): normalização e validação de placas; herança e tarifas polimórficas; encapsulamento; conflito de vaga e placa; confirmação de forma de pagamento; validação do valor em dinheiro, troco e persistência; horas simuladas e persistência; registro da cobrança e horário; saída, duração e arrecadação local; horários inválidos; consistência de dados restaurados; persistência substituível e formatação.

| Data | Executor | Resultado automatizado | Resultado manual / correções |
| --- | --- | --- | --- |
| 02/12/2026 | Validação de desenvolvimento | 18/18 testes aprovados com `node --test` e com `TZ=America/Sao_Paulo node --test`. | Navegador: botão laranja, tarifa aumentada em R$ 12, total simulado no checkout, anotação `TESTE +1 h` no relatório após cobrança e persistência após recarregar verificados. |
| 03/12/2026 | Validação de desenvolvimento | 20/20 testes aprovados com `node --test` e com `TZ=America/Sao_Paulo node --test`. | Interface atualizada para tema de terminal, sem conta de usuário; relatório diário com visualização, exportação CSV e impressão/PDF. |

Para a execução de referência, análise das classes e responsabilidades, consulte [`arquitetura.md`](arquitetura.md).
