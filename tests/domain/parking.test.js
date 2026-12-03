import assert from "node:assert/strict";
import test from "node:test";
import {
  formatDuration,
  formatPlate,
} from "../../src/domain/formatters.js";
import { Car } from "../../src/domain/models/Car.js";
import { Motorcycle } from "../../src/domain/models/Motorcycle.js";
import { ParkingLot } from "../../src/domain/models/ParkingLot.js";
import { ParkingSpot } from "../../src/domain/models/ParkingSpot.js";
import { ParkingTicket } from "../../src/domain/models/ParkingTicket.js";
import { Suv } from "../../src/domain/models/Suv.js";
import { Vehicle } from "../../src/domain/models/Vehicle.js";
import { createVehicle } from "../../src/domain/models/createVehicle.js";
import { LocalParkingRepository } from "../../src/infrastructure/LocalParkingRepository.js";

const start = new Date("2026-06-15T12:00:00.000Z");
const at = (hours, minutes = 0) => new Date(start.getTime() + hours * 3_600_000 + minutes * 60_000);

test("normaliza placas antigas e Mercosul", () => {
  assert.equal(formatPlate(" abc-1234 "), "ABC1234");
  assert.equal(new Car("abc-1d23").plate, "ABC1D23");
});

test("valida placa e categoria de veículo", () => {
  assert.throws(() => new Vehicle("ABC1234"), /abstrata/i);
  assert.throws(() => new Car("123-ABCD"), /placa válida/i);
  assert.throws(() => createVehicle("ônibus", "ABC-1234"), /tipo de veículo/i);
});

test("aplica a tarifa da categoria pela hora iniciada", () => {
  const cases = [
    [Car, "carro", 12],
    [Motorcycle, "moto", 7],
    [Suv, "suv", 16],
  ];
  for (const [VehicleType, type, hourlyRate] of cases) {
    const lot = new ParkingLot();
    const ticket = lot.enter({ plate: "ABC1234", type, spotId: 1, at: start });
    assert.ok(ticket.vehicle instanceof VehicleType);
    assert.equal(ticket.calculateFee(at(0)), 0);
    assert.equal(ticket.calculateFee(at(0, 1)), hourlyRate);
    assert.equal(ticket.calculateFee(at(1)), hourlyRate);
    assert.equal(ticket.calculateFee(at(1, 1)), hourlyRate * 2);
  }
});

test("bloqueia vagas inválidas, vagas ocupadas e placas já estacionadas", () => {
  const lot = new ParkingLot({ capacity: 2 });
  lot.enter({ plate: "ABC1234", type: "carro", spotId: 1, at: start });
  assert.throws(() => lot.enter({ plate: "DEF5678", type: "moto", spotId: 1, at: start }), /ocupada/i);
  assert.throws(() => lot.enter({ plate: "ABC-1234", type: "moto", spotId: 2, at: start }), /está estacionado/i);
  assert.throws(() => lot.enter({ plate: "GHI9012", type: "carro", spotId: 3, at: start }), /vaga válida/i);
  assert.deepEqual(lot.availableSpots, [2]);
});

test("calcula total, duração, liberação da vaga e arrecadação na saída", () => {
  const lot = new ParkingLot({ capacity: 1 });
  const ticket = lot.enter({ plate: "ABC1234", type: "moto", spotId: 1, at: start });
  const result = lot.exit(ticket.id, { paymentMethod: "pix", at: at(1, 20) });
  assert.equal(result.amount, 14);
  assert.equal(result.duration, "1 h 20 min");
  assert.equal(result.ticket.isActive, false);
  assert.equal(result.ticket.paymentMethod, "pix");
  assert.equal(result.ticket.paidAt, at(1, 20).toISOString());
  assert.equal(result.ticket.paidAmount, 14);
  const restored = new ParkingLot(JSON.parse(JSON.stringify(lot)));
  assert.equal(restored.tickets[0].paymentMethod, "pix");
  assert.equal(restored.tickets[0].paidAt, at(1, 20).toISOString());
  assert.equal(restored.tickets[0].paidAmount, 14);
  assert.deepEqual(lot.availableSpots, [1]);
  assert.equal(lot.revenueForDay("2026-06-15"), 14);
  assert.throws(() => lot.exit(ticket.id, { paymentMethod: "pix", at: at(2) }), /finalizado/i);
});

test("contabiliza a arrecadação conforme o dia local, inclusive na virada UTC", () => {
  const lot = new ParkingLot();
  const startedAt = new Date(2026, 5, 15, 22, 30);
  const ticket = lot.enter({ plate: "ABC1234", type: "carro", spotId: 1, at: startedAt });
  lot.exit(ticket.id, {
    paymentMethod: "dinheiro",
    at: new Date(2026, 5, 15, 23, 30),
    amountReceived: 12,
  });

  assert.equal(lot.revenueForDay("2026-06-15"), 12);
  assert.equal(lot.revenueForDay("2026-06-16"), 0);
});

test("impede uma saída anterior à entrada", () => {
  const lot = new ParkingLot();
  const ticket = lot.enter({ plate: "ABC1234", type: "carro", spotId: 1, at: start });
  assert.throws(() => lot.exit(ticket.id, {
    paymentMethod: "debito",
    at: at(-1),
  }), /posterior à entrada/i);
  assert.equal(ticket.isActive, true);
});

test("exige uma forma de pagamento válida antes de liberar a vaga", () => {
  const lot = new ParkingLot({ capacity: 1 });
  const ticket = lot.enter({ plate: "ABC1234", type: "carro", spotId: 1, at: start });

  assert.throws(() => lot.exit(ticket.id, { at: at(1) }), /forma de pagamento válida/i);
  assert.throws(() => lot.exit(ticket.id, {
    paymentMethod: "boleto",
    at: at(1),
  }), /forma de pagamento válida/i);
  assert.equal(ticket.isActive, true);
  assert.deepEqual(lot.availableSpots, []);

  lot.exit(ticket.id, { paymentMethod: "credito", at: at(1) });
  assert.equal(ticket.paymentMethod, "credito");
  assert.equal(ticket.paidAt, at(1).toISOString());
  assert.equal(ticket.paidAmount, 12);
  assert.deepEqual(lot.availableSpots, [1]);
});

test("registra as quatro formas de pagamento aceitas", () => {
  for (const paymentMethod of ["pix", "dinheiro", "debito", "credito"]) {
    const lot = new ParkingLot({ capacity: 1 });
    const ticket = lot.enter({
      plate: "ABC1234",
      type: "carro",
      spotId: 1,
      at: start,
    });

    lot.exit(ticket.id, {
      paymentMethod,
      at: at(0, 5),
      ...(paymentMethod === "dinheiro" ? { amountReceived: 12 } : {}),
    });
    assert.equal(ticket.paymentMethod, paymentMethod);
    assert.equal(ticket.paidAmount, 12);
  }
});

test("valida dinheiro recebido, calcula troco e persiste os valores", () => {
  const lot = new ParkingLot({ capacity: 1 });
  const ticket = lot.enter({
    plate: "ABC1234",
    type: "carro",
    spotId: 1,
    at: start,
  });

  assert.throws(() => lot.exit(ticket.id, {
    paymentMethod: "dinheiro",
    at: at(1),
  }), /informe quanto foi recebido/i);
  assert.throws(() => lot.exit(ticket.id, {
    paymentMethod: "dinheiro",
    at: at(1),
    amountReceived: 11.99,
  }), /não pode ser menor/i);
  assert.equal(ticket.isActive, true);

  lot.exit(ticket.id, {
    paymentMethod: "dinheiro",
    at: at(1),
    amountReceived: 20,
  });
  assert.equal(ticket.paidAmount, 12);
  assert.equal(ticket.amountReceived, 20);
  assert.equal(ticket.changeGiven, 8);

  const restored = new ParkingLot(JSON.parse(JSON.stringify(lot)));
  assert.equal(restored.tickets[0].amountReceived, 20);
  assert.equal(restored.tickets[0].changeGiven, 8);
});

test("não aceita valores recebidos para pagamentos que não sejam em dinheiro", () => {
  const lot = new ParkingLot({ capacity: 1 });
  const ticket = lot.enter({
    plate: "ABC1234",
    type: "carro",
    spotId: 1,
    at: start,
  });

  assert.throws(() => lot.exit(ticket.id, {
    paymentMethod: "pix",
    at: at(1),
    amountReceived: 20,
  }), /somente para pagamento em dinheiro/i);
  assert.equal(ticket.isActive, true);
});

test("adiciona horas simuladas ao veículo sem mudar sua entrada real", () => {
  const lot = new ParkingLot({ capacity: 1 });
  const ticket = lot.enter({
    plate: "ABC1234",
    type: "moto",
    spotId: 1,
    at: start,
  });

  assert.equal(ticket.calculateFee(start), 0);
  assert.equal(lot.addTestHours(ticket.id), 1);
  assert.equal(ticket.calculateFee(start), 7);
  assert.equal(lot.addTestHours(ticket.id, 2), 3);
  assert.equal(ticket.calculateFee(start), 21);
  assert.equal(ticket.startedAt, start.toISOString());
  assert.equal(ticket.testExtraHours, 3);

  const restored = new ParkingLot(JSON.parse(JSON.stringify(lot)));
  assert.equal(restored.activeTickets[0].testExtraHours, 3);
  assert.equal(restored.activeTickets[0].calculateFee(start), 21);
});

test("inclui horas de teste na duração e no valor final do tíquete", () => {
  const lot = new ParkingLot({ capacity: 1 });
  const ticket = lot.enter({
    plate: "ABC1234",
    type: "suv",
    spotId: 1,
    at: start,
  });
  lot.addTestHours(ticket.id, 2);

  const result = lot.exit(ticket.id, {
    paymentMethod: "pix",
    at: start,
  });

  assert.equal(result.amount, 32);
  assert.equal(result.duration, "2 h");
  assert.equal(result.ticket.paidAmount, 32);
  assert.equal(result.ticket.startedAt, start.toISOString());
  assert.equal(result.ticket.testExtraHours, 2);
});

test("valida horas simuladas e não permite adicionar horas após a saída", () => {
  const lot = new ParkingLot({ capacity: 1 });
  const ticket = lot.enter({
    plate: "ABC1234",
    type: "carro",
    spotId: 1,
    at: start,
  });

  assert.throws(() => lot.addTestHours(ticket.id, 0), /inteira positiva/i);
  assert.throws(() => lot.addTestHours(ticket.id, 1.5), /inteira positiva/i);
  lot.exit(ticket.id, { paymentMethod: "pix", at: at(0) });
  assert.throws(() => lot.addTestHours(ticket.id), /veículo estacionado/i);
  assert.equal(ticket.testExtraHours, 0);
});

test("valida tíquetes restaurados e rejeita ocupação inconsistente", () => {
  assert.throws(() => new ParkingTicket({
    id: "T-1",
    vehicle: new Car("ABC1234"),
    spotId: 1,
    startedAt: "data inválida",
  }), /horário de entrada é inválido/i);

  assert.throws(() => new ParkingLot({
    capacity: 2,
    tickets: [
      { id: "T-1", plate: "ABC1234", type: "carro", spotId: 1, startedAt: start },
      { id: "T-2", plate: "DEF5678", type: "moto", spotId: 1, startedAt: start },
    ],
  }), /vaga já está ocupada/i);
});

test("persiste e restaura tíquetes e sequência de identificação", () => {
  const original = new ParkingLot({ capacity: 3 });
  const first = original.enter({ plate: "ABC1234", type: "carro", spotId: 2, at: start });
  const restored = new ParkingLot(JSON.parse(JSON.stringify(original)));
  assert.equal(restored.activeTickets[0].id, first.id);
  assert.deepEqual(restored.availableSpots, [1, 3]);
  assert.equal(restored.enter({ plate: "DEF5678", type: "suv", spotId: 3, at: start }).id, "T-00002");
});

test("encapsula os dados do veículo, tíquete e estacionamento", () => {
  const lot = new ParkingLot({ capacity: 2 });
  const ticket = lot.enter({ plate: "ABC1234", type: "carro", spotId: 1, at: start });

  assert.equal(Object.hasOwn(ticket.vehicle, "plate"), false);
  assert.equal(Object.hasOwn(ticket, "endedAt"), false);
  assert.equal(Object.hasOwn(lot, "tickets"), false);
  assert.throws(() => { ticket.endedAt = at(1).toISOString(); }, TypeError);
  assert.throws(() => { lot.capacity = 99; }, TypeError);

  const copy = lot.tickets;
  copy.pop();
  assert.equal(lot.tickets.length, 1);
});

test("encapsula a ocupação de cada vaga e libera apenas após finalizar o tíquete", () => {
  const spot = new ParkingSpot(1);
  const ticket = new ParkingTicket({
    id: "T-00001",
    vehicle: new Car("ABC1234"),
    spotId: 1,
    startedAt: start,
  });
  spot.park(ticket);
  assert.equal(spot.isOccupied, true);
  assert.throws(() => spot.park(ticket), /ocupada/i);
  assert.throws(() => spot.release(ticket.id), /liberar/i);
  ticket.close(at(1), "pix");
  assert.equal(spot.release(ticket.id), ticket);
  assert.equal(spot.isOccupied, false);
});

test("persiste o estacionamento por um repositório substituível", () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: (key) => memory.delete(key),
  };
  const repository = new LocalParkingRepository(storage, "test-parking");
  const lot = new ParkingLot({ capacity: 2 });
  lot.enter({ plate: "ABC1234", type: "moto", spotId: 2, at: start });

  repository.save(lot);
  const restored = repository.load();
  assert.equal(restored.activeTickets[0].vehicle.hourlyRate, 7);
  assert.deepEqual(restored.availableSpots, [1]);
  repository.clear();
  assert.equal(repository.load().availableSpots.length, 36);
});

test("formata durações e rejeita intervalos invertidos", () => {
  assert.equal(formatDuration(start, at(0, 32)), "32 min");
  assert.equal(formatDuration(start, at(3)), "3 h");
  assert.equal(formatDuration(start, at(2, 15)), "2 h 15 min");
  assert.throws(() => formatDuration(at(1), start), /posterior à entrada/i);
});
