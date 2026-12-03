import { Vehicle } from "./Vehicle.js";
import { VEHICLE_TYPES } from "../constants.js";

export class Motorcycle extends Vehicle {
  get type() {
    return "moto";
  }

  get label() {
    return VEHICLE_TYPES.moto.label;
  }

  get hourlyRate() {
    return VEHICLE_TYPES.moto.rate;
  }
}
