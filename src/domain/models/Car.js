import { Vehicle } from "./Vehicle.js";
import { VEHICLE_TYPES } from "../constants.js";

export class Car extends Vehicle {
  get type() {
    return "carro";
  }

  get label() {
    return VEHICLE_TYPES.carro.label;
  }

  get hourlyRate() {
    return VEHICLE_TYPES.carro.rate;
  }
}
