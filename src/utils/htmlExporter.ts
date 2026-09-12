import { AppState } from "../types";

/**
 * Gera um arquivo HTML único, 100% autônomo, sem nenhuma dependência de build externa,
 * que embute todo o estado da EMDRA e permite visualização e edição direta em qualquer
 * computador ou pendrive mesmo sem conexão com a internet.
 */
export function exportStandaloneHTML(state: AppState): void {
  const stateJson = JSON.stringify(state);

  const htmlContent = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Ponto da EMDRA - Standalone Offline</title>
  <style>
    :root {
      --bg: #f8f9f6;
      --card: #ffffff;
      --text: #242921;
      --muted: #646d5f;
      --border: #e2e6dd;
      --primary: #3d5028;
      --primary-light: #edf3e4;
      --danger: #b84a28;
      --success: #2e7d32;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding-bottom: 80px;
    }
    header {
      background: #ffffff;
      border-bottom: 1px solid var(--border);
      padding: 12px 16px;
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .header-content {
      max-width: 640px;
      margin: 0 auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .icon-box {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      background: var(--primary);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: bold;
    }
    .title { font-size: 15px; font-weight: bold; }
    .subtitle { font-size: 11px; color: var(--muted); }
    .container { max-width: 640px; margin: 16px auto; padding: 0 16px; }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 16px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }
    .badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: bold;
      font-family: monospace;
    }
    .badge-success { background: #eaf6ea; color: var(--success); border: 1px solid #c4e4c4; }
    .badge-danger { background: #fdeee9; color: var(--danger); border: 1px solid #f7cbbe; }
    .table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
    .table th, .table td { padding: 8px; border-bottom: 1px solid var(--border); text-align: left; }
    .table th { font-size: 11px; text-transform: uppercase; color: var(--muted); }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      background: var(--primary);
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 12px;
      font-weight: bold;
      cursor: pointer;
    }
    .btn-secondary { background: #eef1ed; color: var(--text); border: 1px solid var(--border); }
  </style>
</head>
<body>
  <header>
    <div class="header-content">
      <div class="brand">
        <div class="icon-box">🏫</div>
        <div>
          <div class="title">Ponto da EMDRA</div>
          <div class="subtitle">Escola Municipal Deputado Renato Azeredo (Versão Standalone Offline)</div>
        </div>
      </div>
      <div>
        <span class="badge badge-success">100% Offline</span>
      </div>
    </div>
  </header>

  <main class="container">
    <div class="card">
      <h3 style="font-size:14px; margin-bottom:8px;">Espelho Geral de Servidores e Saldo</h3>
      <table class="table" id="tabela-funcionarios">
        <thead>
          <tr>
            <th>Servidor</th>
            <th>Cargo</th>
            <th>Saldo Atual</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    </div>

    <div class="card">
      <h3 style="font-size:14px; margin-bottom:8px;">Histórico Recente de Lançamentos</h3>
      <table class="table" id="tabela-registros">
        <thead>
          <tr>
            <th>Data</th>
            <th>Servidor</th>
            <th>Tipo</th>
            <th>Minutos</th>
            <th>Obs</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    </div>
  </main>

  <script>
    const state = ${stateJson};

    function formatMinutes(min) {
      if (!min && min !== 0) return "0h 00m";
      const sign = min > 0 ? "+" : min < 0 ? "-" : "";
      const abs = Math.abs(min);
      const h = Math.floor(abs / 60);
      const m = abs % 60;
      return sign + h + "h " + String(m).padStart(2, '0') + "m";
    }

    function calcSaldo(funcId) {
      const func = state.funcionarios.find(f => f.id === funcId);
      const jornada = (func && func.jornadaMin) ? func.jornadaMin : state.meta.jornadaPadraoMin;
      let total = 0;
      state.registros.forEach(r => {
        if (r.funcionarioId !== funcId || r.excluidoEm) return;
        if (r.tipo === 'atraso' || r.tipo === 'saida_antecipada') total -= (r.minutos || 0);
        else if (r.tipo === 'falta') {
          if (!r.abonada) total -= jornada;
        } else if (r.tipo === 'negociacao_credito') total += (r.minutos || 0);
        else if (r.tipo === 'negociacao_debito') total -= (r.minutos || 0);
        else if (r.tipo === 'ajuste') total += (r.minutos || 0);
      });
      return total;
    }

    // Renderizar tabela de servidores
    const tbodyFunc = document.querySelector("#tabela-funcionarios tbody");
    state.funcionarios.filter(f => f.ativo).forEach(f => {
      const saldo = calcSaldo(f.id);
      const tr = document.createElement("tr");
      const badgeClass = saldo >= 0 ? "badge-success" : "badge-danger";
      tr.innerHTML = "<td><strong>" + f.nome + "</strong></td>" +
        "<td>" + (f.cargo || "Servidor") + "</td>" +
        "<td><span class='badge " + badgeClass + "'>" + formatMinutes(saldo) + "</span></td>" +
        "<td>" + (f.ativo ? "Ativo" : "Inativo") + "</td>";
      tbodyFunc.appendChild(tr);
    });

    // Renderizar tabela de registros recentes
    const tbodyReg = document.querySelector("#tabela-registros tbody");
    const ultimos = [...state.registros].filter(r => !r.excluidoEm).sort((a,b) => b.data.localeCompare(a.data)).slice(0, 25);
    ultimos.forEach(r => {
      const func = state.funcionarios.find(f => f.id === r.funcionarioId);
      const tr = document.createElement("tr");
      tr.innerHTML = "<td>" + r.data + "</td>" +
        "<td>" + (func ? func.nome : "Desconhecido") + "</td>" +
        "<td>" + r.tipo.replace('_', ' ') + (r.abonada ? " (abonada)" : "") + "</td>" +
        "<td>" + (r.minutos ? r.minutos + " min" : "-") + "</td>" +
        "<td>" + (r.observacao || "") + "</td>";
      tbodyReg.appendChild(tr);
    });
  </script>
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `banco_horas_emdra_standalone.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
