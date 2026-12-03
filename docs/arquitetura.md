# Arquitetura e orientação a objetos — Costco Parking Lot

## Visão geral

A aplicação separa apresentação, domínio e infraestrutura. A interface solicita operações ao objeto `ParkingLot`; ele aplica as regras usando vagas, tíquetes e veículos. O armazenamento fica atrás do `LocalParkingRepository`.

```text
index.html + styles.css
        │
        ▼
src/presentation/app.js
        │
        ▼
src/domain/models/
  Vehicle ──┬── Car
            ├── Motorcycle
            └── Suv
  ParkingLot ── ParkingSpot ── ParkingTicket ── Vehicle
        │
        ▼
src/infrastructure/LocalParkingRepository.js
        │
        ▼
localStorage do navegador
```

## Conceitos de orientação a objetos

### Classes e objetos

As classes modelam entidades do estacionamento. O programa cria veículos concretos ao registrar uma entrada, um tíquete por permanência, uma vaga por espaço disponível e um estacionamento ativo. Os objetos colaboram: a interface solicita a entrada, o estacionamento verifica as regras, a vaga passa a referenciar o tíquete e o repositório salva o estado.

### Abstração

[`Vehicle`](../src/domain/models/Vehicle.js) descreve o que as categorias têm em comum: uma placa validada e um contrato para tipo, rótulo e tarifa. A classe é abstrata e não pode ser instanciada diretamente; subclasses concretas fornecem esses detalhes.

[`ParkingLot`](../src/domain/models/ParkingLot.js) apresenta operações de negócio, como `enter`, `exit` e `revenueForDay`. A interface não precisa manipular identificadores internos dos tíquetes, reservar vagas diretamente nem implementar regras de cobrança.

### Encapsulamento

O prefixo `#` do JavaScript declara campos privados. `ParkingLot` mantém privados sua capacidade, lista de vagas, histórico e sequência dos tíquetes. `ParkingSpot` controla privadamente a referência ao tíquete que representa o veículo estacionado. `ParkingTicket` mantém privados o veículo e os horários; sua saída é registrada por `close`.

As classes expõem getters de consulta, não setters para alterar os campos privados. Por exemplo, `ParkingLot.tickets` retorna uma cópia da lista; a interface não pode apagar itens do histórico por meio dessa consulta. As mudanças de ocupação passam pelos métodos que verificam as precondições.

### Herança

[`Car`](../src/domain/models/Car.js), [`Motorcycle`](../src/domain/models/Motorcycle.js) e [`Suv`](../src/domain/models/Suv.js) herdam de `Vehicle`. Reutilizam a validação e normalização da placa, mas representam categorias e tarifas diferentes. [`createVehicle.js`](../src/domain/models/createVehicle.js) instancia a subclasse conforme a categoria informada.

### Polimorfismo

Cada subclasse implementa os mesmos getters `type`, `label` e `hourlyRate`, com valores próprios. `ParkingTicket.calculateFee` consulta `vehicle.hourlyRate` sem testar a categoria: o mesmo algoritmo calcula a cobrança de carros (R$ 12), motos (R$ 7) e SUVs/caminhonetes (R$ 16) por hora iniciada. O JavaScript seleciona a implementação do getter de acordo com o tipo concreto do objeto.

### Composição e associação

- `ParkingLot` **compõe** as vagas: cria uma vaga por identificador e administra seu ciclo de vida.
- `ParkingLot` mantém o histórico de tíquetes e consulta quais estão ativos.
- Cada `ParkingSpot` mantém uma referência ao tíquete ativo que a ocupa; ao registrar a saída, a vaga libera essa referência.
- Cada `ParkingTicket` registra um `Vehicle`, além da vaga, horários e dados da cobrança confirmada.
- Para pagamentos em dinheiro, `ParkingTicket` valida o valor recebido, calcula o troco em centavos e persiste ambos no tíquete; a interface apresenta uma espera simulada de 3 segundos, sem realizar integração financeira.

As relações estão detalhadas no [diagrama de classes](planejamento.md#diagrama-de-classes).

## Responsabilidades e dependências

| Componente | Responsabilidade |
| --- | --- |
| `src/domain/models/Vehicle.js` | Abstração de veículo, placa e contrato comum. |
| `src/domain/models/Car.js` | Categoria carro e tarifa. |
| `src/domain/models/Motorcycle.js` | Categoria moto e tarifa. |
| `src/domain/models/Suv.js` | Categoria SUV/caminhonete e tarifa. |
| `src/domain/models/createVehicle.js` | Fábrica que cria a subclasse apropriada. |
| `src/domain/models/ParkingTicket.js` | Permanência, cálculo da tarifa e saída. |
| `src/domain/models/ParkingSpot.js` | Ocupação e liberação de uma vaga individual. |
| `src/domain/models/ParkingLot.js` | Capacidade, vagas, tíquetes, validações e arrecadação. |
| `src/domain/constants.js` | Capacidade padrão e tabela de tarifas. |
| `src/domain/formatters.js` | Formatação de placa, moeda, duração e data. |
| `src/infrastructure/LocalParkingRepository.js` | Leitura e gravação no armazenamento do navegador. |
| `src/presentation/app.js` | Eventos, renderização e mensagens da interface. |
| `tests/domain/parking.test.js` | Testes de domínio, conceitos OO e repositório. |

O método `ParkingLot.addTestHours` é um recurso explícito de demonstração. Ele só aceita tíquetes ativos e horas inteiras positivas; `ParkingTicket` persiste o ajuste separadamente do horário real de entrada e inclui essa duração simulada no cálculo da tarifa. O relatório identifica os tíquetes cobrados com horas de teste.

O domínio não importa elementos HTML nem `localStorage`. O repositório recebe um armazenamento compatível com Web Storage, o que permite testá-lo com uma implementação em memória.

## Limites e próximos passos

Esta é uma aplicação local de demonstração: `localStorage` não sincroniza dados entre dispositivos, não fornece transações para vários atendentes e pode ser apagado pelo usuário. O projeto também não inclui autenticação, autorização nem pagamentos. Uma operação real com vários operadores precisaria de API, banco de dados central e controle de concorrência.

## Verificação

Na raiz do projeto, execute:

```bash
node --test
```

O plano e o relatório de execução ficam em [`testes.md`](testes.md). Os diagramas, requisitos e TAP estão em [`planejamento.md`](planejamento.md).
