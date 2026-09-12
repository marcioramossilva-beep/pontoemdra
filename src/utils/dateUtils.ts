/**
 * Utilitários de data imunes a fuso horário e horário de verão,
 * operando estritamente em UTC conforme requisitos do sistema.
 */

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7); // AAAA-MM
}

/**
 * Soma N dias corridos a uma data "AAAA-MM-DD" usando UTC estrito.
 * @param dateStr data no formato "AAAA-MM-DD"
 * @param days quantidade de dias a somar (0 para o primeiro dia, 1 para o dia seguinte, etc.)
 */
export function addDaysUTC(dateStr: string, days: number): string {
  if (!dateStr || !dateStr.includes("-")) return dateStr;
  const parts = dateStr.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];

  // Cria a data diretamente em milissegundos UTC
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  utcDate.setUTCDate(utcDate.getUTCDate() + days);

  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utcDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateBR(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatMonthName(monthKey: string): string {
  // monthKey: "2026-09"
  if (!monthKey || !monthKey.includes("-")) return monthKey;
  const [year, month] = monthKey.split("-").map(Number);
  const meses = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez"
  ];
  const mesNome = meses[(month - 1) % 12] || "";
  return `${mesNome}/${String(year).slice(2)}`;
}

export function formatMonthYearFull(monthKey: string): string {
  // monthKey: "2026-09" -> "Setembro de 2026"
  if (!monthKey || !monthKey.includes("-")) return monthKey;
  const [year, month] = monthKey.split("-").map(Number);
  const mesesCompletos = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];
  const mesNome = mesesCompletos[(month - 1) % 12] || "";
  return `${mesNome} de ${year}`;
}

export function getMonthFullName(monthNumber: number): string {
  const mesesCompletos = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];
  return mesesCompletos[(monthNumber - 1) % 12] || "";
}

export function formatMinutes(minutos: number | null | undefined): string {
  if (minutos === null || minutos === undefined) return "0 min";
  const abs = Math.abs(minutos);
  const horas = Math.floor(abs / 60);
  const mins = abs % 60;
  const sinal = minutos > 0 ? "+" : minutos < 0 ? "-" : "";

  if (horas === 0) {
    return `${sinal}${mins} min`;
  }
  return `${sinal}${horas}h ${String(mins).padStart(2, "0")}m`;
}

/**
 * Converte data AAAA-MM-DD em string por extenso em português UTC:
 * ex.: "Quinta-feira, 10 de Setembro de 2026"
 */
export function formatDateExtenso(dateStr: string): string {
  if (!dateStr || !dateStr.includes("-")) return dateStr;
  const [year, month, day] = dateStr.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  const diasSemana = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
  ];
  const diaSemana = diasSemana[d.getUTCDay()] || "";
  const mesNome = getMonthFullName(month);
  return `${diaSemana}, ${day} de ${mesNome} de ${year}`;
}

