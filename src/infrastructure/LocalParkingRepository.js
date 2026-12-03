import { PARKING_CAPACITY } from "../domain/constants.js";
import { ParkingLot } from "../domain/models/ParkingLot.js";

export class LocalParkingRepository {
  #storage;
  #key;

  constructor(storage, key = "costco-parking-lot-v1") {
    if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
      throw new TypeError("O repositório precisa de um armazenamento compatível com localStorage.");
    }
    this.#storage = storage;
    this.#key = key;
  }

  load() {
    const serialized = this.#storage.getItem(this.#key);
    return serialized === null
      ? new ParkingLot()
      : new ParkingLot(JSON.parse(serialized));
  }

  save(parkingLot) {
    if (!(parkingLot instanceof ParkingLot)) {
      throw new TypeError("Só é possível salvar uma instância de ParkingLot.");
    }
    this.#storage.setItem(this.#key, JSON.stringify(parkingLot));
  }

  clear() {
    this.#storage.removeItem(this.#key);
  }
}
