import React, { useState, useRef } from "react";
import {
  Settings,
  Clock,
  UserPlus,
  Users,
  Edit2,
  Trash2,
  UserCheck,
  UserMinus,
  Download,
  Upload,
  FileCode,
  Check,
  X,
  AlertTriangle,
  RotateCcw,
  Smartphone,
  Cloud,
  RefreshCw,
  CheckCircle2,
  Lock,
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  LogOut,
  Sparkles,
  ArrowUpCircle,
} from "lucide-react";
import { AppState, Funcionario, Turno, AuthSession } from "../types";
import { exportStateJSON, importStateJSON, calculateStateSize } from "../utils/storage";
import { exportStandaloneHTML } from "../utils/htmlExporter";
import { PWAInstallButton } from "./PWAInstallButton";
import { ADMIN_EMAIL, ADMIN_NAME } from "../lib/auth";

interface TabConfigProps {
  state: AppState;
  onUpdateJornadaPadrao: (minutos: number) => Promise<boolean>;
  onAdicionarFuncionario: (novo: Omit<Funcionario, "id" | "criadoEm">) => Promise<boolean>;
  onEditarFuncionario: (id: string, updates: Partial<Funcionario>) => Promise<boolean>;
  onAlternarAtivo: (id: string) => Promise<boolean>;
  onExclusaoLeve: (id: string) => Promise<boolean>;
  onImportarBackup: (novoEstado: AppState) => Promise<boolean>;
  onRestaurarExemplo: () => void;
  onApagarDadosAteAgosto?: () => void;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  syncStatus?: "synced" | "syncing" | "offline" | "error";
  onForceSync?: () => Promise<void> | void;
  authSession?: AuthSession | null;
  onLogout?: () => void;
  onUpdateMasterPassword?: (novaSenha: string) => Promise<boolean>;
  currentVersion?: string;
  buildDate?: string;
  updateAvailable?: boolean;
  isCheckingUpdate?: boolean;
  onCheckForUpdates?: () => Promise<boolean>;
  onApplyUpdate?: () => void;
  onTriggerTestUpdate?: () => void;
}

export const TabConfig: React.FC<TabConfigProps> = ({
  state,
  onUpdateJornadaPadrao,
  onAdicionarFuncionario,
  onEditarFuncionario,
  onAlternarAtivo,
  onExclusaoLeve,
  onImportarBackup,
  onRestaurarExemplo,
  onApagarDadosAteAgosto,
  onShowToast,
  syncStatus = "synced",
  onForceSync,
  authSession,
  onLogout,
  onUpdateMasterPassword,
  currentVersion = "2.4.0",
  buildDate = "11/09/2026",
  updateAvailable = false,
  isCheckingUpdate = false,
  onCheckForUpdates,
  onApplyUpdate,
  onTriggerTestUpdate,
}) => {
  const [isManualSyncing, setIsManualSyncing] = useState<boolean>(false);
  // Senha Master
  const [novaSenha, setNovaSenha] = useState<string>("");
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState<string>("");
  const [mostrarNovaSenha, setMostrarNovaSenha] = useState<boolean>(false);
  const [salvandoSenha, setSalvandoSenha] = useState<boolean>(false);
  // Jornada padrão
  const [jornadaPadraoInput, setJornadaPadraoInput] = useState<number>(
    state.meta.jornadaPadraoMin || 240
  );
  const [isSavingJornada, setIsSavingJornada] = useState<boolean>(false);

  // Formulário Adicionar Funcionário
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [novoNome, setNovoNome] = useState<string>("");
  const [novoCargo, setNovoCargo] = useState<string>("Professora");
  const [novoTurno, setNovoTurno] = useState<Turno>("Manhã");
  const [usarJornadaPropria, setUsarJornadaPropria] = useState<boolean>(false);
  const [novaJornadaPropria, setNovaJornadaPropria] = useState<number>(240);

  // Edição inline de funcionário
  const [editingFuncId, setEditingFuncId] = useState<string | null>(null);
  const [editNome, setEditNome] = useState<string>("");
  const [editCargo, setEditCargo] = useState<string>("");
  const [editTurno, setEditTurno] = useState<Turno>("Manhã");
  const [editUsarJornadaPropria, setEditUsarJornadaPropria] = useState<boolean>(false);
  const [editJornadaPropria, setEditJornadaPropria] = useState<number>(240);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Salvar jornada padrão da escola
  const handleSalvarJornada = async (e: React.FormEvent) => {
    e.preventDefault();
    if (jornadaPadraoInput < 60 || jornadaPadraoInput > 600) {
      onShowToast("alerta", "A jornada deve estar entre 60 e 600 minutos.");
      return;
    }
    setIsSavingJornada(true);
    const ok = await onUpdateJornadaPadrao(jornadaPadraoInput);
    setIsSavingJornada(false);
    if (ok) {
      onShowToast("sucesso", `Jornada padrão atualizada para ${jornadaPadraoInput} minutos (${jornadaPadraoInput / 60}h/dia).`);
    } else {
      onShowToast("erro", "Erro ao salvar jornada padrão.");
    }
  };

  // Adicionar funcionário
  const handleSalvarNovoFuncionario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoNome.trim()) {
      onShowToast("alerta", "Informe o nome do servidor.");
      return;
    }
    const ok = await onAdicionarFuncionario({
      nome: novoNome.trim(),
      cargo: novoCargo.trim() || "Servidor",
      turno: novoTurno,
      jornadaMin: usarJornadaPropria ? novaJornadaPropria : null,
      ativo: true,
    });

    if (ok) {
      setNovoNome("");
      setNovoCargo("Professora");
      setNovoTurno("Manhã");
      setUsarJornadaPropria(false);
      setShowAddForm(false);
      onShowToast("sucesso", "Servidor cadastrado com sucesso!");
    } else {
      onShowToast("erro", "Erro ao cadastrar servidor.");
    }
  };

  // Iniciar edição
  const startEdit = (f: Funcionario) => {
    setEditingFuncId(f.id);
    setEditNome(f.nome);
    setEditCargo(f.cargo || "");
    setEditTurno(f.turno || "Manhã");
    setEditUsarJornadaPropria(f.jornadaMin !== null && f.jornadaMin !== undefined);
    setEditJornadaPropria(f.jornadaMin || state.meta.jornadaPadraoMin);
  };

  // Salvar edição
  const handleSalvarEdicao = async (id: string) => {
    if (!editNome.trim()) {
      onShowToast("alerta", "O nome não pode ficar vazio.");
      return;
    }

    const ok = await onEditarFuncionario(id, {
      nome: editNome.trim(),
      cargo: editCargo.trim() || "Servidor",
      turno: editTurno,
      jornadaMin: editUsarJornadaPropria ? editJornadaPropria : null,
    });

    if (ok) {
      setEditingFuncId(null);
      onShowToast("sucesso", "Cadastro atualizado com sucesso!");
    } else {
      onShowToast("erro", "Erro ao atualizar dados.");
    }
  };

  // Importar JSON
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!confirm("Atenção: A importação irá substituir todos os dados atuais do Banco de Horas pelos do arquivo. Deseja continuar?")) {
      e.target.value = "";
      return;
    }

    try {
      const backupState = await importStateJSON(file);
      const ok = await onImportarBackup(backupState);
      if (ok) {
        onShowToast("sucesso", "Backup importado e restaurado com sucesso!");
      }
    } catch (err: any) {
      onShowToast("erro", err.message || "Falha ao importar backup.");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div id="tab-config-container" className="space-y-5 pb-20">
      {/* 0. Identidade Visual Oficial & Aplicativo Móvel (PWA) */}
      <div
        id="card-identidade-app-emdra"
        className="bg-white dark:bg-[#1e221b] p-4 sm:p-5 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-xs space-y-4"
      >
        <div className="flex items-center gap-3 sm:gap-4 flex-wrap sm:flex-nowrap">
          <img
            src="/emdra-logo.svg"
            alt="Logo Oficial EMDRA 40 Anos"
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full shadow-md ring-4 ring-[#276742]/20 dark:ring-[#489b67]/30 shrink-0 mx-auto sm:mx-0 object-cover"
          />
          <div className="flex-1 text-center sm:text-left min-w-0">
            <span className="inline-block px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider bg-[#e6f4ea] dark:bg-[#14331e] text-[#137333] dark:text-[#81c995] rounded-full border border-[#ceead6] dark:border-[#1e4629] mb-1">
              Jubileu de Esmeralda • 1986 — 2026
            </span>
            <h2 className="text-base sm:text-lg font-bold font-serif text-[#242921] dark:text-[#eaece8] leading-tight">
              Escola Municipal Deputado Renato Azeredo
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
              40 anos dedicados à educação e formação cidadã. Sistema oficial de gestão de frequência, atrasos, atestados e banco de horas.
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#165131] dark:text-[#88b056]" />
              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                Salvar como Aplicativo (PWA)
              </span>
            </div>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 hidden sm:inline">
              Acesso instantâneo e offline
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Você pode instalar este sistema como aplicativo no seu celular (Android ou iPhone) ou no computador para abrir direto da tela inicial, com funcionamento 100% autônomo e sem precisar digitar o link toda vez.
          </p>
          <div className="pt-1">
            <PWAInstallButton variant="card" />
          </div>
        </div>
      </div>

      {/* 0.1 Atualizações do Sistema & Versão do Ponto */}
      <div
        id="card-atualizacoes-sistema"
        className="bg-white dark:bg-[#1e221b] p-4 sm:p-5 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <ArrowUpCircle className="w-4 h-4 text-[#165131] dark:text-[#7ad48f]" />
            <h2 className="text-sm font-bold font-serif text-[#242921] dark:text-[#eaece8]">
              Atualizações do Sistema & Versão do Ponto
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
            v{currentVersion}
          </span>
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          O Ponto da EMDRA possui detecção automática de novas versões em segundo plano. Sempre que melhorias forem lançadas, você receberá um alerta flutuante para atualizar com apenas 1 clique, mantendo seus dados intactos.
        </p>

        {/* Status da Versão Atual */}
        {updateAvailable ? (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 animate-pulse" />
                <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  Nova versão pronta para instalar!
                </span>
              </div>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 rounded">
                Pendente
              </span>
            </div>
            <p className="text-xs text-amber-800 dark:text-amber-300 leading-normal">
              Os novos arquivos já foram baixados e estão aguardando sua autorização para entrar em vigor imediatamente.
            </p>
            {onApplyUpdate && (
              <button
                type="button"
                id="btn-aplicar-atualizacao-config"
                onClick={onApplyUpdate}
                className="w-full py-2 px-3 bg-[#165131] hover:bg-[#124228] text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Aplicar Atualização Agora (Reiniciar App)</span>
              </button>
            )}
          </div>
        ) : (
          <div className="p-3 bg-[#f3f7f1] dark:bg-[#192218] border border-[#d6e4d1] dark:border-[#2f3d2d] rounded-xl flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#165131] dark:text-[#7ad48f]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <div>
                <span className="font-bold block">Sistema Atualizado</span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Compilação Oficial • {buildDate}
                </span>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Mais Recente
            </span>
          </div>
        )}

        {/* Botões de Ação e Verificação */}
        <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
          {onCheckForUpdates && (
            <button
              type="button"
              id="btn-verificar-atualizacao"
              onClick={async () => {
                const hasUpdate = await onCheckForUpdates();
                if (hasUpdate) {
                  onShowToast("sucesso", "Nova versão encontrada e pronta para aplicar!");
                } else {
                  onShowToast("info", "Você já está utilizando a versão mais recente do sistema.");
                }
              }}
              disabled={isCheckingUpdate}
              className="w-full sm:flex-1 py-2 px-3 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingUpdate ? "animate-spin text-[#165131]" : ""}`} />
              <span>{isCheckingUpdate ? "Verificando Atualizações..." : "Verificar se Há Atualizações Agora"}</span>
            </button>
          )}

          {onTriggerTestUpdate && (
            <button
              type="button"
              id="btn-testar-alerta-atualizacao"
              onClick={onTriggerTestUpdate}
              className="w-full sm:w-auto py-2 px-3 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              title="Exibir o alerta flutuante de nova versão para conferir seu funcionamento"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Testar Alerta Flutuante</span>
            </button>
          )}
        </div>

        {/* Resumo das Novidades da Versão */}
        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-neutral-500 dark:text-neutral-400 space-y-1">
          <div className="font-semibold text-neutral-700 dark:text-neutral-300">
            Destaques da Versão {currentVersion}:
          </div>
          <ul className="list-disc list-inside space-y-0.5 pl-1 text-[10.5px]">
            <li>Alerta automático e gerenciador inteligente de novas atualizações.</li>
            <li>Controle de Acesso Exclusivo da Direção com Google e Senha Master.</li>
            <li>Sigilo absoluto de credenciais e proteção contra acessos indevidos.</li>
            <li>Sincronização em tempo real na nuvem Firestore e funcionamento PWA offline.</li>
          </ul>
        </div>
      </div>

      {/* 1. Jornada Diária Padrão da Escola */}
      <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-neutral-100 dark:border-neutral-800">
          <Clock className="w-4 h-4 text-[#3d5028] dark:text-[#88b056]" />
          <h2 className="text-sm font-bold font-serif text-[#242921] dark:text-[#eaece8]">
            Jornada Diária Padrão da Escola
          </h2>
        </div>

        <form onSubmit={handleSalvarJornada} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1">
            <label
              htmlFor="input-jornada-padrao"
              className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1"
            >
              Carga horária padrão (em minutos):
            </label>
            <div className="flex items-center gap-2">
              <input
                id="input-jornada-padrao"
                type="number"
                min="60"
                max="600"
                step="30"
                value={jornadaPadraoInput}
                onChange={(e) => setJornadaPadraoInput(Number(e.target.value))}
                className="w-28 p-2.5 min-h-[44px] text-xs rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 font-mono text-center"
              />
              <span className="text-xs text-neutral-500 font-mono">
                = {(jornadaPadraoInput / 60).toFixed(1)} horas/dia
              </span>
            </div>
          </div>

          <button
            id="btn-salvar-jornada"
            type="submit"
            disabled={isSavingJornada || jornadaPadraoInput === state.meta.jornadaPadraoMin}
            className="px-4 py-2.5 min-h-[44px] bg-[#3d5028] hover:bg-[#2f3e1f] active:scale-95 disabled:opacity-40 text-white font-semibold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center shrink-0"
          >
            {isSavingJornada ? "Salvando..." : "Atualizar"}
          </button>
        </form>
      </div>

      {/* 2. Gestão de Equipe (CRUD de Funcionários) */}
      <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#3d5028] dark:text-[#88b056]" />
            <h2 className="text-sm font-bold font-serif text-[#242921] dark:text-[#eaece8]">
              Quadro de Servidores ({state.funcionarios.length})
            </h2>
          </div>

          <button
            id="btn-abrir-novo-servidor"
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-3 py-1.5 bg-[#edf3e4] dark:bg-[#28331f] text-[#3d5028] dark:text-[#a5cd72] hover:bg-[#dfe8d3] font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {showAddForm ? "Fechar" : "Novo Servidor"}
          </button>
        </div>

        {/* Formulário Novo Servidor */}
        {showAddForm && (
          <form
            id="form-novo-servidor"
            onSubmit={handleSalvarNovoFuncionario}
            className="p-3.5 bg-[#f8f9f6] dark:bg-[#161814] rounded-xl border border-[#ccd8bf] dark:border-[#3b4437] space-y-3 animate-in fade-in"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#3d5028] dark:text-[#88b056]">
              Cadastrar Novo Servidor
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                  Nome Completo:
                </label>
                <input
                  type="text"
                  value={novoNome}
                  onChange={(e) => setNovoNome(e.target.value)}
                  placeholder="Ex.: Maria de Lourdes"
                  required
                  className="w-full text-xs p-2 rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                  Cargo / Função:
                </label>
                <input
                  type="text"
                  value={novoCargo}
                  onChange={(e) => setNovoCargo(e.target.value)}
                  placeholder="Ex.: Professora - Artes"
                  className="w-full text-xs p-2 rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                  Turno:
                </label>
                <select
                  value={novoTurno}
                  onChange={(e) => setNovoTurno(e.target.value as Turno)}
                  className="w-full text-xs p-2 rounded-lg bg-white dark:bg-[#1e221b] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                >
                  <option value="Manhã">Manhã</option>
                  <option value="Tarde">Tarde</option>
                  <option value="Noite">Noite</option>
                  <option value="Integral">Integral</option>
                  <option value="Extensão">Extensão</option>
                </select>
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={usarJornadaPropria}
                  onChange={(e) => setUsarJornadaPropria(e.target.checked)}
                  className="rounded text-[#3d5028]"
                />
                <span>Definir jornada diária própria (diferente da padrão)</span>
              </label>

              {usarJornadaPropria && (
                <div className="flex items-center gap-2 mt-2">
                  <input
                    type="number"
                    min="60"
                    max="600"
                    step="30"
                    value={novaJornadaPropria}
                    onChange={(e) => setNovaJornadaPropria(Number(e.target.value))}
                    className="w-24 p-1.5 text-xs text-center rounded border bg-white dark:bg-[#1e221b] border-[#ccd8bf] font-mono"
                  />
                  <span className="text-xs text-neutral-500">
                    minutos/dia ({(novaJornadaPropria / 60).toFixed(1)}h)
                  </span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 text-xs text-neutral-500 hover:text-neutral-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-[#3d5028] hover:bg-[#2f3e1f] text-white text-xs font-bold rounded-lg shadow-xs"
              >
                Salvar Servidor
              </button>
            </div>
          </form>
        )}

        {/* Lista de Servidores com Ações */}
        <div className="space-y-2">
          {state.funcionarios.map((f) => {
            const isEditing = editingFuncId === f.id;
            // Contagem de registros no histórico (mesmo excluídos) para a regra de exclusão leve
            const totalHistoricoRegistros = state.registros.filter((r) => r.funcionarioId === f.id).length;
            const podeExclusaoLeve = totalHistoricoRegistros === 0;

            if (isEditing) {
              return (
                <div
                  key={f.id}
                  className="p-3 bg-[#f8f9f6] dark:bg-[#161814] rounded-xl border border-[#3d5028] dark:border-[#88b056] space-y-2.5 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-neutral-500 mb-0.5">Nome:</label>
                      <input
                        type="text"
                        value={editNome}
                        onChange={(e) => setEditNome(e.target.value)}
                        className="w-full p-1.5 rounded border border-[#ccd8bf] bg-white dark:bg-[#1e221b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-neutral-500 mb-0.5">Cargo:</label>
                      <input
                        type="text"
                        value={editCargo}
                        onChange={(e) => setEditCargo(e.target.value)}
                        className="w-full p-1.5 rounded border border-[#ccd8bf] bg-white dark:bg-[#1e221b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-neutral-500 mb-0.5">Turno:</label>
                      <select
                        value={editTurno}
                        onChange={(e) => setEditTurno(e.target.value as Turno)}
                        className="w-full p-1.5 rounded border border-[#ccd8bf] bg-white dark:bg-[#1e221b]"
                      >
                        <option value="Manhã">Manhã</option>
                        <option value="Tarde">Tarde</option>
                        <option value="Noite">Noite</option>
                        <option value="Integral">Integral</option>
                        <option value="Extensão">Extensão</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editUsarJornadaPropria}
                        onChange={(e) => setEditUsarJornadaPropria(e.target.checked)}
                        className="rounded text-[#3d5028]"
                      />
                      <span>Jornada própria</span>
                    </label>
                    {editUsarJornadaPropria && (
                      <div className="flex items-center gap-2 mt-1.5">
                        <input
                          type="number"
                          value={editJornadaPropria}
                          onChange={(e) => setEditJornadaPropria(Number(e.target.value))}
                          className="w-20 p-1 text-center rounded border bg-white dark:bg-[#1e221b] font-mono text-xs"
                        />
                        <span className="text-[11px] text-neutral-500">minutos/dia</span>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 pt-1 border-t border-neutral-200 dark:border-neutral-800">
                    <button
                      onClick={() => setEditingFuncId(null)}
                      className="px-2.5 py-1 text-neutral-500 hover:text-neutral-800 text-xs"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => handleSalvarEdicao(f.id)}
                      className="px-3 py-1 bg-[#3d5028] text-white rounded text-xs font-bold flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Salvar
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={f.id}
                className="flex items-center justify-between p-2.5 rounded-xl border border-[#e2e6dd] dark:border-[#333a2d] bg-white dark:bg-[#1e221b] text-xs"
              >
                <div className="flex-1 pr-2">
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold ${f.ativo ? "text-neutral-800 dark:text-neutral-100" : "text-neutral-400 line-through"}`}>
                      {f.nome}
                    </span>
                    {!f.ativo && (
                      <span className="text-[10px] px-1.5 py-0.2 bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 rounded">
                        Inativo
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {f.cargo || "Servidor"} • {f.jornadaMin ? `${f.jornadaMin} min/dia` : `Padrão (${state.meta.jornadaPadraoMin} min)`}
                  </p>
                </div>

                {/* Ações */}
                <div className="flex items-center gap-1">
                  {/* Editar */}
                  <button
                    onClick={() => startEdit(f)}
                    className="p-1.5 text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 rounded"
                    title="Editar servidor"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Ativar/Inativar */}
                  <button
                    onClick={() => onAlternarAtivo(f.id)}
                    className={`p-1.5 rounded transition-colors ${
                      f.ativo ? "text-emerald-600 hover:bg-emerald-50" : "text-neutral-400 hover:bg-neutral-100"
                    }`}
                    title={f.ativo ? "Marcar como Inativo" : "Reativar servidor"}
                  >
                    {f.ativo ? <UserCheck className="w-3.5 h-3.5" /> : <UserMinus className="w-3.5 h-3.5" />}
                  </button>

                  {/* Exclusão Leve (permitida APENAS se NÃO tiver registros) */}
                  <div className="relative group">
                    <button
                      onClick={() => {
                        if (podeExclusaoLeve) {
                          onExclusaoLeve(f.id);
                        }
                      }}
                      disabled={!podeExclusaoLeve}
                      className={`p-1.5 rounded transition-colors ${
                        podeExclusaoLeve
                          ? "text-red-500 hover:bg-red-50 cursor-pointer"
                          : "text-neutral-300 dark:text-neutral-700 cursor-not-allowed"
                      }`}
                      title={
                        podeExclusaoLeve
                          ? "Excluir funcionário sem histórico"
                          : `Exclusão leve desabilitada: este servidor possui ${totalHistoricoRegistros} registro(s) no histórico. Para exclusão destrutiva, use a ficha da aba Equipe.`
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Sincronização em Nuvem (Google Cloud Firestore) */}
      <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#165131] dark:text-[#7ad48f]" />
            <h2 className="text-sm font-bold font-serif text-[#242921] dark:text-[#eaece8]">
              Sincronização em Nuvem (Google Cloud Firestore)
            </h2>
          </div>
          {syncStatus === "synced" && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-3 h-3" /> Conectado & Sincronizado
            </span>
          )}
          {syncStatus === "syncing" && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300">
              <RefreshCw className="w-3 h-3 animate-spin" /> Sincronizando...
            </span>
          )}
          {(syncStatus === "offline" || syncStatus === "error") && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
              Salvo no Dispositivo
            </span>
          )}
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          O sistema sincroniza automaticamente todos os lançamentos e servidores com o banco dedicado da EMDRA. O salvamento local é instantâneo e garantido mesmo sem sinal de internet.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#161814] border border-neutral-200 dark:border-neutral-800">
            <span className="text-[10px] text-neutral-500 uppercase block font-semibold">Servidores Cadastrados</span>
            <span className="text-sm font-mono font-bold text-neutral-800 dark:text-neutral-200">{state.funcionarios.length}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#161814] border border-neutral-200 dark:border-neutral-800">
            <span className="text-[10px] text-neutral-500 uppercase block font-semibold">Total de Registros</span>
            <span className="text-sm font-mono font-bold text-neutral-800 dark:text-neutral-200">{state.registros.length}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#161814] border border-neutral-200 dark:border-neutral-800 col-span-2 sm:col-span-1">
            <span className="text-[10px] text-neutral-500 uppercase block font-semibold">Eventos Escolares</span>
            <span className="text-sm font-mono font-bold text-neutral-800 dark:text-neutral-200">{state.eventosEscolares?.length || 0}</span>
          </div>
        </div>

        {onForceSync && (
          <button
            id="btn-forcar-sincronizacao-nuvem"
            type="button"
            disabled={isManualSyncing}
            onClick={async () => {
              setIsManualSyncing(true);
              try {
                await onForceSync();
                onShowToast("sucesso", `Sincronização concluída com sucesso! ${state.registros.length} registros e ${state.funcionarios.length} servidores atualizados na nuvem.`);
              } catch (e) {
                onShowToast("erro", "Erro ao conectar com a nuvem. Seus dados continuam seguros no aparelho.");
              } finally {
                setIsManualSyncing(false);
              }
            }}
            className="w-full py-2.5 px-4 bg-[#165131] hover:bg-[#124228] text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isManualSyncing ? "animate-spin" : ""}`} />
            {isManualSyncing ? "Sincronizando com a Nuvem..." : "Sincronizar Agora com a Nuvem"}
          </button>
        )}
      </div>

      {/* 4. Controle de Acesso e Segurança (Restrito ao Gestor Márcio) */}
      <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#165131] dark:text-[#7ad48f]" />
            <h2 className="text-sm font-bold font-serif text-[#242921] dark:text-[#eaece8]">
              Controle de Acesso e Segurança da Direção
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="w-3 h-3" /> Acesso Restrito
          </span>
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          O Ponto da EMDRA está configurado para acesso exclusivo do gestor institucional. Qualquer tentativa de login por outra conta Google ou sem a credencial autorizada é bloqueada imediatamente.
        </p>

        {/* Informações do Administrador */}
        <div className="p-3 bg-neutral-50 dark:bg-[#161814] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-neutral-500 font-medium">Gestor Autorizado:</span>
            <span className="font-semibold text-neutral-800 dark:text-neutral-200">{ADMIN_NAME}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-neutral-500 font-medium">E-mail Google Oficial:</span>
            <span className="font-mono text-neutral-800 dark:text-neutral-200">{ADMIN_EMAIL}</span>
          </div>
          {authSession && (
            <div className="flex items-center justify-between pt-1 border-t border-neutral-200 dark:border-neutral-800 text-[11px]">
              <span className="text-neutral-500">Conectado via:</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                {authSession.tipo === "google" ? "Conta Google Oficial" : "Senha Master da Direção"}
              </span>
            </div>
          )}
        </div>

        {/* Alteração da Senha Master */}
        {onUpdateMasterPassword && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!novaSenha.trim()) {
                onShowToast("alerta", "Por favor, digite a nova Senha Master.");
                return;
              }
              if (novaSenha.trim().length < 6) {
                onShowToast("alerta", "A nova senha deve possuir pelo menos 6 caracteres.");
                return;
              }
              if (novaSenha.trim() !== confirmarNovaSenha.trim()) {
                onShowToast("erro", "A confirmação da senha não confere com a nova senha.");
                return;
              }

              setSalvandoSenha(true);
              try {
                const ok = await onUpdateMasterPassword(novaSenha.trim());
                if (ok) {
                  onShowToast("sucesso", "Senha Master da Direção atualizada com sucesso!");
                  setNovaSenha("");
                  setConfirmarNovaSenha("");
                }
              } catch (err: any) {
                onShowToast("erro", "Erro ao salvar nova senha: " + err.message);
              } finally {
                setSalvandoSenha(false);
              }
            }}
            className="p-3 bg-neutral-50/70 dark:bg-[#161814]/70 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs"
          >
            <div className="flex items-center gap-1.5 font-semibold text-neutral-800 dark:text-neutral-200">
              <KeyRound className="w-3.5 h-3.5 text-[#165131] dark:text-[#7ad48f]" />
              <span>Alterar Senha Master da Direção</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-neutral-500 block mb-1 font-medium">
                  Nova Senha Master
                </label>
                <div className="relative">
                  <input
                    type={mostrarNovaSenha ? "text" : "password"}
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    placeholder="Mínimo 6 caracteres..."
                    className="w-full pl-2.5 pr-8 py-2 bg-white dark:bg-[#232720] border border-neutral-300 dark:border-neutral-700 rounded-lg text-xs text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#165131] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarNovaSenha((prev) => !prev)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
                  >
                    {mostrarNovaSenha ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-neutral-500 block mb-1 font-medium">
                  Confirmar Nova Senha
                </label>
                <input
                  type={mostrarNovaSenha ? "text" : "password"}
                  value={confirmarNovaSenha}
                  onChange={(e) => setConfirmarNovaSenha(e.target.value)}
                  placeholder="Repita a nova senha..."
                  className="w-full px-2.5 py-2 bg-white dark:bg-[#232720] border border-neutral-300 dark:border-neutral-700 rounded-lg text-xs text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#165131] font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={salvandoSenha || !novaSenha}
              className="py-2 px-3 bg-[#165131] hover:bg-[#124228] text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{salvandoSenha ? "Gravando Senha..." : "Atualizar Senha Master"}</span>
            </button>
          </form>
        )}

        {/* Botão de Bloqueio Imediato */}
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full py-2 px-3 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Bloquear Sistema e Encerrar Sessão Agora</span>
          </button>
        )}
      </div>

      {/* 5. Backup, Restauração e Exportação Standalone */}
      <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-2xs space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-neutral-100 dark:border-neutral-800">
          <Download className="w-4 h-4 text-[#3d5028] dark:text-[#88b056]" />
          <h2 className="text-sm font-bold font-serif text-[#242921] dark:text-[#eaece8]">
            Backup e Segurança de Dados
          </h2>
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          Os dados ficam 100% salvos e sincronizados nas nuvens (Google Cloud). Você pode baixar cópias de segurança em JSON para arquivamento pessoal ou exportar um aplicativo HTML único para levar em pen-drive.
        </p>

        <div className="p-3 bg-neutral-50 dark:bg-[#161814] rounded-xl border border-neutral-200 dark:border-neutral-800">
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px] uppercase tracking-wider font-bold text-neutral-500">Uso de Armazenamento Cloud</span>
            <span className="text-[10px] font-mono font-bold text-neutral-700 dark:text-neutral-300">
              {(calculateStateSize(state) / 1024).toFixed(1)} KB / 1024 KB
            </span>
          </div>
          <div className="w-full bg-neutral-200 dark:bg-neutral-800 rounded-full h-1.5">
            <div 
              className={`h-1.5 rounded-full transition-all ${
                (calculateStateSize(state) / (1024 * 1024)) > 0.9 ? 'bg-red-500' : 'bg-[#3d5028]'
              }`}
              style={{ width: `${Math.min(100, (calculateStateSize(state) / (1024 * 1024)) * 100)}%` }}
            />
          </div>
          <p className="text-[9px] text-neutral-500 mt-1.5 leading-tight">
            * O Google Cloud comporta até 1.024 KB (1MB) por escola. Se atingir 90%, use a "Limpeza de Dados Históricos" abaixo.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {/* Exportar JSON */}
          <button
            id="btn-exportar-json"
            onClick={() => {
              exportStateJSON(state);
              onShowToast("sucesso", "Arquivo de backup JSON gerado com sucesso!");
            }}
            className="p-3 bg-[#f8f9f6] dark:bg-[#161814] hover:bg-[#edf3e4] dark:hover:bg-[#26311d] rounded-xl border border-[#ccd8bf] dark:border-[#3b4437] text-left transition-colors flex items-center gap-2.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#3d5028] dark:text-[#88b056] shrink-0" />
            <div>
              <span className="text-xs font-bold block text-neutral-800 dark:text-neutral-100">
                Exportar Backup JSON
              </span>
              <span className="text-[10px] text-neutral-500">Salva cópia de segurança em arquivo</span>
            </div>
          </button>

          {/* Importar JSON */}
          <button
            id="btn-importar-json"
            onClick={() => fileInputRef.current?.click()}
            className="p-3 bg-[#f8f9f6] dark:bg-[#161814] hover:bg-[#edf3e4] dark:hover:bg-[#26311d] rounded-xl border border-[#ccd8bf] dark:border-[#3b4437] text-left transition-colors flex items-center gap-2.5 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#3d5028] dark:text-[#88b056] shrink-0" />
            <div>
              <span className="text-xs font-bold block text-neutral-800 dark:text-neutral-100">
                Importar Backup JSON
              </span>
              <span className="text-[10px] text-neutral-500">Restaura dados de um backup salvo</span>
            </div>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Exportar HTML Standalone */}
          <button
            id="btn-exportar-standalone-html"
            onClick={() => {
              exportStandaloneHTML(state);
              onShowToast("sucesso", "Aplicativo standalone .html gerado com os dados atuais embutidos!");
            }}
            className="p-3 bg-[#f8f9f6] dark:bg-[#161814] hover:bg-[#edf3e4] dark:hover:bg-[#26311d] rounded-xl border border-[#ccd8bf] dark:border-[#3b4437] text-left transition-colors flex items-center gap-2.5 sm:col-span-2 cursor-pointer"
          >
            <FileCode className="w-4 h-4 text-[#3d5028] dark:text-[#88b056] shrink-0" />
            <div>
              <span className="text-xs font-bold block text-neutral-800 dark:text-neutral-100">
                Baixar Versão HTML Standalone (100% Autônoma)
              </span>
              <span className="text-[10px] text-neutral-500">
                Gera um arquivo único .html sem build, que roda em qualquer computador ou pen-drive
              </span>
            </div>
          </button>
        </div>

        {/* Restaurar dados de exemplo */}
        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex justify-end">
          <button
            onClick={onRestaurarExemplo}
            className="text-[11px] text-neutral-500 hover:text-red-600 flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Restaurar equipe padrão (A partir de Setembro/2026)
          </button>
        </div>
      </div>

      {/* 4. Limpeza de Dados Históricos (Apagar até Agosto/2026) */}
      <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-red-200/80 dark:border-red-950/40 shadow-2xs space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-red-100 dark:border-red-900/30">
          <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400" />
          <h2 className="text-sm font-bold font-serif text-red-900 dark:text-red-300">
            Limpeza de Dados Históricos (Até Agosto/2026)
          </h2>
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
          Todos os registros e ocorrências escolares até o mês de agosto de 2026 (fevereiro a agosto) foram apagados do sistema. Apenas os lançamentos a partir de <strong>setembro/2026</strong> permanecem ativos.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Status do banco: <span className="font-semibold text-[#165131] dark:text-[#88b056]">Retendo dados a partir de 01/09/2026</span>
          </div>
          {onApagarDadosAteAgosto && (
            <button
              id="btn-apagar-dados-ate-agosto"
              type="button"
              onClick={onApagarDadosAteAgosto}
              className="px-3.5 py-2 min-h-[38px] bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-950/30 dark:hover:bg-red-900/40 dark:text-red-300 border border-red-200 dark:border-red-800/40 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Forçar Limpeza até Agosto/2026</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
