import { ParkingTicket } from "./ParkingTicket.js";

export class ParkingSpot {
  #id;
  #ticket = null;

  constructor(id) {
    if (!Number.isInteger(id) || id < 1) {
      throw new RangeError("O número da vaga deve ser um inteiro positivo.");
    }
    this.#id = id;
  }

  get id() {
    return this.#id;
  }

  get isOccupied() {
    return this.#ticket !== null;
  }

  get ticket() {
    return this.#ticket;
  }

  park(ticket) {
    if (!(ticket instanceof ParkingTicket) || ticket.spotId !== this.#id || !ticket.isActive) {
      throw new TypeError("O tíquete não corresponde a esta vaga ou não está ativo.");
    }
    if (this.isOccupied) {
      throw new Error("Esta vaga já está ocupada.");
    }
    this.#ticket = ticket;
  }

  release(ticketId) {
    if (!this.#ticket || this.#ticket.id !== ticketId || this.#ticket.isActive) {
      throw new Error("Não foi possível liberar esta vaga com o tíquete informado.");
    }
    const ticket = this.#ticket;
    this.#ticket = null;
    return ticket;
  }
}
