# Costco Parking Lot

Sistema de gerenciamento de estacionamento desenvolvido como projeto de programação orientada a objetos para **Gabriel Ferreira Bastos** e **Vinicius Cunha Barbosa**.

A aplicação permite controlar vagas em tempo real, registrar entrada e saída de veículos, calcular a tarifa pelo tempo de permanência e consultar o histórico. A interface funciona em computadores e celulares, sem dependências ou serviços externos. Os dados ficam salvos no armazenamento local do navegador.

O domínio é implementado com classes e princípios de orientação a objetos: veículos especializados herdam de uma abstração comum e calculam suas tarifas por polimorfismo; estacionamento, vagas e tíquetes encapsulam suas regras e estado. Veja [`docs/arquitetura.md`](docs/arquitetura.md) para a descrição dos conceitos e da organização.

## Requisitos

- Python 3, para executar o servidor local.
- Node.js 18 ou superior, somente para executar os testes automatizados.
- Navegador atualizado com suporte a JavaScript moderno.

## Como executar

1. Abra um terminal na pasta deste projeto.
2. Inicie o servidor local:

   ```bash
   python3 -m http.server 8000
   ```

3. Abra [http://localhost:8000](http://localhost:8000) no navegador.
4. Para encerrar, volte ao terminal e pressione `Ctrl+C`.

Não é necessário instalar pacotes ou compilar o projeto. O servidor serve os arquivos localmente; os dados são persistidos no mesmo navegador e dispositivo. Um servidor HTTP local é necessário para carregar os módulos JavaScript corretamente.

## Como usar

1. No painel **Registrar entrada**, digite a placa, selecione a categoria do veículo e escolha uma vaga livre no mapa ou no menu.
2. Clique em **Registrar entrada**. O veículo passa a ocupar a vaga; a placa não pode ter outro registro ativo.
3. No mapa ou na tabela de movimentações, selecione um veículo estacionado e consulte o tempo decorrido e o valor estimado.
4. Nos detalhes do veículo, o bloco laranja **TESTE — Simular permanência** permite acrescentar uma hora por clique. Use-o somente em demonstrações: as horas simuladas são salvas e afetam a estimativa, a duração e o valor final deste tíquete, mas não alteram a hora real de entrada.
5. Para concluir, clique em **Continuar para cobrança**. Confira o valor final e selecione a forma usada pelo cliente (Pix, dinheiro, débito ou crédito). Em dinheiro, informe o valor recebido e confira o troco. Clique em **Confirmar cobrança e saída**; a interface aguarda 3 segundos como simulação didática de resposta do terminal. Só então o tíquete será encerrado e a vaga liberada.
6. Use o campo de busca para localizar um veículo pela placa. Os registros concluídos continuam disponíveis após atualizar a página.
7. O **Relatório de movimentações** registra a forma, a data/hora da cobrança e o valor efetivamente cobrado; para dinheiro, registra também o valor recebido e o troco. Quando houve simulação, identifica também as horas de teste.
8. Clique em **Relatório do dia** para abrir o fechamento diário, com entradas, saídas, veículos ainda estacionados e arrecadação. Use **Exportar CSV** para baixar os dados ou **Imprimir / Salvar em PDF** para exportar pelo navegador.

## Regras de negócio

- O estacionamento possui 36 vagas, identificadas de P01 a P36.
- As placas aceitam os formatos brasileiro tradicional (`ABC-1234`) e Mercosul (`ABC-1D23`), com ou sem hífen; letras minúsculas são normalizadas para maiúsculas.
- Cada vaga pode ter no máximo um veículo estacionado; a mesma placa não pode ter duas entradas ativas.
- A tarifa é calculada por hora iniciada, com cobrança mínima de uma hora quando há permanência superior a zero:

  | Tipo | Tarifa |
  | --- | ---: |
  | Carro | R$ 12,00 por hora |
  | Moto | R$ 7,00 por hora |
  | SUV / Caminhonete | R$ 16,00 por hora |

- Uma permanência de exatamente uma hora cobra uma hora. Uma permanência de uma hora e um minuto cobra duas. Uma saída no mesmo instante da entrada não gera cobrança.
- O horário de saída não pode ser anterior ao de entrada. O painel mostra a arrecadação de tíquetes encerrados na data de hoje.
- Uma saída exige a confirmação da cobrança e o registro da forma de pagamento: Pix, dinheiro, cartão de débito ou cartão de crédito. O valor efetivamente cobrado, a forma e a data/hora do pagamento são armazenados no tíquete e exibidos no relatório de movimentações.
- No pagamento em dinheiro, o valor recebido deve cobrir o total. O sistema calcula e registra o troco; essa informação é exibida no relatório.
- A espera de 3 segundos com o texto **Simulação de resposta do terminal** é apenas visual/didática. Não há integração real com maquininha, adquirente, banco ou serviço Pix, nem alteração do horário usado para calcular a tarifa.
- A aplicação registra a confirmação do operador; não processa pagamentos nem se conecta a banco, adquirente ou serviço Pix.
- O botão **+1 hora (teste)** é uma ferramenta didática desta versão: cada clique incrementa horas simuladas no tíquete selecionado, sem modificar a entrada real. O ajuste é persistido e usado na tarifa e na duração; limpe os dados do site antes de uma demonstração ou operação sem simulação.
- Os registros são armazenados em `localStorage`; limpe os dados do site no navegador para iniciar uma instalação limpa.
- O relatório diário reúne veículos com entrada ou saída na data local atual. A exportação CSV inclui resumo e movimentações e pode ser aberta em planilhas; a opção de impressão permite escolher **Salvar como PDF** no diálogo do navegador.

## Testes

Com Node.js 18 ou superior:

```bash
node --test
```

Os testes verificam as regras de tarifas, validação de placas e horários, ocupação e liberação de vagas, persistência de tíquetes e prevenção de registros duplicados. Para o plano de testes e os diagramas do projeto, consulte [`docs/planejamento.md`](docs/planejamento.md) e [`docs/testes.md`](docs/testes.md).

## Organização do projeto

```text
index.html                              Estrutura da página
styles.css                              Layout responsivo e apresentação
src/
  domain/                               Regras e modelos do negócio
    constants.js                       Tarifas e capacidade padrão
    formatters.js                      Formatação reutilizável do domínio
    models/                             Entidades e subclasses
  infrastructure/
    LocalParkingRepository.js           Persistência no localStorage
  presentation/
    app.js                              Eventos e renderização da interface
tests/domain/parking.test.js            Testes do domínio e do repositório
docs/                                   TAP, diagramas, testes e arquitetura
```

O mapa completo das classes, responsabilidades, conceitos de orientação a objetos e limites conhecidos está em [`docs/arquitetura.md`](docs/arquitetura.md).
