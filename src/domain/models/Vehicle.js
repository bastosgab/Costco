import { formatPlate } from "../formatters.js";

export class Vehicle {
  #plate;

  constructor(plate) {
    if (new.target === Vehicle) {
      throw new TypeError("Vehicle é abstrata; crie uma categoria concreta de veículo.");
    }
    const normalizedPlate = formatPlate(plate);
    if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(normalizedPlate)) {
      throw new TypeError("Informe uma placa válida (ex.: ABC-1234 ou ABC-1D23).");
    }
    this.#plate = normalizedPlate;
  }

  get plate() {
    return this.#plate;
  }

  get type() {
    throw new Error("A subclasse deve definir o tipo do veículo.");
  }

  get label() {
    throw new Error("A subclasse deve definir o rótulo do veículo.");
  }

  get hourlyRate() {
    throw new Error("A subclasse deve definir a tarifa por hora.");
  }

  toJSON() {
    return { plate: this.#plate, type: this.type };
  }
}
