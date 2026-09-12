import { jsPDF } from "jspdf";
import { AppState } from "../types";
import { getCurrentMonthKey, formatMonthName, formatMinutes, getTodayISO } from "./dateUtils";
import {
  calcularSaldoFuncionario,
  calcularMetricasMesFuncionario,
  calcularAusenciasFuncionario,
} from "./calculations";

export function exportRelatorioPDF(state: AppState, monthKey: string = getCurrentMonthKey()): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  // Cabeçalho institucional
  doc.setFillColor(22, 81, 49); // Verde EMDRA
  doc.rect(0, 0, pageWidth, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("ESCOLA MUNICIPAL DEPUTADO RENATO AZEREDO - EMDRA", margin, 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Sistema de Controle de Ponto, Banco de Horas e Registro de Ausências", margin, 17);

  doc.setFontSize(8.5);
  const now = new Date();
  const emissaoStr = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()} às ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  doc.text(`Relatório Gerencial de Frequência • Mês: ${formatMonthName(monthKey)} | Emitido em: ${emissaoStr}`, margin, 23);

  let y = 35;

  // Resumo executivo da escola
  const funcionariosAtivos = state.funcionarios.filter((f) => f.ativo);

  let totalEquipeAusencias = 0;
  let totalEquipeAtestados = 0;
  let totalEquipeFaltas = 0;

  const dadosFuncionarios = funcionariosAtivos.map((f) => {
    const saldoTotal = calcularSaldoFuncionario(f.id, state);
    const metricas = calcularMetricasMesFuncionario(f, state, monthKey);
    const ausencias = calcularAusenciasFuncionario(f.id, state, monthKey);

    totalEquipeAusencias += ausencias.totalAusencias;
    totalEquipeAtestados += ausencias.totalAtestados;
    totalEquipeFaltas += ausencias.totalFaltas;

    return {
      funcionario: f,
      saldoTotal,
      metricas,
      ausencias,
    };
  });

  // Ordenado por mais ausências e depois por menor saldo
  dadosFuncionarios.sort((a, b) => b.ausencias.totalAusencias - a.ausencias.totalAusencias || a.saldoTotal - b.saldoTotal);

  let totalCreditoMin = 0;
  let totalDebitoMin = 0;
  dadosFuncionarios.forEach((d) => {
    if (d.saldoTotal > 0) totalCreditoMin += d.saldoTotal;
    else if (d.saldoTotal < 0) totalDebitoMin += Math.abs(d.saldoTotal);
  });
  const saldoLiquidoMin = totalCreditoMin - totalDebitoMin;

  // Caixa de resumo gerencial com ausências e atestados
  doc.setDrawColor(200, 208, 190);
  doc.setFillColor(248, 249, 246);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 22, 3, 3, "FD");

  doc.setTextColor(50, 60, 45);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(`Total de Servidores: ${funcionariosAtivos.length}`, margin + 4, y + 6);
  doc.text(`Total em Crédito: ${formatMinutes(totalCreditoMin)}`, margin + 60, y + 6);
  doc.text(`Total em Débito: ${formatMinutes(-totalDebitoMin)}`, margin + 120, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(saldoLiquidoMin >= 0 ? 29 : 184, saldoLiquidoMin >= 0 ? 110 : 61, saldoLiquidoMin >= 0 ? 46 : 28);
  doc.text(`Saldo Líquido da Escola: ${formatMinutes(saldoLiquidoMin)}`, margin + 4, y + 12);

  // Linha de ausências no resumo
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 70, 55);
  doc.text(
    `Ausências Totais da Escola: ${totalEquipeAusencias} ocorrências (${totalEquipeAtestados} atestados médicos/abonadas | ${totalEquipeFaltas} faltas não abonadas)`,
    margin + 4,
    y + 18
  );

  y += 28;

  // Título da Tabela
  doc.setTextColor(36, 41, 33);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Quadro Individual: Saldo, Ausências Totais, Atestados Médicos e Faltas", margin, y);
  y += 5;

  // Cabeçalho da tabela
  const colX = {
    nome: margin,
    cargo: margin + 48,
    saldo: margin + 94,
    ausencias: margin + 118,
    atestados: margin + 138,
    faltas: margin + 158,
    atrasos: margin + 174,
  };

  doc.setFillColor(235, 240, 230);
  doc.rect(margin, y, pageWidth - margin * 2, 7, "F");

  doc.setTextColor(60, 70, 55);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("NOME DO SERVIDOR", colX.nome + 1.5, y + 4.8);
  doc.text("CARGO / FUNÇÃO", colX.cargo, y + 4.8);
  doc.text("SALDO ATUAL", colX.saldo, y + 4.8);
  doc.text("AUSÊNCIAS", colX.ausencias, y + 4.8);
  doc.text("ATESTADOS", colX.atestados, y + 4.8);
  doc.text("FALTAS", colX.faltas, y + 4.8);
  doc.text("ATRASOS", colX.atrasos, y + 4.8);

  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  dadosFuncionarios.forEach((item, index) => {
    // Nova página se atingir fim
    if (y > pageHeight - 28) {
      doc.addPage();
      y = 16;

      // Reimprime cabeçalho na nova página
      doc.setFillColor(235, 240, 230);
      doc.rect(margin, y, pageWidth - margin * 2, 6.5, "F");
      doc.setTextColor(60, 70, 55);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.text("NOME DO SERVIDOR", colX.nome + 1.5, y + 4.5);
      doc.text("CARGO / FUNÇÃO", colX.cargo, y + 4.5);
      doc.text("SALDO ATUAL", colX.saldo, y + 4.5);
      doc.text("AUSÊNCIAS", colX.ausencias, y + 4.5);
      doc.text("ATESTADOS", colX.atestados, y + 4.5);
      doc.text("FALTAS", colX.faltas, y + 4.5);
      doc.text("ATRASOS", colX.atrasos, y + 4.5);
      y += 7.5;
    }

    if (index % 2 === 1) {
      doc.setFillColor(250, 251, 249);
      doc.rect(margin, y - 3.8, pageWidth - margin * 2, 6, "F");
    }

    doc.setTextColor(30, 35, 28);
    // Nome truncado se necessário
    const nome = item.funcionario.nome.length > 25 ? item.funcionario.nome.slice(0, 24) + "…" : item.funcionario.nome;
    doc.setFont("helvetica", "bold");
    doc.text(nome, colX.nome + 1.5, y);

    doc.setFont("helvetica", "normal");
    const cargo = (item.funcionario.cargo || "Servidor").slice(0, 21);
    doc.text(cargo, colX.cargo, y);

    // Saldo com cor condicional
    if (item.saldoTotal > 0) {
      doc.setTextColor(29, 110, 46); // Verde
    } else if (item.saldoTotal < 0) {
      doc.setTextColor(184, 61, 28); // Terracota
    } else {
      doc.setTextColor(90, 95, 85); // Neutro
    }
    doc.setFont("helvetica", "bold");
    doc.text(formatMinutes(item.saldoTotal), colX.saldo, y);

    // Ausências Totais
    doc.setFont("helvetica", item.ausencias.totalAusencias > 0 ? "bold" : "normal");
    doc.setTextColor(item.ausencias.totalAusencias > 0 ? 30 : 130, item.ausencias.totalAusencias > 0 ? 35 : 135, item.ausencias.totalAusencias > 0 ? 28 : 130);
    doc.text(`${item.ausencias.totalAusencias} d`, colX.ausencias + 3, y);

    // Atestados
    doc.setFont("helvetica", item.ausencias.totalAtestados > 0 ? "bold" : "normal");
    doc.setTextColor(item.ausencias.totalAtestados > 0 ? 29 : 130, item.ausencias.totalAtestados > 0 ? 110 : 135, item.ausencias.totalAtestados > 0 ? 46 : 130);
    doc.text(`${item.ausencias.totalAtestados}`, colX.atestados + 4, y);

    // Faltas não abonadas
    doc.setFont("helvetica", item.ausencias.totalFaltas > 0 ? "bold" : "normal");
    doc.setTextColor(item.ausencias.totalFaltas > 0 ? 184 : 130, item.ausencias.totalFaltas > 0 ? 61 : 135, item.ausencias.totalFaltas > 0 ? 28 : 130);
    doc.text(`${item.ausencias.totalFaltas}`, colX.faltas + 3, y);

    // Atrasos
    doc.setFont("helvetica", "normal");
    doc.setTextColor(70, 75, 65);
    doc.text(String(item.ausencias.totalAtrasos), colX.atrasos + 3, y);

    y += 6;
  });

  // Linhas de assinatura no rodapé
  const signY = pageHeight - 20;
  doc.setDrawColor(180, 185, 175);
  doc.line(margin + 12, signY, margin + 72, signY);
  doc.line(pageWidth - margin - 72, signY, pageWidth - margin - 12, signY);

  doc.setFontSize(7.5);
  doc.setTextColor(80, 90, 75);
  doc.text("Direção Escolar - EMDRA", margin + 18, signY + 4);
  doc.text("Visto / Coordenação", pageWidth - margin - 60, signY + 4);

  // Salvar PDF
  const filename = `relatorio_frequencia_ausencias_emdra_${monthKey.replace("-", "_")}.pdf`;
  doc.save(filename);
}
