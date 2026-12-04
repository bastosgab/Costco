import { PAYMENT_METHODS, VEHICLE_TYPES } from "../domain/constants.js";
import {
  formatCurrency,
  formatDuration,
} from "../domain/formatters.js";
import { ParkingLot } from "../domain/models/ParkingLot.js";
import { LocalParkingRepository } from "../infrastructure/LocalParkingRepository.js";

const elements = Object.fromEntries([
  "activity-body",
  "activity-count",
  "activity-search",
  "daily-report-body",
  "daily-report-date",
  "daily-report-dialog",
  "daily-report-empty",
  "daily-report-generated",
  "generate-daily-report",
  "report-entries",
  "report-exits",
  "report-active",
  "report-revenue",
  "export-daily-report",
  "print-daily-report",
  "close-daily-report",
  "close-daily-report-footer",
  "available-spots",
  "add-test-hour",
  "amount-received",
  "cash-error",
  "cash-payment-fields",
  "checkout-button",
  "checkout-summary",
  "dialog-cancel",
  "dialog-close",
  "dialog-estimate-label",
  "dialog-eyebrow",
  "dialog-footnote",
  "dialog-estimate",
  "change-due",
  "estimate-box",
  "empty-state",
  "entry-form",
  "entry-submit",
  "form-message",
  "map-occupied",
  "occupied-spots",
  "payment-confirmation",
  "payment-method",
  "payment-error",
  "parking-map",
  "selected-rate",
  "spot-select",
  "test-hours-count",
  "test-hours-panel",
  "terminal-simulation",
  "ticket-details",
  "ticket-dialog",
  "today-label",
  "today-revenue",
  "total-spots",
  "toast",
  "confirm-payment",
  "vehicle-plate",
  "vehicle-type",
].map((id) => [id, document.getElementById(id)]));

let lot;
let repository;
let selectedSpot = null;
let selectedTicketId = null;
let pendingCheckoutAt = null;
let paymentInProgress = false;
let dailyReportSnapshot = null;
let toastTimer;

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadLot() {
  try {
    repository = new LocalParkingRepository(window.localStorage);
    return repository.load();
  } catch (error) {
    console.error("Não foi possível carregar os dados do estacionamento.", error);
    showToast("Não foi possível carregar os dados salvos. Verifique o armazenamento do navegador.", true);
    return new ParkingLot();
  }
}

function saveLot(previousState) {
  try {
    if (!repository) {
      throw new Error("O armazenamento do navegador não está disponível.");
    }
    repository.save(lot);
    return true;
  } catch (error) {
    console.error("Não foi possível salvar os dados do estacionamento.", error);
    lot = new ParkingLot(previousState);
    showToast("Não foi possível salvar os dados. Verifique o espaço disponível no navegador.", true);
    return false;
  }
}

function showToast(message, isError = false) {
  elements.toast.textContent = message;
  elements.toast.classList.toggle("error", isError);
  elements.toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => elements.toast.classList.remove("is-visible"), 3400);
}

function setFormMessage(message = "", isSuccess = false) {
  elements["form-message"].textContent = message;
  elements["form-message"].classList.toggle("success", isSuccess);
}

function formatClock(date) {
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" })
    .format(new Date(date));
}

function formatDateTime(date) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" })
    .format(new Date(date));
}

function getElapsedLabel(ticket, now = new Date()) {
  const start = new Date(ticket.startedAt).getTime();
  const end = new Date(now).getTime();
  if (end < start) return "—";
  const totalMinutes = Math.floor((end - start) / 60_000) + ticket.testExtraHours * 60;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} h`;
  return `${hours} h ${minutes} min`;
}

function getTicketDuration(ticket) {
  const adjustedEnd = new Date(
    Date.parse(ticket.endedAt) + ticket.testExtraHours * 3_600_000,
  );
  return formatDuration(ticket.startedAt, adjustedEnd);
}

function renderSpotSelect() {
  const available = lot.availableSpots;
  const previous = Number(elements["spot-select"].value);
  elements["spot-select"].replaceChildren();

  if (available.length === 0) {
    elements["spot-select"].add(new Option("Nenhuma vaga disponível", ""));
    elements["spot-select"].disabled = true;
    elements["entry-submit"].disabled = true;
    selectedSpot = null;
    return;
  }

  elements["spot-select"].disabled = false;
  elements["entry-submit"].disabled = false;
  const preferred = selectedSpot && available.includes(selectedSpot)
    ? selectedSpot
    : available.includes(previous) ? previous : available[0];
  for (const spotId of available) {
    elements["spot-select"].add(new Option(`Vaga ${String(spotId).padStart(2, "0")}`, spotId));
  }
  elements["spot-select"].value = String(preferred);
  selectedSpot = preferred;
}

function renderMap() {
  const fragment = document.createDocumentFragment();
  let row = document.createElement("div");
  let rowNumber = 1;
  row.className = "parking-row";
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", `Fileira ${rowNumber}`);
  for (let spotId = 1; spotId <= lot.capacity; spotId += 1) {
    const ticket = lot.getTicketForSpot(spotId);
    const button = document.createElement("button");
    button.className = "parking-spot";
    button.type = "button";
    button.textContent = String(spotId).padStart(2, "0");
    button.dataset.spotId = String(spotId);
    if (ticket) {
      button.classList.add("occupied");
      button.setAttribute("aria-label", `Vaga ${spotId}, ocupada pelo veículo ${ticket.vehicle.plate}`);
      button.title = `${ticket.vehicle.plate} · ${ticket.vehicle.label}`;
      button.addEventListener("click", () => openTicket(ticket.id));
    } else {
      button.setAttribute("aria-label", `Selecionar vaga ${spotId}, disponível`);
      button.setAttribute("aria-pressed", String(selectedSpot === spotId));
      if (selectedSpot === spotId) button.classList.add("selected");
      button.addEventListener("click", () => {
        selectedSpot = spotId;
        elements["spot-select"].value = String(spotId);
        renderMap();
        elements["entry-form"].scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
    row.append(button);
    if (spotId % 12 === 0 || spotId === lot.capacity) {
      fragment.append(row);
      if (spotId < lot.capacity) {
        const aisle = document.createElement("div");
        aisle.className = "parking-drive-aisle";
        aisle.setAttribute("aria-hidden", "true");
        for (const [className, text] of [
          ["drive-arrow", "←"],
          ["drive-label", "ÁREA DE CIRCULAÇÃO"],
          ["drive-arrow", "→"],
        ]) {
          const marker = document.createElement("span");
          marker.className = className;
          marker.textContent = text;
          aisle.append(marker);
        }
        fragment.append(aisle);
        rowNumber += 1;
        row = document.createElement("div");
        row.className = "parking-row";
        row.setAttribute("role", "group");
        row.setAttribute("aria-label", `Fileira ${rowNumber}`);
      }
    }
  }
  elements["parking-map"].replaceChildren(fragment);
}

function createActivityRow(ticket, now) {
  const row = document.createElement("tr");
  const type = ticket.vehicle.type;
  const exited = !ticket.isActive;
  const amount = exited
    ? formatCurrency(ticket.paidAmount ?? ticket.calculateFee(ticket.endedAt))
    : `${formatCurrency(ticket.calculateFee(now))}*`;
  const values = [
    { className: "vehicle-column" },
    { text: ticket.vehicle.label },
    { text: `P${String(ticket.spotId).padStart(2, "0")}` },
    { text: formatClock(ticket.startedAt), className: "time-cell" },
    { text: exited ? getTicketDuration(ticket) : getElapsedLabel(ticket, now), className: "duration-cell" },
    { text: exited ? "Finalizado" : "Estacionado", className: exited ? "status-chip completed" : "status-chip" },
    {
      text: ticket.paymentMethod
        ? `${PAYMENT_METHODS[ticket.paymentMethod]} · ${formatDateTime(ticket.paidAt)}${ticket.paymentMethod === "dinheiro" && ticket.amountReceived !== null ? ` · Recebido ${formatCurrency(ticket.amountReceived)} · Troco ${formatCurrency(ticket.changeGiven)}` : ""}${ticket.testExtraHours ? ` · TESTE +${ticket.testExtraHours} h` : ""}`
        : ticket.testExtraHours
          ? `TESTE +${ticket.testExtraHours} h`
        : exited ? "Não informado" : "—",
    },
    { text: amount, className: "amount-cell" },
  ];

  const vehicleCell = document.createElement("td");
  const vehicle = document.createElement("div");
  vehicle.className = "vehicle-cell";
  const avatar = document.createElement("span");
  avatar.className = `vehicle-avatar ${type}`;
  avatar.textContent = type === "moto" ? "M" : type === "suv" ? "S" : "C";
  avatar.setAttribute("aria-hidden", "true");
  const identity = document.createElement("div");
  const plate = document.createElement("strong");
  plate.className = "vehicle-plate";
  plate.textContent = ticket.vehicle.plate;
  const subtitle = document.createElement("div");
  subtitle.className = "vehicle-label";
  subtitle.textContent = ticket.vehicle.label;
  identity.append(plate, subtitle);
  vehicle.append(avatar, identity);
  vehicleCell.append(vehicle);
  row.append(vehicleCell);

  for (const value of values.slice(1)) {
    const cell = document.createElement("td");
    if (value.className?.startsWith("status-chip")) {
      const chip = document.createElement("span");
      chip.className = value.className;
      chip.textContent = value.text;
      cell.append(chip);
    } else {
      if (value.className) cell.className = value.className;
      cell.textContent = value.text;
    }
    row.append(cell);
  }

  const actionCell = document.createElement("td");
  if (!exited) {
    const action = document.createElement("button");
    action.className = "table-action";
    action.type = "button";
    action.textContent = "Detalhes";
    action.setAttribute("aria-label", `Detalhes de ${ticket.vehicle.plate}`);
    action.addEventListener("click", () => openTicket(ticket.id));
    actionCell.append(action);
  }
  row.append(actionCell);
  return row;
}

function renderActivity() {
  const query = elements["activity-search"].value.trim().toUpperCase();
  const now = new Date();
  const tickets = lot.tickets
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .filter((ticket) => ticket.vehicle.plate.includes(query));
  const fragment = document.createDocumentFragment();
  for (const ticket of tickets) fragment.append(createActivityRow(ticket, now));
  elements["activity-body"].replaceChildren(fragment);
  elements["empty-state"].classList.toggle("is-visible", tickets.length === 0);
  elements["activity-count"].textContent = `${tickets.length} ${tickets.length === 1 ? "registro" : "registros"}`;
}

function renderDashboard() {
  const occupied = lot.occupiedSpots.length;
  const available = lot.availableSpots.length;
  const occupancyPercent = Math.round((occupied / lot.capacity) * 100);
  elements["total-spots"].textContent = lot.capacity;
  elements["occupied-spots"].innerHTML = `${occupied}<span class="stat-unit"> / ${lot.capacity}</span>`;
  elements["available-spots"].textContent = available;
  elements["map-occupied"].textContent = occupied;
  document.getElementById("occupancy-rate").textContent = `${occupancyPercent}% de ocupação`;
  elements["today-revenue"].textContent = formatCurrency(lot.revenueForDay(localDateKey(new Date())));
  renderSpotSelect();
  renderMap();
  renderActivity();
}

function reportDateTime(date) {
  return date
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" })
      .format(new Date(date))
    : "—";
}

function renderDailyReport() {
  const generatedAt = new Date();
  const day = localDateKey(generatedAt);
  const dateTickets = lot.tickets
    .filter((ticket) => localDateKey(new Date(ticket.startedAt)) === day
      || (ticket.endedAt && localDateKey(new Date(ticket.endedAt)) === day))
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const entries = dateTickets.filter((ticket) => localDateKey(new Date(ticket.startedAt)) === day).length;
  const exits = dateTickets.filter((ticket) => ticket.endedAt
    && localDateKey(new Date(ticket.endedAt)) === day).length;
  const revenue = lot.revenueForDay(day);
  const rows = dateTickets.map((ticket) => ({
    plate: ticket.vehicle.plate,
    vehicle: ticket.vehicle.label,
    spot: `P${String(ticket.spotId).padStart(2, "0")}`,
    startedAt: reportDateTime(ticket.startedAt),
    endedAt: reportDateTime(ticket.endedAt),
    status: ticket.isActive ? "Estacionado" : "Finalizado",
    payment: ticket.paymentMethod ? PAYMENT_METHODS[ticket.paymentMethod] : "—",
    received: ticket.amountReceived === null ? "—" : formatCurrency(ticket.amountReceived),
    change: ticket.changeGiven === null ? "—" : formatCurrency(ticket.changeGiven),
    amount: ticket.isActive ? "—" : formatCurrency(ticket.paidAmount ?? ticket.calculateFee(ticket.endedAt)),
    rawReceived: ticket.amountReceived,
    rawChange: ticket.changeGiven,
    rawAmount: ticket.isActive ? null : ticket.paidAmount ?? ticket.calculateFee(ticket.endedAt),
  }));
  dailyReportSnapshot = { day, entries, exits, active: lot.activeTickets.length, revenue, rows, generatedAt };

  elements["daily-report-date"].textContent = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(generatedAt);
  elements["report-entries"].textContent = String(entries);
  elements["report-exits"].textContent = String(exits);
  elements["report-active"].textContent = String(lot.activeTickets.length);
  elements["report-revenue"].textContent = formatCurrency(revenue);
  elements["daily-report-generated"].textContent = `Gerado em ${reportDateTime(generatedAt)} · Horários locais do sistema`;

  const body = document.createDocumentFragment();
  for (const row of rows) {
    const tableRow = document.createElement("tr");
    for (const [index, value] of [
      row.plate, row.vehicle, row.spot, row.startedAt, row.endedAt,
      row.status, row.payment, row.received, row.change, row.amount,
    ].entries()) {
      const cell = document.createElement("td");
      cell.textContent = value;
      if (index === 0) cell.className = "report-plate";
      if (index >= 7) cell.className = "report-money";
      tableRow.append(cell);
    }
    body.append(tableRow);
  }
  elements["daily-report-body"].replaceChildren(body);
  elements["daily-report-empty"].hidden = rows.length > 0;
  if (!elements["daily-report-dialog"].open) elements["daily-report-dialog"].showModal();
}

function csvCell(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function exportDailyReport() {
  if (!dailyReportSnapshot) return;
  const { day, entries, exits, active, revenue, rows } = dailyReportSnapshot;
  const csvRows = [
    ["Relatório diário Costco Parking Lot", day],
    ["Entradas", entries, "Saídas", exits, "Veículos no estacionamento", active, "Arrecadação (BRL)", revenue.toFixed(2).replace(".", ",")],
    [],
    ["Placa", "Veículo", "Vaga", "Entrada", "Saída", "Status", "Pagamento", "Recebido (BRL)", "Troco (BRL)", "Valor (BRL)"],
    ...rows.map((row) => [
      row.plate, row.vehicle, row.spot, row.startedAt, row.endedAt, row.status,
      row.payment,
      row.rawReceived === null ? "" : row.rawReceived.toFixed(2).replace(".", ","),
      row.rawChange === null ? "" : row.rawChange.toFixed(2).replace(".", ","),
      row.rawAmount === null ? "" : row.rawAmount.toFixed(2).replace(".", ","),
    ]),
  ];
  const csv = `\uFEFF${csvRows.map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
  const blobUrl = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = `costco-parking-relatorio-${day}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

function printDailyReport() {
  if (!dailyReportSnapshot) return;
  document.body.classList.add("printing-daily-report");
  window.print();
}

function renderRate() {
  const type = elements["vehicle-type"].value;
  elements["selected-rate"].textContent = formatCurrency(VEHICLE_TYPES[type].rate);
}

function detailItem(label, value) {
  const item = document.createElement("div");
  item.className = "detail-item";
  const labelElement = document.createElement("span");
  labelElement.className = "detail-label";
  labelElement.textContent = label;
  const valueElement = document.createElement("span");
  valueElement.className = "detail-value";
  valueElement.textContent = value;
  item.append(labelElement, valueElement);
  return item;
}

function openTicket(ticketId) {
  const ticket = lot.getActiveTicket(ticketId);
  if (!ticket) {
    showToast("Este veículo já saiu do estacionamento.", true);
    return;
  }

  selectedTicketId = ticketId;
  pendingCheckoutAt = null;
  elements["dialog-eyebrow"].textContent = "DETALHES DO VEÍCULO";
  document.getElementById("dialog-title").textContent = "Veículo estacionado";
  elements["ticket-details"].hidden = false;
  elements["payment-confirmation"].hidden = true;
  elements["test-hours-panel"].hidden = false;
  elements["estimate-box"].hidden = false;
  elements["dialog-estimate-label"].textContent = "Valor estimado até agora";
  elements["dialog-footnote"].textContent = "O valor final é calculado no momento da saída.";
  elements["dialog-cancel"].textContent = "Voltar";
  elements["checkout-button"].hidden = false;
  elements["confirm-payment"].hidden = true;
  elements["payment-method"].value = "";
  elements["confirm-payment"].disabled = false;
  elements["payment-error"].hidden = true;
  const now = new Date();
  elements["ticket-details"].replaceChildren(
    detailItem("Placa", ticket.vehicle.plate),
    detailItem("Tipo de veículo", ticket.vehicle.label),
    detailItem("Vaga", `P${String(ticket.spotId).padStart(2, "0")}`),
    detailItem("Horário de entrada", formatDateTime(ticket.startedAt)),
    detailItem("Tempo estacionado", getElapsedLabel(ticket, now)),
    detailItem("Tarifa por hora", formatCurrency(ticket.vehicle.hourlyRate)),
    ...(ticket.testExtraHours > 0
      ? [detailItem("Horas extras de teste", `+${ticket.testExtraHours} h (TESTE)`)]
      : []),
  );
  elements["test-hours-count"].textContent = `Horas simuladas: ${ticket.testExtraHours}`;
  elements["dialog-estimate"].textContent = formatCurrency(ticket.calculateFee(now));
  if (!elements["ticket-dialog"].open) elements["ticket-dialog"].showModal();
}

function closeDialog({ force = false } = {}) {
  if (paymentInProgress && !force) return;
  selectedTicketId = null;
  pendingCheckoutAt = null;
  if (elements["ticket-dialog"].open) elements["ticket-dialog"].close();
}

function updateCashPayment() {
  const isCash = elements["payment-method"].value === "dinheiro";
  elements["cash-payment-fields"].hidden = !isCash;
  elements["cash-error"].hidden = true;
  if (!isCash) {
    elements["amount-received"].value = "";
    elements["change-due"].textContent = "Informe o valor recebido";
  }
  updatePaymentButton();
}

function updatePaymentButton() {
  const method = elements["payment-method"].value;
  let canConfirm = Boolean(method);
  if (method === "dinheiro") {
    const received = Number(elements["amount-received"].value);
    const ticket = lot.getActiveTicket(selectedTicketId);
    const total = ticket?.calculateFee(pendingCheckoutAt ?? new Date()) ?? 0;
    const isValid = elements["amount-received"].value !== ""
      && Number.isFinite(received)
      && Math.round(received * 100) >= Math.round(total * 100);
    canConfirm = isValid;
    elements["cash-error"].hidden = !elements["amount-received"].value || isValid;
    elements["change-due"].textContent = isValid
      ? formatCurrency((Math.round(received * 100) - Math.round(total * 100)) / 100)
      : "Informe o valor recebido";
  }
  elements["confirm-payment"].disabled = !canConfirm || paymentInProgress;
}

function beginCheckout() {
  const ticket = lot.getActiveTicket(selectedTicketId);
  if (!ticket) {
    showToast("Este veículo já saiu do estacionamento.", true);
    closeDialog();
    return;
  }

  pendingCheckoutAt = new Date();
  elements["dialog-eyebrow"].textContent = "COBRANÇA E SAÍDA";
  document.getElementById("dialog-title").textContent = "Confirmar cobrança";
  elements["ticket-details"].hidden = true;
  elements["test-hours-panel"].hidden = true;
  elements["payment-confirmation"].hidden = false;
  elements["estimate-box"].hidden = false;
  elements["dialog-estimate-label"].textContent = "Total a cobrar";
  elements["dialog-footnote"].textContent = "A vaga só será liberada após confirmar o pagamento e registrar a saída.";
  elements["checkout-summary"].replaceChildren(
    detailItem("Placa", ticket.vehicle.plate),
    detailItem("Tipo de veículo", ticket.vehicle.label),
    detailItem("Vaga", `P${String(ticket.spotId).padStart(2, "0")}`),
    detailItem("Entrada", formatDateTime(ticket.startedAt)),
    detailItem("Permanência", getElapsedLabel(ticket, pendingCheckoutAt)),
    ...(ticket.testExtraHours > 0
      ? [detailItem("Horas extras de teste", `+${ticket.testExtraHours} h (TESTE)`)]
      : []),
  );
  elements["dialog-estimate"].textContent = formatCurrency(ticket.calculateFee(pendingCheckoutAt));
  elements["dialog-cancel"].textContent = "Voltar aos detalhes";
  elements["checkout-button"].hidden = true;
  elements["confirm-payment"].hidden = false;
  elements["payment-method"].value = "";
  elements["payment-error"].hidden = true;
  elements["amount-received"].value = "";
  elements["cash-payment-fields"].hidden = true;
  elements["cash-error"].hidden = true;
  elements["change-due"].textContent = "Informe o valor recebido";
  elements["terminal-simulation"].hidden = true;
  updatePaymentButton();
  elements["payment-method"].focus();
}

function handleDialogCancel() {
  if (paymentInProgress) return;
  if (!elements["payment-confirmation"].hidden) {
    elements["payment-confirmation"].hidden = true;
    elements["ticket-details"].hidden = false;
    elements["test-hours-panel"].hidden = false;
    elements["dialog-eyebrow"].textContent = "DETALHES DO VEÍCULO";
    document.getElementById("dialog-title").textContent = "Veículo estacionado";
    elements["dialog-estimate-label"].textContent = "Valor estimado até agora";
    elements["dialog-footnote"].textContent = "O valor final é calculado no momento da saída.";
    elements["dialog-cancel"].textContent = "Voltar";
    elements["checkout-button"].hidden = false;
    elements["confirm-payment"].hidden = true;
    elements["payment-error"].hidden = true;
    elements["cash-payment-fields"].hidden = true;
    elements["amount-received"].value = "";
    elements["terminal-simulation"].hidden = true;
    return;
  }
  closeDialog();
}

function registerEntry(event) {
  event.preventDefault();
  setFormMessage();
  const formData = new FormData(elements["entry-form"]);
  const previousState = lot.toJSON();
  try {
    const ticket = lot.enter({
      plate: formData.get("plate"),
      type: formData.get("type"),
      spotId: Number(formData.get("spotId")),
    });
    if (!saveLot(previousState)) {
      renderDashboard();
      return;
    }
    elements["entry-form"].reset();
    selectedSpot = null;
    renderRate();
    renderDashboard();
    setFormMessage(`Entrada de ${ticket.vehicle.plate} registrada na vaga P${String(ticket.spotId).padStart(2, "0")}.`, true);
    showToast(`Entrada de ${ticket.vehicle.plate} registrada com sucesso.`);
    elements["vehicle-plate"].focus();
  } catch (error) {
    setFormMessage(error instanceof Error ? error.message : "Não foi possível registrar a entrada.");
  }
}

async function registerExit() {
  if (!selectedTicketId) return;
  const paymentMethod = elements["payment-method"].value;
  if (!paymentMethod) {
    elements["payment-error"].hidden = false;
    elements["payment-method"].focus();
    return;
  }

  const amountReceived = paymentMethod === "dinheiro"
    ? Number(elements["amount-received"].value)
    : null;
  const activeTicket = lot.getActiveTicket(selectedTicketId);
  const checkoutTotal = activeTicket?.calculateFee(pendingCheckoutAt ?? new Date()) ?? 0;
  if (paymentMethod === "dinheiro" && (
    elements["amount-received"].value === ""
    || !Number.isFinite(amountReceived)
    || Math.round(amountReceived * 100) < Math.round(checkoutTotal * 100)
  )) {
    elements["cash-error"].hidden = false;
    elements["amount-received"].focus();
    return;
  }

  const ticketId = selectedTicketId;
  const previousState = lot.toJSON();
  try {
    paymentInProgress = true;
    elements["terminal-simulation"].hidden = false;
    elements["confirm-payment"].disabled = true;
    elements["payment-method"].disabled = true;
    elements["amount-received"].disabled = true;
    elements["dialog-close"].disabled = true;
    elements["dialog-cancel"].disabled = true;
    elements["dialog-footnote"].textContent = "Aguardando a resposta simulada do terminal (3 segundos).";
    await new Promise((resolve) => window.setTimeout(resolve, 3000));
    const { ticket, amount, duration } = lot.exit(ticketId, {
      paymentMethod,
      at: pendingCheckoutAt ?? new Date(),
      amountReceived,
    });
    if (!saveLot(previousState)) {
      renderDashboard();
      return;
    }
    closeDialog({ force: true });
    selectedSpot = ticket.spotId;
    renderDashboard();
    showToast(`${ticket.vehicle.plate} saiu após ${duration}. Cobrança de ${formatCurrency(amount)} paga por ${PAYMENT_METHODS[paymentMethod]}${paymentMethod === "dinheiro" ? `. Troco: ${formatCurrency(ticket.changeGiven)}` : ""}.`);
  } catch (error) {
    showToast(error instanceof Error ? error.message : "Não foi possível registrar a saída.", true);
  } finally {
    paymentInProgress = false;
    elements["terminal-simulation"].hidden = true;
    elements["payment-method"].disabled = false;
    elements["amount-received"].disabled = false;
    elements["dialog-close"].disabled = false;
    elements["dialog-cancel"].disabled = false;
    if (elements["ticket-dialog"].open) {
      elements["dialog-footnote"].textContent = "A vaga só será liberada após confirmar o pagamento e registrar a saída.";
      updatePaymentButton();
    }
  }
}

function addTestHour() {
  if (!selectedTicketId) return;
  const previousState = lot.toJSON();
  try {
    const hours = lot.addTestHours(selectedTicketId);
    if (!saveLot(previousState)) {
      renderDashboard();
      return;
    }
    renderDashboard();
    openTicket(selectedTicketId);
    showToast(`TESTE: adicionada 1 hora simulada. Total de teste: +${hours} h.`);
  } catch (error) {
    showToast(error instanceof Error ? error.message : "Não foi possível adicionar a hora simulada.", true);
  }
}

function initialize() {
  lot = loadLot();
  elements["today-label"].textContent = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date()).replace(/\./g, "");
  elements["entry-form"].addEventListener("submit", registerEntry);
  elements["vehicle-type"].addEventListener("change", renderRate);
  elements["activity-search"].addEventListener("input", renderActivity);
  elements["generate-daily-report"].addEventListener("click", renderDailyReport);
  elements["export-daily-report"].addEventListener("click", exportDailyReport);
  elements["print-daily-report"].addEventListener("click", printDailyReport);
  for (const button of [elements["close-daily-report"], elements["close-daily-report-footer"]]) {
    button.addEventListener("click", () => elements["daily-report-dialog"].close());
  }
  elements["daily-report-dialog"].addEventListener("click", (event) => {
    if (event.target === elements["daily-report-dialog"]) elements["daily-report-dialog"].close();
  });
  window.addEventListener("afterprint", () => document.body.classList.remove("printing-daily-report"));
  elements["spot-select"].addEventListener("change", () => {
    selectedSpot = Number(elements["spot-select"].value);
    renderMap();
  });
  elements["checkout-button"].addEventListener("click", beginCheckout);
  elements["add-test-hour"].addEventListener("click", addTestHour);
  elements["confirm-payment"].addEventListener("click", registerExit);
  elements["payment-method"].addEventListener("change", () => {
    elements["payment-error"].hidden = true;
    updateCashPayment();
  });
  elements["amount-received"].addEventListener("input", updatePaymentButton);
  elements["dialog-close"].addEventListener("click", closeDialog);
  elements["dialog-cancel"].addEventListener("click", handleDialogCancel);
  elements["ticket-dialog"].addEventListener("cancel", (event) => {
    if (paymentInProgress) event.preventDefault();
  });
  elements["ticket-dialog"].addEventListener("click", (event) => {
    if (event.target === elements["ticket-dialog"] && !paymentInProgress) closeDialog();
  });

  for (const link of document.querySelectorAll(".nav-link")) {
    link.addEventListener("click", () => {
      document.querySelector(".nav-link.is-active")?.classList.remove("is-active");
      document.querySelector(".nav-link[aria-current]")?.removeAttribute("aria-current");
      link.classList.add("is-active");
      link.setAttribute("aria-current", "page");
    });
  }

  renderRate();
  renderDashboard();
  window.setInterval(() => {
    renderActivity();
    elements["today-revenue"].textContent = formatCurrency(lot.revenueForDay(localDateKey(new Date())));
    if (!paymentInProgress && elements["ticket-dialog"].open && selectedTicketId) {
      openTicket(selectedTicketId);
    }
  }, 60_000);
}

initialize();
