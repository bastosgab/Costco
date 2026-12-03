import { Vehicle } from "./Vehicle.js";
import { VEHICLE_TYPES } from "../constants.js";

export class Suv extends Vehicle {
  get type() {
    return "suv";
  }

  get label() {
    return VEHICLE_TYPES.suv.label;
  }

  get hourlyRate() {
    return VEHICLE_TYPES.suv.rate;
  }
}
