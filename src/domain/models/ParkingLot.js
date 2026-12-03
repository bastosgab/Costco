import { PARKING_CAPACITY } from "../constants.js";
import { formatLocalDate } from "../formatters.js";
import { ParkingSpot } from "./ParkingSpot.js";
import { ParkingTicket } from "./ParkingTicket.js";
import { createVehicle } from "./createVehicle.js";

export class ParkingLot {
  #capacity;
  #spots;
  #tickets;
  #nextTicketNumber;

  constructor({ capacity = PARKING_CAPACITY, tickets = [], nextTicketNumber = 1 } = {}) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError("A capacidade do estacionamento deve ser um inteiro positivo.");
    }
    if (!Array.isArray(tickets)) {
      throw new TypeError("A lista de tíquetes deve ser um array.");
    }

    this.#capacity = capacity;
    this.#spots = Array.from({ length: capacity }, (_, index) => new ParkingSpot(index + 1));
    this.#tickets = tickets.map((ticket) => ParkingTicket.fromData(ticket));
    this.#nextTicketNumber = Number.isSafeInteger(nextTicketNumber) && nextTicketNumber > 0
      ? nextTicketNumber
      : 1;
    this.#restoreOccupancy();
  }

  get capacity() {
    return this.#capacity;
  }

  get tickets() {
    return [...this.#tickets];
  }

  get activeTickets() {
    return this.#tickets.filter((ticket) => ticket.isActive);
  }

  get availableSpots() {
    return this.#spots.filter((spot) => !spot.isOccupied).map((spot) => spot.id);
  }

  get occupiedSpots() {
    return this.#spots.filter((spot) => spot.isOccupied).map((spot) => spot.id);
  }

  getActiveTicket(ticketId) {
    const ticket = this.#tickets.find((candidate) => candidate.id === ticketId);
    return ticket?.isActive ? ticket : null;
  }

  getTicketForSpot(spotId) {
    return this.#findSpot(spotId).ticket;
  }

  enter({ plate, type, spotId, at = new Date() }) {
    const vehicle = createVehicle(type, plate);
    const spot = this.#findSpot(Number(spotId));
    if (spot.isOccupied) {
      throw new Error("Esta vaga já está ocupada.");
    }
    if (this.activeTickets.some((ticket) => ticket.vehicle.plate === vehicle.plate)) {
      throw new Error("Este veículo já está estacionado.");
    }

    const ticket = new ParkingTicket({
      id: `T-${String(this.#nextTicketNumber).padStart(5, "0")}`,
      vehicle,
      spotId: spot.id,
      startedAt: at,
    });
    spot.park(ticket);
    this.#tickets.push(ticket);
    this.#nextTicketNumber += 1;
    return ticket;
  }

  exit(ticketId, { paymentMethod, at = new Date(), amountReceived = null } = {}) {
    const ticket = this.getActiveTicket(ticketId);
    if (!ticket) {
      if (this.#tickets.some((candidate) => candidate.id === ticketId)) {
        throw new Error("Este tíquete já foi finalizado.");
      }
      throw new Error("O tíquete não foi encontrado.");
    }

    const result = ticket.close(at, paymentMethod, { amountReceived });
    this.#spots[ticket.spotId - 1].release(ticket.id);
    return { ticket, ...result };
  }

  addTestHours(ticketId, hours = 1) {
    const ticket = this.getActiveTicket(ticketId);
    if (!ticket) {
      throw new Error("Só é possível adicionar horas de teste a um veículo estacionado.");
    }
    return ticket.addTestHours(hours);
  }

  revenueForDay(day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      throw new TypeError("Informe a data no formato AAAA-MM-DD.");
    }
    return this.#tickets.reduce((total, ticket) => {
      if (ticket.isActive || formatLocalDate(new Date(ticket.endedAt)) !== day) return total;
      return total + (ticket.paidAmount ?? ticket.calculateFee(ticket.endedAt));
    }, 0);
  }

  toJSON() {
    return {
      capacity: this.#capacity,
      nextTicketNumber: this.#nextTicketNumber,
      tickets: this.#tickets.map((ticket) => ticket.toJSON()),
    };
  }

  #findSpot(spotId) {
    if (!Number.isInteger(spotId) || spotId < 1 || spotId > this.#capacity) {
      throw new RangeError("Selecione uma vaga válida.");
    }
    return this.#spots[spotId - 1];
  }

  #restoreOccupancy() {
    const ids = new Set();
    const plates = new Set();
    for (const ticket of this.activeTickets) {
      if (ids.has(ticket.id)) {
        throw new Error("Existem tíquetes ativos com identificadores duplicados.");
      }
      if (plates.has(ticket.vehicle.plate)) {
        throw new Error("Existem tíquetes ativos duplicados para o mesmo veículo.");
      }
      ids.add(ticket.id);
      plates.add(ticket.vehicle.plate);
      this.#findSpot(ticket.spotId).park(ticket);
    }
  }
}
