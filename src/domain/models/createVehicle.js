import { Car } from "./Car.js";
import { Motorcycle } from "./Motorcycle.js";
import { Suv } from "./Suv.js";

export function createVehicle(type, plate) {
  switch (type) {
    case "carro": return new Car(plate);
    case "moto": return new Motorcycle(plate);
    case "suv": return new Suv(plate);
    default: throw new TypeError("Selecione um tipo de veículo válido.");
  }
}
