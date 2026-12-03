# Planejamento — Costco Parking Lot

## Termo de abertura do projeto (TAP)

**Nome do projeto:** Costco Parking Lot — sistema de gerenciamento de estacionamento.  
**Integrantes:** Gabriel Ferreira Bastos e Vinicius Cunha Barbosa.  
**Objetivo:** construir uma aplicação simples, responsiva e acessível que permita controlar a ocupação de vagas, registrar a permanência e cobrar tarifas distintas de acordo com o tipo de veículo.  
**Público-alvo:** operador ou administrador de um estacionamento de pequeno porte.  
**Escopo:** 36 vagas, registro de entrada e saída, identificação por placa, três categorias tarifárias, cálculo do total, busca e consulta do histórico.  
**Fora do escopo:** autenticação, pagamento eletrônico, emissão fiscal, sincronização entre dispositivos, administração de tarifas, cancelamento e cadastro de usuários.  
**Entregas:** aplicação web, código-fonte, testes automatizados, instruções de operação e desenvolvimento, planejamento, diagramas, dicionário de dados, documentação de arquitetura e manuais de uso.  
**Premissas e restrições:** execução local em navegador moderno; armazenamento de dados no `localStorage` do navegador; sem serviços externos, dependências ou banco de dados remoto. Os dados não são compartilhados entre dispositivos nem perfis de navegador.  
**Critérios de aceitação:** entradas válidas ocupam uma vaga; não é possível sobrepor vagas ou estacionar duas vezes a mesma placa; antes de concluir uma saída, o operador confirma o valor e registra a forma de pagamento; pagamentos em dinheiro exigem valor recebido suficiente e registram o troco; cobranças confirmadas ficam registradas no histórico com seu valor, forma e data/hora; a interface simula 3 segundos de espera de resposta do terminal sem integração financeira real; saídas liberam a vaga e calculam o valor conforme o tipo e o tempo; a interface apresenta o histórico após recarregar a página.

## Requisitos

### Funcionais

1. Apresentar o total, as vagas ocupadas e disponíveis e a taxa de ocupação.
2. Exibir as 36 vagas e indicar quais estão disponíveis ou ocupadas.
3. Registrar a placa, o tipo de veículo, o horário de entrada e a vaga escolhida.
4. Calcular o valor estimado durante a permanência e o total no encerramento do tíquete.
5. Aplicar valores por hora iniciada: carro R$ 12,00, moto R$ 7,00 e SUV/caminhonete R$ 16,00.
6. Registrar saída, liberar a vaga e manter o tíquete no histórico.
7. Solicitar confirmação do valor e da forma de pagamento antes de concluir a saída.
8. Registrar valor, forma de pagamento e data/hora da cobrança no tíquete e no histórico.
9. Em pagamento em dinheiro, validar o valor recebido, calcular o troco e registrá-los no tíquete e no histórico.
10. Simular uma espera de 3 segundos pela resposta do terminal, sem modificar o instante de cálculo da tarifa nem processar pagamento.
11. Pesquisar os registros pela placa e exibir a arrecadação do dia.
12. Preservar os registros entre carregamentos da página no mesmo navegador.

### Não funcionais

- Interface responsiva, em português, navegável por teclado e sem dependências externas de execução.
- Regras de negócio implementadas por classes JavaScript, separadas da interface.
- Validação de entrada e comunicação visível de erros de operação.

## Histórias de usuário

| Como | Quero | Para |
| --- | --- | --- |
| Operador | registrar a entrada de um veículo e escolher uma vaga livre | saber quem está estacionado e onde |
| Operador | ver quais vagas estão livres e ocupadas | orientar o motorista e evitar conflitos |
| Operador | calcular a tarifa com base no veículo e no tempo | cobrar o valor correspondente |
| Operador | registrar a saída e consultar o tíquete encerrado | liberar a vaga e manter o histórico |
| Operador | conferir o total e registrar a forma de pagamento antes de concluir a saída | confirmar a cobrança e manter o controle financeiro |
| Operador | pesquisar uma placa | localizar rapidamente uma movimentação |
| Administrador | consultar ocupação e arrecadação do dia | acompanhar a operação |

## Arquitetura

Aplicação de página única servida por HTTP local. `index.html` fornece a estrutura semântica da interface e `styles.css` apresenta o layout responsivo. `src/presentation/app.js` liga os eventos à interface e ao domínio; `src/domain/models/` contém as classes de negócio; `src/infrastructure/LocalParkingRepository.js` implementa persistência no navegador. `tests/domain/parking.test.js` valida as regras com o módulo de testes nativo do Node.js. Não há servidor de aplicação ou banco de dados. Consulte [`arquitetura.md`](arquitetura.md) para a organização por camadas e a aplicação de orientação a objetos.

## Diagrama de casos de uso

```mermaid
flowchart LR
    operador([Operador])
    sistema((Costco Parking Lot))
    operador -->|Consultar vagas e ocupação| sistema
    operador -->|Registrar entrada| sistema
    operador -->|Consultar tarifa estimada| sistema
    operador -->|Registrar saída e calcular valor| sistema
    operador -->|Pesquisar histórico| sistema
    operador -->|Consultar arrecadação diária| sistema
```

## Diagrama de classes

```mermaid
classDiagram
    class Vehicle {
        <<abstract>>
        -String plate
        +String type
        +String label
        +Number hourlyRate
        +toJSON()
    }
    class Car {
        +String type
        +String label
        +Number hourlyRate
    }
    class Motorcycle {
        +String type
        +String label
        +Number hourlyRate
    }
    class Suv {
        +String type
        +String label
        +Number hourlyRate
    }
    class ParkingTicket {
        -String id
        -Vehicle vehicle
        -Number spotId
        -Date startedAt
        -Date endedAt
        -String paymentMethod
        -Date paidAt
        -Number paidAmount
        +Boolean isActive
        +calculateFee(at) Number
        +close(endedAt, paymentMethod) Object
        +toJSON() Object
    }
    class ParkingLot {
        -Number capacity
        -ParkingSpot[] spots
        -ParkingTicket[] tickets
        -Number nextTicketNumber
        +activeTickets ParkingTicket[]
        +availableSpots Number[]
        +occupiedSpots Number[]
        +enter(data) ParkingTicket
        +exit(ticketId, paymentMethod, at) Object
        +revenueForDay(day) Number
        +toJSON() Object
    }
    class ParkingSpot {
        -Number id
        -ParkingTicket ticket
        +Boolean isOccupied
        +park(ticket)
        +release(ticketId)
    }
    Vehicle <|-- Car
    Vehicle <|-- Motorcycle
    Vehicle <|-- Suv
    ParkingLot "1" *-- "1..*" ParkingSpot : compõe
    ParkingLot "1" o-- "0..*" ParkingTicket : mantém histórico
    ParkingSpot "1" o-- "0..1" ParkingTicket : ocupa
    ParkingTicket "1" *-- "1" Vehicle : registra
```

## Diagrama de sequência — entrada

```mermaid
sequenceDiagram
    actor Operador
    participant UI as Interface
    participant App as Aplicação
    participant Lot as ParkingLot
    participant Spot as ParkingSpot
    participant Repo as LocalParkingRepository
    Operador->>UI: Preenche placa, tipo e vaga
    UI->>App: Envia formulário
    App->>Lot: enter(dados)
    Lot->>Lot: Cria a subclasse de Vehicle correspondente
    Lot->>Spot: park(ticket)
    Lot-->>App: ParkingTicket
    App->>Repo: save(estacionamento)
    App->>UI: Atualiza mapa, indicadores e histórico
```

## Diagrama de sequência — saída

```mermaid
sequenceDiagram
    actor Operador
    participant UI as Interface
    participant App as Aplicação
    participant Lot as ParkingLot
    participant Ticket as ParkingTicket
    participant Spot as ParkingSpot
    participant Repo as LocalParkingRepository
    Operador->>UI: Seleciona veículo e registra saída
    UI->>App: Abre confirmação de cobrança
    App->>Ticket: Calcula total e duração estimados
    App-->>UI: Exibe total e seleção da forma de pagamento
    Operador->>UI: Seleciona forma, informa valor em dinheiro (se aplicável) e confirma
    UI-->>Operador: Exibe simulação de resposta do terminal por 3 segundos
    UI->>App: registerExit(ticketId, forma, valor recebido)
    App->>Lot: exit(ticketId, forma, instante)
    Lot->>Ticket: close(instante, forma)
    Ticket->>Ticket: Valida forma e calcula tarifa polimórfica
    Ticket-->>Lot: Total, duração e pagamento registrado
    Lot->>Spot: release(ticketId)
    Lot-->>App: Tíquete encerrado
    App->>Repo: save(estacionamento)
    App->>UI: Atualiza histórico com valor, forma e horário
```

## Dicionário de dados

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `capacity` | inteiro | Capacidade total configurada para o estacionamento (padrão 36). |
| `nextTicketNumber` | inteiro | Próximo número sequencial de tíquete. |
| `tickets` | lista de tíquetes | Registros atuais e concluídos do estacionamento. |
| `id` | texto | Identificador sequencial do tíquete. |
| `plate` | texto | Placa normalizada em letras maiúsculas e sem hífen. |
| `type` | enumeração | Categoria concreta de veículo: `carro`, `moto` ou `suv`. |
| `spotId` | inteiro | Número da vaga ocupada; varia de 1 à capacidade. |
| `startedAt` | data ISO 8601 | Instante de entrada do veículo. |
| `endedAt` | data ISO 8601 ou nulo | Instante de saída; nulo indica veículo estacionado. |
| `hourlyRate` | decimal em BRL/h | Propriedade polimórfica da subclasse do veículo; tarifas: carro 12, moto 7, SUV/caminhonete 16. |
| Ocupação da vaga | objeto ou nulo | Referência ao tíquete ativo mantida privadamente em `ParkingSpot`. |
| `paymentMethod` | enumeração ou nulo | Forma confirmada: `pix`, `dinheiro`, `debito` ou `credito`; tíquetes ativos e registros antigos podem não ter forma registrada. |
| `paidAt` | data ISO 8601 ou nulo | Data/hora associada à confirmação da cobrança; tíquetes ativos e registros antigos podem não ter esse dado. |
| `paidAmount` | decimal em BRL ou nulo | Valor efetivamente confirmado na cobrança e preservado no histórico; tíquetes ativos e registros anteriores à cobrança podem não ter esse dado. |
| `amountReceived` | decimal em BRL ou nulo | Valor recebido em espécie; só é usado em pagamentos em dinheiro. |
| `changeGiven` | decimal em BRL ou nulo | Troco calculado como valor recebido menos o total cobrado. |

## Encerramento do projeto

Os critérios de aceitação definidos no TAP estão cobertos pela implementação e pelos testes em [`../tests/domain/parking.test.js`](../tests/domain/parking.test.js). A aplicação entregue oferece fluxo completo de entrada e saída, mapa de vagas, tarifas por categoria, persistência local e consulta de movimentações. Para instalação e operação, consulte o [`README.md`](../README.md); para a justificativa de orientação a objetos, consulte [`arquitetura.md`](arquitetura.md); para validações executadas, consulte [`testes.md`](testes.md).
