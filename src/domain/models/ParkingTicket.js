import { formatDuration } from "../formatters.js";
import { PAYMENT_METHODS } from "../constants.js";
import { createVehicle } from "./createVehicle.js";
import { Vehicle } from "./Vehicle.js";

export class ParkingTicket {
  #id;
  #vehicle;
  #spotId;
  #startedAt;
  #endedAt;
  #paymentMethod;
  #paidAt;
  #paidAmount;
  #testExtraHours;
  #amountReceived;
  #changeGiven;

  constructor({
    id,
    vehicle,
    spotId,
    startedAt,
    endedAt = null,
    paymentMethod = null,
    paidAt = null,
    paidAmount = null,
    testExtraHours = 0,
    amountReceived = null,
    changeGiven = null,
  }) {
    if (!id || !(vehicle instanceof Vehicle) || !Number.isInteger(spotId) || spotId < 1) {
      throw new TypeError("Os dados do tíquete são inválidos.");
    }

    const start = new Date(startedAt);
    if (!Number.isFinite(start.getTime())) {
      throw new TypeError("O horário de entrada é inválido.");
    }
    if (endedAt !== null) {
      const end = new Date(endedAt);
      if (!Number.isFinite(end.getTime()) || end < start) {
        throw new TypeError("O horário de saída deve ser igual ou posterior à entrada.");
      }
    }
    if (paymentMethod !== null && !Object.hasOwn(PAYMENT_METHODS, paymentMethod)) {
      throw new TypeError("Selecione uma forma de pagamento válida.");
    }
    if (paymentMethod !== null && endedAt === null) {
      throw new TypeError("Um tíquete só pode registrar pagamento após o encerramento.");
    }
    const paymentDate = paidAt === null ? null : new Date(paidAt);
    if ((paymentMethod === null) !== (paymentDate === null)) {
      throw new TypeError("A forma e a data do pagamento devem ser registradas juntas.");
    }
    if (paymentDate && (!Number.isFinite(paymentDate.getTime()) || endedAt === null)) {
      throw new TypeError("A data do pagamento é inválida.");
    }
    if (paidAmount !== null && (!Number.isFinite(paidAmount) || paidAmount < 0)) {
      throw new TypeError("O valor pago deve ser um número não negativo.");
    }
    if (paymentMethod === null && paidAmount !== null) {
      throw new TypeError("O valor pago exige uma forma de pagamento registrada.");
    }
    if (!Number.isSafeInteger(testExtraHours) || testExtraHours < 0) {
      throw new TypeError("As horas extras de teste devem ser um inteiro não negativo.");
    }
    if ((amountReceived === null) !== (changeGiven === null)) {
      throw new TypeError("O valor recebido e o troco devem ser registrados juntos.");
    }
    if (paymentMethod !== "dinheiro" && amountReceived !== null) {
      throw new TypeError("Valor recebido e troco só se aplicam a pagamentos em dinheiro.");
    }

    this.#id = id;
    this.#vehicle = vehicle;
    this.#spotId = spotId;
    this.#startedAt = start.toISOString();
    this.#endedAt = endedAt === null ? null : new Date(endedAt).toISOString();
    this.#paymentMethod = paymentMethod;
    this.#paidAt = paymentDate ? paymentDate.toISOString() : null;
    this.#testExtraHours = testExtraHours;
    this.#paidAmount = paidAmount ?? (
      paymentMethod !== null ? this.calculateFee(this.#endedAt) : null
    );
    if (amountReceived !== null) {
      const receivedCents = Math.round(amountReceived * 100);
      const changeCents = Math.round(changeGiven * 100);
      const paidCents = Math.round(this.#paidAmount * 100);
      if (
        !Number.isFinite(amountReceived)
        || !Number.isFinite(changeGiven)
        || receivedCents < paidCents
        || changeCents !== receivedCents - paidCents
      ) {
        throw new TypeError("O valor recebido e o troco não correspondem ao total da cobrança.");
      }
    }
    this.#amountReceived = amountReceived;
    this.#changeGiven = changeGiven;
  }

  get id() {
    return this.#id;
  }

  get vehicle() {
    return this.#vehicle;
  }

  get spotId() {
    return this.#spotId;
  }

  get startedAt() {
    return this.#startedAt;
  }

  get endedAt() {
    return this.#endedAt;
  }

  get paymentMethod() {
    return this.#paymentMethod;
  }

  get paidAt() {
    return this.#paidAt;
  }

  get paidAmount() {
    return this.#paidAmount;
  }

  get testExtraHours() {
    return this.#testExtraHours;
  }

  get amountReceived() {
    return this.#amountReceived;
  }

  get changeGiven() {
    return this.#changeGiven;
  }

  get isActive() {
    return this.#endedAt === null;
  }

  calculateFee(at = new Date()) {
    const end = new Date(at);
    const start = new Date(this.#startedAt);
    if (!Number.isFinite(end.getTime()) || end < start) {
      throw new RangeError("O horário de saída deve ser igual ou posterior à entrada.");
    }
    const elapsedMilliseconds = end.getTime() - start.getTime()
      + this.#testExtraHours * 3_600_000;
    const hours = elapsedMilliseconds === 0
      ? 0
      : Math.ceil(elapsedMilliseconds / 3_600_000);
    return Number((hours * this.#vehicle.hourlyRate).toFixed(2));
  }

  addTestHours(hours = 1) {
    if (!this.isActive) {
      throw new Error("Não é possível adicionar horas de teste a um tíquete finalizado.");
    }
    if (!Number.isSafeInteger(hours) || hours < 1) {
      throw new RangeError("Adicione uma quantidade inteira positiva de horas de teste.");
    }
    if (this.#testExtraHours + hours > Number.MAX_SAFE_INTEGER) {
      throw new RangeError("O total de horas de teste excede o limite permitido.");
    }
    this.#testExtraHours += hours;
    return this.#testExtraHours;
  }

  close(endedAt = new Date(), paymentMethod, { amountReceived = null } = {}) {
    if (!this.isActive) {
      throw new Error("Este tíquete já foi finalizado.");
    }
    if (!Object.hasOwn(PAYMENT_METHODS, paymentMethod)) {
      throw new TypeError("Selecione uma forma de pagamento válida.");
    }
    const end = new Date(endedAt);
    if (!Number.isFinite(end.getTime()) || end < new Date(this.#startedAt)) {
      throw new RangeError("O horário de saída deve ser igual ou posterior à entrada.");
    }

    const amount = this.calculateFee(end);
    let normalizedAmountReceived = null;
    let changeGiven = null;
    if (paymentMethod === "dinheiro") {
      if (!Number.isFinite(amountReceived) || amountReceived < 0) {
        throw new TypeError("Informe quanto foi recebido em dinheiro.");
      }
      const receivedCents = Math.round(amountReceived * 100);
      const amountCents = Math.round(amount * 100);
      if (receivedCents < amountCents) {
        throw new RangeError("O valor recebido não pode ser menor que o total da cobrança.");
      }
      normalizedAmountReceived = receivedCents / 100;
      changeGiven = (receivedCents - amountCents) / 100;
    } else if (amountReceived !== null) {
      throw new TypeError("Informe o valor recebido somente para pagamento em dinheiro.");
    }

    this.#endedAt = end.toISOString();
    this.#paymentMethod = paymentMethod;
    this.#paidAt = this.#endedAt;
    this.#paidAmount = amount;
    this.#amountReceived = normalizedAmountReceived;
    this.#changeGiven = changeGiven;
    const adjustedEnd = new Date(end.getTime() + this.#testExtraHours * 3_600_000);
    return {
      amount,
      duration: formatDuration(this.#startedAt, adjustedEnd),
    };
  }

  toJSON() {
    return {
      id: this.#id,
      ...this.#vehicle.toJSON(),
      spotId: this.#spotId,
      startedAt: this.#startedAt,
      endedAt: this.#endedAt,
      paymentMethod: this.#paymentMethod,
      paidAt: this.#paidAt,
      paidAmount: this.#paidAmount,
      testExtraHours: this.#testExtraHours,
      amountReceived: this.#amountReceived,
      changeGiven: this.#changeGiven,
    };
  }

  static fromData(data) {
    return new ParkingTicket({
      id: data.id,
      vehicle: createVehicle(data.type, data.plate),
      spotId: data.spotId,
      startedAt: data.startedAt,
      endedAt: data.endedAt ?? null,
      paymentMethod: data.paymentMethod ?? null,
      paidAt: data.paidAt ?? null,
      paidAmount: data.paidAmount ?? null,
      testExtraHours: data.testExtraHours ?? 0,
      amountReceived: data.amountReceived ?? null,
      changeGiven: data.changeGiven ?? null,
    });
  }
}
