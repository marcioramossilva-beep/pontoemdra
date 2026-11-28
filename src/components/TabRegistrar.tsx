import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Mic,
  MicOff,
  Wand2,
  Calendar,
  Clock,
  UserCheck,
  UserPlus,
  AlertCircle,
  AlertTriangle,
  FileText,
  Trash2,
  Check,
  RotateCcw,
  Sparkles,
  Info,
  Search,
  X,
  Stethoscope,
  Filter,
} from "lucide-react";
import { AppState, Funcionario, Registro, TipoRegistro, EventoExtraido } from "../types";
import { getTodayISO, addDaysUTC, formatDateBR, formatMinutes } from "../utils/dateUtils";
import { matchFuncionarioNome, parseTextLocally } from "../utils/nlpParser";
import { encontrarRegistrosRelacionadosAtestado } from "../utils/calculations";

interface TabRegistrarProps {
  state: AppState;
  onSalvarRegistros: (
    novosRegistros: Registro[],
    novosFuncionarios: Funcionario[]
  ) => Promise<boolean>;
  onShowToast: (tipo: "sucesso" | "erro" | "alerta" | "info", mensagem: string) => void;
  onExcluirRegistro?: (registroId: string) => Promise<boolean>;
  onExcluirRegistrosEmLote?: (registroIds: string[]) => Promise<boolean>;
}

export const TabRegistrar: React.FC<TabRegistrarProps> = ({
  state,
  onSalvarRegistros,
  onShowToast,
  onExcluirRegistro,
  onExcluirRegistrosEmLote,
}) => {
  const [modo, setModo] = useState<"ia" | "manual">("ia");

  // Entrada de texto livre
  const [textoLivre, setTextoLivre] = useState<string>("");
  const [isInterpreting, setIsInterpreting] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const recognitionRef = useRef<any>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Lista de eventos extraídos para revisão antes de gravar
  const [eventosRevisao, setEventosRevisao] = useState<EventoExtraido[]>([]);
  const [duvidaIA, setDuvidaIA] = useState<string>("");

  // Formulário manual (alternativa sem IA)
  const [manualFuncionarioId, setManualFuncionarioId] = useState<string>(
    state.funcionarios.find((f) => f.ativo)?.id || ""
  );
  const [manualTipo, setManualTipo] = useState<TipoRegistro>("atraso");
  const [manualCategoriaAusencia, setManualCategoriaAusencia] = useState<
    "atestado" | "tre" | "geser" | "falta_debito" | "falta_assumida" | "outro"
  >("atestado");
  const [manualData, setManualData] = useState<string>(getTodayISO());
  const [manualMinutos, setManualMinutos] = useState<string>("15");
  const [manualAbonada, setManualAbonada] = useState<boolean>(false);
  const [manualImpactoBanco, setManualImpactoBanco] = useState<boolean>(true);
  const [manualDuracaoDias, setManualDuracaoDias] = useState<number>(1);
  const [manualObservacao, setManualObservacao] = useState<string>("");
  const [manualSubstituto, setManualSubstituto] = useState<string>("");
  const [isSavingManual, setIsSavingManual] = useState<boolean>(false);

  // Notificação de último lançamento com botão rápido de desfazer
  const [ultimoLancamento, setUltimoLancamento] = useState<{
    ids: string[];
    funcionarioNome: string;
    tipo: string;
    dias: number;
    dataBR: string;
    motivo: string;
    ehAbonada?: boolean | null;
  } | null>(null);

  // Filtros e busca no Histórico de Lançamentos
  const [filtroHistorico, setFiltroHistorico] = useState<
    "todos" | "faltas" | "atestados" | "tre" | "atrasos"
  >("todos");
  const [buscaHistorico, setBuscaHistorico] = useState<string>("");

  // Estado para exclusão com modal de confirmação e suporte a múltiplos dias
  const [registroParaExcluir, setRegistroParaExcluir] = useState<{
    registroId: string;
    funcionarioNome: string;
    funcionarioId: string;
    dataBR: string;
    dataISO: string;
    tipoDescricao: string;
    motivo: string;
    registrosRelacionadosIds: string[];
    ehMultiDias: boolean;
  } | null>(null);
  const [apagarTodosDiasAtestado, setApagarTodosDiasAtestado] = useState<boolean>(true);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Inicializa suporte a SpeechRecognition
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = "pt-BR";
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = (event: any) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript + " ";
        }
        setTextoLivre((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript).trim());
      };

      recognition.onerror = (event: any) => {
        console.warn("Speech recognition error:", event.error);
        setIsListening(false);
        if (event.error === "not-allowed") {
          onShowToast("alerta", "Permissão de microfone negada no navegador.");
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, [onShowToast]);

  // Alternar microfone
  const toggleListening = () => {
    if (!recognitionRef.current) {
      onShowToast(
        "info",
        "Seu navegador não possui suporte ao microfone via SpeechRecognition. Digite o texto no campo."
      );
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
        onShowToast("info", "Ouvindo... Fale os atrasos, faltas ou compensações.");
      } catch (err) {
        console.error("Falha ao iniciar microfone:", err);
      }
    }
  };

  // Sugestões de exemplo para o diretor testar rapidamente
  const handleUsarExemplo = (ex: string) => {
    setTextoLivre(ex);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Envia texto para interpretação (Backend Express + Gemini com fallback offline automático)
  const handleInterpretar = async () => {
    if (!textoLivre.trim()) {
      onShowToast("alerta", "Por favor, digite ou dite um relato antes de interpretar.");
      return;
    }

    setIsInterpreting(true);
    setDuvidaIA("");

    try {
      let extraidos: EventoExtraido[] = [];
      let duvida = "";

      // Tenta chamar o endpoint no backend
      try {
        const res = await fetch("/api/interpretar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            texto: textoLivre,
            dataReferencia: getTodayISO(),
            funcionariosCadastrados: state.funcionarios.map((f) => ({
              id: f.id,
              nome: f.nome,
              cargo: f.cargo,
            })),
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.eventos)) {
            duvida = data.duvida || "";
            extraidos = data.eventos.map((ev: any, idx: number) => {
              // Realiza correspondência de nome
              const match = matchFuncionarioNome(ev.nomeCitado || "", state.funcionarios);
              return {
                tempId: `ev-${Date.now()}-${idx}`,
                nomeCitado: ev.nomeCitado || "Não identificado",
                funcionarioId: match.funcionario ? match.funcionario.id : null,
                criarNovoFuncionario: !match.funcionario,
                novoNome: match.funcionario ? match.funcionario.nome : ev.nomeCitado || "Novo Servidor",
                novoCargo: "Professora",
                tipo: (ev.tipo as TipoRegistro) || "atraso",
                data: ev.data || getTodayISO(),
                minutos: ev.minutos !== undefined ? ev.minutos : null,
                abonada: ev.abonada !== undefined ? ev.abonada : null,
                impactoBanco: ev.impactoBanco !== undefined ? ev.impactoBanco : true,
                duracaoDias: Math.max(1, Number(ev.duracaoDias) || 1),
                observacao: ev.observacao || "",
                avisoMatch: !match.funcionario
                  ? "Servidor não encontrado no cadastro. Um novo funcionário será criado se você confirmar."
                  : undefined,
              };
            });
          }
        } else {
          throw new Error(`API retornou status ${res.status}`);
        }
      } catch (apiErr) {
        console.info("Usando parser heurístico offline nativo:", apiErr);
        // Fallback local garantido (100% offline)
        const localResult = parseTextLocally(textoLivre, state.funcionarios, getTodayISO());
        extraidos = localResult.eventos;
        duvida = localResult.duvida;
      }

      if (extraidos.length === 0) {
        onShowToast("alerta", "Nenhum evento detectado. Verifique o texto ou use o formulário manual.");
      } else {
        setEventosRevisao(extraidos);
        setDuvidaIA(duvida);
        onShowToast("sucesso", `${extraidos.length} evento(s) interpretado(s)! Revise cada card antes de salvar.`);
      }
    } catch (err: any) {
      console.error("Erro na interpretação:", err);
      onShowToast("erro", "Não foi possível interpretar o texto. Você pode usar o formulário manual.");
    } finally {
      setIsInterpreting(false);
    }
  };

  // Atualiza campo de um evento em revisão
  const handleAtualizarEvento = (tempId: string, updates: Partial<EventoExtraido>) => {
    setEventosRevisao((prev) =>
      prev.map((ev) => {
        if (ev.tempId !== tempId) return ev;
        const updated = { ...ev, ...updates };

        // Se o usuário selecionou um funcionário existente
        if (updates.funcionarioId !== undefined) {
          if (updates.funcionarioId) {
            const func = state.funcionarios.find((f) => f.id === updates.funcionarioId);
            updated.criarNovoFuncionario = false;
            updated.avisoMatch = undefined;
            if (func) updated.novoNome = func.nome;
          } else {
            updated.criarNovoFuncionario = true;
            updated.avisoMatch = "Um novo funcionário será cadastrado com o nome digitado.";
          }
        }
        return updated;
      })
    );
  };

  // Remove um evento da lista de revisão
  const handleRemoverEvento = (tempId: string) => {
    setEventosRevisao((prev) => prev.filter((ev) => ev.tempId !== tempId));
  };

  // Salva todos os eventos confirmados
  const handleConfirmarTodosEventos = async () => {
    if (eventosRevisao.length === 0) return;

    const novosFuncionarios: Funcionario[] = [];
    const novosRegistros: Registro[] = [];
    const now = new Date().toISOString();

    for (const ev of eventosRevisao) {
      let funcId = ev.funcionarioId;

      // Se for novo funcionário, cria o cadastro
      if (ev.criarNovoFuncionario || !funcId) {
        const existingNew = novosFuncionarios.find((f) => f.nome.toLowerCase() === ev.novoNome.toLowerCase());
        if (existingNew) {
          funcId = existingNew.id;
        } else {
          const newF: Funcionario = {
            id: `func-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            nome: ev.novoNome.trim(),
            cargo: ev.novoCargo.trim() || "Servidor",
            jornadaMin: null,
            ativo: true,
            criadoEm: now,
          };
          novosFuncionarios.push(newF);
          funcId = newF.id;
        }
      }

      // Regra de atestado/licença de vários dias:
      // Se for falta abonada com duração de N dias corridos, expande em N registros, um por dia (em UTC estrito).
      const duracao = ev.duracaoDias > 1 && ev.tipo === "falta" && ev.abonada === true ? ev.duracaoDias : 1;

      for (let diaIdx = 0; diaIdx < duracao; diaIdx++) {
        const dataDia = addDaysUTC(ev.data, diaIdx);
        let obsFinal = ev.observacao.trim();
        if (duracao > 1) {
          obsFinal = obsFinal ? `${obsFinal} (dia ${diaIdx + 1} de ${duracao})` : `(dia ${diaIdx + 1} de ${duracao})`;
        }

        novosRegistros.push({
          id: `reg-${Date.now()}-${diaIdx}-${Math.random().toString(36).slice(2, 7)}`,
          funcionarioId: funcId!,
          tipo: ev.tipo,
          data: dataDia,
          minutos: ev.minutos ?? null,
          abonada: ev.abonada ?? null,
          substituto: ev.substituto ? ev.substituto.trim() : null,
          impactoBanco: ev.impactoBanco !== undefined ? ev.impactoBanco : true,
          observacao: obsFinal,
          origem: "texto",
          criadoEm: now,
          excluidoEm: null,
        });
      }
    }

    // Salva com verificação de falha (reversão atômica garantida)
    const sucesso = await onSalvarRegistros(novosRegistros, novosFuncionarios);
    if (sucesso) {
      setEventosRevisao([]);
      setTextoLivre("");
      setDuvidaIA("");
      if (novosRegistros.length > 0) {
        const primReg = novosRegistros[0];
        const fNome = state.funcionarios.find((f) => f.id === primReg.funcionarioId)?.nome || "Servidor";
        setUltimoLancamento({
          ids: novosRegistros.map((r) => r.id),
          funcionarioNome:
            novosRegistros.length === 1
              ? fNome
              : `${fNome} (${novosRegistros.length} registros)`,
          tipo: primReg.tipo === "falta" ? (primReg.abonada ? "Atestado Médico / Licença" : "Falta") : primReg.tipo,
          dias: novosRegistros.length,
          dataBR: formatDateBR(primReg.data),
          motivo: primReg.observacao || "",
          ehAbonada: primReg.abonada,
        });
      }
      onShowToast("sucesso", `${novosRegistros.length} registro(s) confirmado(s) e salvo(s) com sucesso!`);
    } else {
      // Requisito não-funcional: mantém os dados intactos para nova tentativa
      // O App.tsx já mostra um toast detalhado, mas reforçamos aqui se necessário
      onShowToast("erro", "Falha na sincronização. Seus dados foram preservados no formulário para nova tentativa.");
    }
  };

  // Salvar registro manual
  const handleSalvarManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualFuncionarioId) {
      onShowToast("alerta", "Selecione um funcionário.");
      return;
    }

    setIsSavingManual(true);
    const now = new Date().toISOString();
    const novosRegistros: Registro[] = [];

    const minutosNum = manualMinutos.trim() ? Number(manualMinutos) : null;
    const isAusenciaTre = manualTipo === "falta" && manualCategoriaAusencia === "tre";
    const ehAbonadaFinal = manualTipo === "falta" ? (isAusenciaTre ? true : manualAbonada) : null;
    const impactoBancoFinal = manualTipo === "falta" ? (isAusenciaTre ? false : manualImpactoBanco) : true;
    const duracao = manualDuracaoDias > 1 && manualTipo === "falta" && (manualAbonada || isAusenciaTre) ? manualDuracaoDias : 1;

    for (let diaIdx = 0; diaIdx < duracao; diaIdx++) {
      const dataDia = addDaysUTC(manualData, diaIdx);
      let obsFinal = manualObservacao.trim();
      if (isAusenciaTre) {
        if (!obsFinal) {
          obsFinal = "TRE - Ausência Justificada (Folga Eleitoral / Convocação)";
        } else if (!obsFinal.toLowerCase().includes("tre") && !obsFinal.toLowerCase().includes("eleitoral")) {
          obsFinal = `TRE - Ausência Justificada: ${obsFinal}`;
        }
      }
      if (duracao > 1) {
        obsFinal = obsFinal ? `${obsFinal} (dia ${diaIdx + 1} de ${duracao})` : `(dia ${diaIdx + 1} de ${duracao})`;
      }

      novosRegistros.push({
        id: `reg-${Date.now()}-${diaIdx}-${Math.random().toString(36).slice(2, 7)}`,
        funcionarioId: manualFuncionarioId,
        tipo: manualTipo,
        data: dataDia,
        minutos: minutosNum,
        abonada: ehAbonadaFinal,
        substituto: manualTipo === "falta" && manualSubstituto.trim() ? manualSubstituto.trim() : null,
        impactoBanco: impactoBancoFinal,
        observacao: obsFinal,
        origem: "manual",
        criadoEm: now,
        excluidoEm: null,
      });
    }

    const sucesso = await onSalvarRegistros(novosRegistros, []);
    setIsSavingManual(false);

    if (sucesso) {
      const funcNome = state.funcionarios.find((f) => f.id === manualFuncionarioId)?.nome || "Servidor";
      setUltimoLancamento({
        ids: novosRegistros.map((r) => r.id),
        funcionarioNome: funcNome,
        tipo: manualTipo === "falta" ? (ehAbonadaFinal ? "Atestado Médico / Licença" : "Falta") : manualTipo,
        dias: novosRegistros.length,
        dataBR: formatDateBR(manualData),
        motivo: manualObservacao,
        ehAbonada: ehAbonadaFinal,
      });
      setManualObservacao("");
      setManualSubstituto("");
      if (manualTipo === "atraso" || manualTipo === "saida_antecipada") {
        setManualMinutos("15");
      }
      setManualDuracaoDias(1);
      onShowToast("sucesso", `${novosRegistros.length} registro(s) adicionado(s) com sucesso!`);
    } else {
      onShowToast("erro", "Erro ao salvar nas nuvens. O formulário permanece preenchido para nova tentativa.");
    }
  };

  // Prepara exclusão a partir de um registro selecionado da lista
  const handleAbrirExclusaoRegistro = (reg: Registro) => {
    const func = state.funcionarios.find((f) => f.id === reg.funcionarioId);
    const funcionarioNome = func ? func.nome : "Servidor";
    const relacionados = encontrarRegistrosRelacionadosAtestado(reg, state.registros);
    const relatedIds = relacionados.map((r) => r.id);

    let tipoDescricao = "Ocorrência";
    if (reg.tipo === "falta") {
      if (reg.observacao?.toLowerCase().includes("tre") || reg.observacao?.toLowerCase().includes("eleitoral")) {
        tipoDescricao = "Folga / Convocação Eleitoral TRE";
      } else if (reg.abonada) {
        tipoDescricao = "Atestado Médico / Falta Abonada";
      } else if (reg.impactoBanco === false) {
        tipoDescricao = "Falta Assumida (Desconto em Folha)";
      } else {
        tipoDescricao = "Falta com Débito no Banco";
      }
    } else if (reg.tipo === "atraso") {
      tipoDescricao = `Atraso (${reg.minutos || 0} min)`;
    } else if (reg.tipo === "saida_antecipada") {
      tipoDescricao = `Saída Antecipada (${reg.minutos || 0} min)`;
    } else if (reg.tipo === "negociacao_credito") {
      tipoDescricao = "Compensação de Crédito";
    }

    setRegistroParaExcluir({
      registroId: reg.id,
      funcionarioNome,
      funcionarioId: reg.funcionarioId,
      dataBR: formatDateBR(reg.data),
      dataISO: reg.data,
      tipoDescricao,
      motivo: reg.observacao || "Sem observação",
      registrosRelacionadosIds: relatedIds,
      ehMultiDias: relatedIds.length > 1,
    });
    setApagarTodosDiasAtestado(relatedIds.length > 1);
  };

  // Prepara exclusão rápida do último lançamento realizado
  const handleDesfazerUltimoLancamento = () => {
    if (!ultimoLancamento || ultimoLancamento.ids.length === 0) return;
    const primReg = state.registros.find((r) => r.id === ultimoLancamento.ids[0]);
    const dataBR = primReg ? formatDateBR(primReg.data) : ultimoLancamento.dataBR;
    setRegistroParaExcluir({
      registroId: ultimoLancamento.ids[0],
      funcionarioNome: ultimoLancamento.funcionarioNome,
      funcionarioId: primReg?.funcionarioId || "",
      dataBR,
      dataISO: primReg?.data || getTodayISO(),
      tipoDescricao: ultimoLancamento.tipo,
      motivo: ultimoLancamento.motivo || "Lançamento recém-cadastrado",
      registrosRelacionadosIds: ultimoLancamento.ids,
      ehMultiDias: ultimoLancamento.ids.length > 1,
    });
    setApagarTodosDiasAtestado(ultimoLancamento.ids.length > 1);
  };

  // Efetiva a exclusão após confirmação no modal
  const handleConfirmarExclusao = async () => {
    if (!registroParaExcluir) return;
    setIsDeleting(true);
    try {
      if (registroParaExcluir.ehMultiDias && apagarTodosDiasAtestado && onExcluirRegistrosEmLote) {
        await onExcluirRegistrosEmLote(registroParaExcluir.registrosRelacionadosIds);
      } else if (onExcluirRegistro) {
        await onExcluirRegistro(registroParaExcluir.registroId);
      } else if (onExcluirRegistrosEmLote) {
        await onExcluirRegistrosEmLote([registroParaExcluir.registroId]);
      }
      onShowToast(
        "sucesso",
        `Lançamento de ${registroParaExcluir.tipoDescricao} apagado com sucesso!`
      );
      if (ultimoLancamento && ultimoLancamento.ids.includes(registroParaExcluir.registroId)) {
        setUltimoLancamento(null);
      }
      setRegistroParaExcluir(null);
    } catch (err) {
      console.error(err);
      onShowToast("erro", "Erro ao apagar o lançamento.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Registros ativos ordenados por data mais recente
  const registrosRecentes = useMemo(() => {
    const validos = state.registros.filter((r) => !r.excluidoEm);
    return [...validos].sort((a, b) => {
      const cmpData = b.data.localeCompare(a.data);
      if (cmpData !== 0) return cmpData;
      const timeA = a.criadoEm ? new Date(a.criadoEm).getTime() : 0;
      const timeB = b.criadoEm ? new Date(b.criadoEm).getTime() : 0;
      return timeB - timeA;
    });
  }, [state.registros]);

  // Registros filtrados pela busca e categorias
  const registrosFiltrados = useMemo(() => {
    return registrosRecentes.filter((r) => {
      const func = state.funcionarios.find((f) => f.id === r.funcionarioId);
      const nomeFunc = func?.nome.toLowerCase() || "";
      const obs = (r.observacao || "").toLowerCase();
      const subst = (r.substituto || "").toLowerCase();

      if (buscaHistorico.trim()) {
        const termo = buscaHistorico.toLowerCase();
        if (!nomeFunc.includes(termo) && !obs.includes(termo) && !subst.includes(termo)) {
          return false;
        }
      }

      if (filtroHistorico === "faltas") {
        return r.tipo === "falta" && !r.abonada;
      }
      if (filtroHistorico === "atestados") {
        return (
          r.tipo === "falta" &&
          r.abonada &&
          !obs.includes("tre") &&
          !obs.includes("eleitoral")
        );
      }
      if (filtroHistorico === "tre") {
        return obs.includes("tre") || obs.includes("eleitoral");
      }
      if (filtroHistorico === "atrasos") {
        return r.tipo === "atraso" || r.tipo === "saida_antecipada";
      }

      return true;
    });
  }, [registrosRecentes, state.funcionarios, buscaHistorico, filtroHistorico]);

  const funcionariosAtivos = state.funcionarios.filter((f) => f.ativo);

  return (
    <div id="tab-registrar-container" className="space-y-4 pb-20">
      {/* Banner de Confirmação do Último Lançamento com Ação Imediata de Desfazer/Apagar */}
      {ultimoLancamento && (
        <div
          id="banner-ultimo-lancamento"
          className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Check className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-emerald-950 dark:text-emerald-100 flex items-center gap-2">
                <span>Lançamento efetuado com sucesso!</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-200/70 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 font-bold">
                  {ultimoLancamento.tipo}
                </span>
              </p>
              <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90 mt-0.5">
                <strong>{ultimoLancamento.funcionarioNome}</strong> • {ultimoLancamento.dataBR}
                {ultimoLancamento.dias > 1 && ` (${ultimoLancamento.dias} dias)`}
                {ultimoLancamento.motivo && ` — "${ultimoLancamento.motivo}"`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              id="btn-desfazer-ultimo-lancamento"
              onClick={handleDesfazerUltimoLancamento}
              className="px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 bg-white dark:bg-[#1e221b] hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-rose-300 dark:border-rose-800/80 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="Apagar este lançamento se foi registrado por engano"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              <span>Desfazer / Apagar</span>
            </button>
            <button
              type="button"
              onClick={() => setUltimoLancamento(null)}
              className="p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-lg cursor-pointer"
              title="Fechar aviso"
              aria-label="Fechar aviso de confirmação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Seletor de Modo */}
      <div className="flex bg-[#f1f3ed] dark:bg-[#272d23] p-1 rounded-xl border border-[#e2e6dd] dark:border-[#333a2d]">
        <button
          id="btn-modo-ia"
          onClick={() => setModo("ia")}
          className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            modo === "ia"
              ? "bg-white dark:bg-[#1e221b] text-[#3d5028] dark:text-[#88b056] shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#3d5028] dark:text-[#88b056]" />
          Interpretação por Texto / Voz
        </button>
        <button
          id="btn-modo-manual"
          onClick={() => setModo("manual")}
          className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            modo === "manual"
              ? "bg-white dark:bg-[#1e221b] text-[#3d5028] dark:text-[#88b056] shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Formulário Manual
        </button>
      </div>

      {modo === "ia" ? (
        <div className="space-y-4">
          {/* Card Entrada de Texto Livre */}
          <div className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="input-texto-livre"
                className="text-xs font-bold uppercase tracking-wider text-[#3d5028] dark:text-[#88b056] flex items-center gap-1.5"
              >
                <Wand2 className="w-4 h-4" />
                Descreva o que aconteceu em linguagem natural
              </label>

              {/* Botão Microfone */}
              <button
                id="btn-mic-ditado"
                type="button"
                onClick={toggleListening}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-all ${
                  isListening
                    ? "bg-red-500 text-white border-red-600 animate-pulse"
                    : "bg-[#f8f9f6] dark:bg-[#262c22] text-[#3d5028] dark:text-[#88b056] border-[#ccd8bf] dark:border-[#425232] hover:bg-[#edf3e4]"
                }`}
                title={isListening ? "Parar ditado" : "Ditar pelo microfone"}
              >
                {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {isListening ? "Gravando..." : "Ditar"}
              </button>
            </div>

            <textarea
              ref={textareaRef}
              id="input-texto-livre"
              rows={3}
              value={textoLivre}
              onChange={(e) => setTextoLivre(e.target.value)}
              placeholder="Ex.: Ana chegou 20 minutos atrasada hoje. Carlos faltou ontem, atestado médico, 3 dias. Mariana compensou 60 minutos sábado."
              className="w-full text-sm p-3 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] focus:outline-none focus:ring-2 focus:ring-[#3d5028] dark:focus:ring-[#6c8849] text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 resize-none transition-all"
            />

            {/* Exemplos rápidos para 1-clique */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Exemplos:</span>
              <button
                type="button"
                onClick={() =>
                  handleUsarExemplo("Kelly de Souza Silva chegou 20 minutos atrasada hoje.")
                }
                className="text-[11px] px-2 py-0.5 rounded-md bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#a5cd72] hover:underline"
              >
                Kelly atrasou 20 min
              </button>
              <button
                type="button"
                onClick={() =>
                  handleUsarExemplo("Jader Guimarães faltou ontem, licença médica de 3 dias.")
                }
                className="text-[11px] px-2 py-0.5 rounded-md bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#a5cd72] hover:underline"
              >
                Jader licença 3 dias
              </button>
              <button
                type="button"
                onClick={() =>
                  handleUsarExemplo("Liliane Araujo compensou 120 minutos em conselho de classe.")
                }
                className="text-[11px] px-2 py-0.5 rounded-md bg-[#edf3e4] dark:bg-[#29341e] text-[#3d5028] dark:text-[#a5cd72] hover:underline"
              >
                Liliane compensou 2h
              </button>
              <button
                type="button"
                onClick={() =>
                  handleUsarExemplo("Maria Cristina ausência por convocação do TRE hoje, folga eleitoral.")
                }
                className="text-[11px] px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:underline border border-indigo-200 dark:border-indigo-800/60"
              >
                🗳️ Maria folga TRE
              </button>
            </div>

            <div className="flex justify-end pt-1">
              <button
                id="btn-interpretar-revisar"
                type="button"
                disabled={isInterpreting || !textoLivre.trim()}
                onClick={handleInterpretar}
                className="px-4 py-2.5 bg-[#3d5028] hover:bg-[#2f3e1f] dark:bg-[#6c8849] dark:hover:bg-[#7ea055] text-white font-semibold text-xs rounded-xl shadow-sm flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isInterpreting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Interpretando texto...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3.5 h-3.5" />
                    Interpretar e revisar
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Dúvida ou Alerta da IA se houver */}
          {duvidaIA && (
            <div
              id="alerta-duvida-ia"
              className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2"
            >
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Aviso de Interpretação:</strong> {duvidaIA}
              </div>
            </div>
          )}

          {/* Cards de Eventos Extraídos para Revisão */}
          {eventosRevisao.length > 0 && (
            <div id="revisao-eventos-container" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                  Eventos Extraídos ({eventosRevisao.length}) — Revise antes de salvar:
                </h2>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Nada é gravado sem sua confirmação
                </span>
              </div>

              {eventosRevisao.map((ev, index) => (
                <div
                  key={ev.tempId}
                  id={`card-revisao-${ev.tempId}`}
                  className="bg-white dark:bg-[#1e221b] p-4 rounded-2xl border border-[#ccd8bf] dark:border-[#3b4437] shadow-sm space-y-3 relative"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
                    <span className="text-xs font-bold text-[#3d5028] dark:text-[#88b056] font-mono">
                      #{index + 1} — {ev.nomeCitado}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoverEvento(ev.tempId)}
                      className="text-neutral-400 hover:text-red-600 p-1 rounded-md transition-colors"
                      title="Descartar este evento"
                      aria-label="Descartar evento"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Aviso de Match de Nome */}
                  {ev.avisoMatch && (
                    <div className="p-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] rounded-lg text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{ev.avisoMatch}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Seleção do Funcionário ou Criação */}
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                        Vincular ao Funcionário:
                      </label>
                      <select
                        value={ev.funcionarioId || ""}
                        onChange={(e) =>
                          handleAtualizarEvento(ev.tempId, {
                            funcionarioId: e.target.value || null,
                          })
                        }
                        className="w-full text-xs p-2 rounded-lg bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                      >
                        <option value="">➕ Criar novo funcionário...</option>
                        {funcionariosAtivos.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.nome} {f.cargo ? `(${f.cargo})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Se for novo funcionário, campo para ajustar nome e cargo */}
                    {ev.criarNovoFuncionario && (
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                          Nome do Novo Servidor:
                        </label>
                        <input
                          type="text"
                          value={ev.novoNome}
                          onChange={(e) =>
                            handleAtualizarEvento(ev.tempId, {
                              novoNome: e.target.value,
                            })
                          }
                          className="w-full text-xs p-2 rounded-lg bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                          placeholder="Nome completo"
                        />
                      </div>
                    )}

                    {/* Tipo do Registro */}
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                        Tipo de Ocorrência:
                      </label>
                      <select
                        value={ev.tipo}
                        onChange={(e) =>
                          handleAtualizarEvento(ev.tempId, {
                            tipo: e.target.value as TipoRegistro,
                          })
                        }
                        className="w-full text-xs p-2 rounded-lg bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                      >
                        <option value="atraso">Atraso na Entrada (-)</option>
                        <option value="saida_antecipada">Saída Antecipada (-)</option>
                        <option value="falta">Falta (dia inteiro)</option>
                        <option value="negociacao_credito">Compensação cumprida (+)</option>
                        <option value="negociacao_debito">Compensação a repor (-)</option>
                        <option value="ajuste">Ajuste Manual (+ / -)</option>
                      </select>
                    </div>

                    {/* Data */}
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                        Data de Início:
                      </label>
                      <input
                        type="date"
                        value={ev.data}
                        onChange={(e) =>
                          handleAtualizarEvento(ev.tempId, {
                            data: e.target.value,
                          })
                        }
                        className="w-full text-xs p-2 rounded-lg bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                      />
                    </div>

                    {/* Substituto (para faltas) */}
                    {ev.tipo === "falta" && (
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                          Possível Substituto:
                        </label>
                        <input
                          type="text"
                          value={ev.substituto || ""}
                          onChange={(e) =>
                            handleAtualizarEvento(ev.tempId, {
                              substituto: e.target.value,
                            })
                          }
                          placeholder="Nome do substituto"
                          className="w-full text-xs p-2 rounded-lg bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                        />
                      </div>
                    )}

                    {/* Minutos (se não for falta padrão) */}
                    {ev.tipo !== "falta" && (
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                          Minutos: {ev.minutos ? `(${formatMinutes(ev.minutos)})` : "(não informado)"}
                        </label>
                        <input
                          type="number"
                          value={ev.minutos ?? ""}
                          onChange={(e) =>
                            handleAtualizarEvento(ev.tempId, {
                              minutos: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          placeholder="Minutos (ex: 20, 60)"
                          className="w-full text-xs p-2 rounded-lg bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 font-mono"
                        />
                      </div>
                    )}

                    {/* Se tipo for falta: opção de abonada e dias */}
                    {ev.tipo === "falta" && (
                      <div className="space-y-2 col-span-1 sm:col-span-2 p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#e2e6dd] dark:border-[#333a2d]">
                        <div className="flex items-center gap-1.5 flex-wrap pb-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleAtualizarEvento(ev.tempId, {
                                abonada: true,
                                impactoBanco: false,
                                observacao: ev.observacao?.toLowerCase().includes("tre")
                                  ? ev.observacao
                                  : "TRE - Ausência Justificada (Folga Eleitoral)",
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors flex items-center gap-1 ${
                              ev.observacao?.toLowerCase().includes("tre") ||
                              ev.observacao?.toLowerCase().includes("eleitoral")
                                ? "bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700 shadow-2xs"
                                : "bg-white dark:bg-[#1e221b] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50"
                            }`}
                          >
                            🗳️ TRE (Ausência Justificada)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleAtualizarEvento(ev.tempId, {
                                abonada: true,
                                impactoBanco: false,
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors flex items-center gap-1 ${
                              ev.abonada &&
                              !ev.observacao?.toLowerCase().includes("tre") &&
                              !ev.observacao?.toLowerCase().includes("eleitoral")
                                ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 shadow-2xs"
                                : "bg-white dark:bg-[#1e221b] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50"
                            }`}
                          >
                            🏥 Atestado Médico
                          </button>
                        </div>

                        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ev.abonada === true}
                            onChange={(e) =>
                              handleAtualizarEvento(ev.tempId, {
                                abonada: e.target.checked,
                              })
                            }
                            className="rounded text-[#3d5028] focus:ring-[#3d5028]"
                          />
                          <span>Falta Abonada (atestado médico / licença legal / TRE)</span>
                        </label>

                        {ev.abonada && (
                          <div className="flex items-center gap-2 pt-1 text-xs">
                            <label className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
                              Duração (dias corridos):
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="90"
                              value={ev.duracaoDias}
                              onChange={(e) =>
                                handleAtualizarEvento(ev.tempId, {
                                  duracaoDias: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-16 p-1 text-xs text-center rounded border bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#3b4437] font-mono"
                            />
                            {ev.duracaoDias > 1 && (
                              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                                ↳ Será expandido automaticamente em {ev.duracaoDias} registros diários!
                              </span>
                            )}
                          </div>
                        )}

                        {!ev.abonada && (
                          <div className="flex flex-col gap-2 pt-1 border-t border-neutral-100 dark:border-neutral-800 mt-2">
                            <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-tight">Destino da Falta:</span>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleAtualizarEvento(ev.tempId, { impactoBanco: true })}
                                className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all border ${
                                  ev.impactoBanco !== false
                                    ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400"
                                    : "bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#3b4437] text-neutral-500"
                                }`}
                              >
                                Banco de Horas (Débito)
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAtualizarEvento(ev.tempId, { impactoBanco: false })}
                                className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all border ${
                                  ev.impactoBanco === false
                                    ? "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400"
                                    : "bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#3b4437] text-neutral-500"
                                }`}
                              >
                                Assumir Falta (Desconto)
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Observação */}
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                        Observação:
                      </label>
                      <input
                        type="text"
                        value={ev.observacao}
                        onChange={(e) =>
                          handleAtualizarEvento(ev.tempId, {
                            observacao: e.target.value,
                          })
                        }
                        placeholder="Motivo ou descrição"
                        className="w-full text-xs p-2 rounded-lg bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {/* Ação de confirmação geral */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setEventosRevisao([])}
                  className="px-3 py-2 text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 rounded-lg"
                >
                  Cancelar revisão
                </button>
                <button
                  id="btn-confirmar-todos-eventos"
                  type="button"
                  onClick={handleConfirmarTodosEventos}
                  className="px-5 py-2.5 bg-[#3d5028] hover:bg-[#2f3e1f] text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Salvar e Confirmar Todos os Eventos ({eventosRevisao.length})
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Formulário Manual */
        <form
          id="form-registro-manual"
          onSubmit={handleSalvarManual}
          className="bg-white dark:bg-[#1e221b] p-5 rounded-2xl border border-[#e2e6dd] dark:border-[#333a2d] shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-neutral-100 dark:border-neutral-800">
            <Clock className="w-4 h-4 text-[#3d5028] dark:text-[#88b056]" />
            <h2 className="text-sm font-bold font-serif text-neutral-800 dark:text-neutral-100">
              Lançamento Manual de Ocorrência
            </h2>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="manual-select-func"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
              >
                Servidor:
              </label>
              <select
                id="manual-select-func"
                value={manualFuncionarioId}
                onChange={(e) => setManualFuncionarioId(e.target.value)}
                required
                className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
              >
                {funcionariosAtivos.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome} {f.cargo ? `— ${f.cargo}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="manual-select-tipo"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Tipo:
                </label>
                <select
                  id="manual-select-tipo"
                  value={manualCategoriaAusencia === "tre" && manualTipo === "falta" ? "tre" : manualTipo}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "tre") {
                      setManualTipo("falta");
                      setManualCategoriaAusencia("tre");
                      setManualAbonada(true);
                      setManualImpactoBanco(false);
                      if (!manualObservacao) {
                        setManualObservacao("TRE - Ausência Justificada (Folga Eleitoral / Convocação)");
                      }
                    } else {
                      setManualTipo(val as TipoRegistro);
                      if (val === "falta") {
                        setManualCategoriaAusencia("atestado");
                        setManualAbonada(true);
                      }
                    }
                  }}
                  className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 font-medium"
                >
                  <option value="atraso">Atraso na Entrada (-)</option>
                  <option value="saida_antecipada">Saída Antecipada (-)</option>
                  <option value="falta">Falta / Ausência Comum</option>
                  <option value="tre">🗳️ TRE - Ausência Justificada</option>
                  <option value="negociacao_credito">Compensação cumprida (+)</option>
                  <option value="negociacao_debito">Compensação a repor (-)</option>
                  <option value="ajuste">Ajuste Manual</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="manual-input-data"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Data:
                </label>
                <input
                  id="manual-input-data"
                  type="date"
                  value={manualData}
                  onChange={(e) => setManualData(e.target.value)}
                  required
                  className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                />
              </div>
            </div>

            {manualTipo !== "falta" && (
              <div>
                <label
                  htmlFor="manual-input-minutos"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Minutos: {manualMinutos ? `(${formatMinutes(Number(manualMinutos))})` : ""}
                </label>
                <input
                  id="manual-input-minutos"
                  type="number"
                  min="1"
                  step="1"
                  value={manualMinutos}
                  onChange={(e) => setManualMinutos(e.target.value)}
                  placeholder="Ex.: 15, 30, 60"
                  className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100 font-mono"
                />
              </div>
            )}

            {manualTipo === "falta" && (
              <div className="p-3 bg-[#f8f9f6] dark:bg-[#161814] rounded-xl border border-[#ccd8bf] dark:border-[#3b4437] space-y-3">
                <div>
                  <span className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 uppercase tracking-tight mb-1.5">
                    Categoria da Ausência:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setManualCategoriaAusencia("tre");
                        setManualAbonada(true);
                        setManualImpactoBanco(false);
                        if (!manualObservacao || manualObservacao.includes("Atestado")) {
                          setManualObservacao("TRE - Ausência Justificada (Folga Eleitoral / Convocação)");
                        }
                      }}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 text-center ${
                        manualCategoriaAusencia === "tre"
                          ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 dark:border-indigo-500 text-indigo-800 dark:text-indigo-200 shadow-2xs"
                          : "bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#3b4437] text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50"
                      }`}
                    >
                      <span>🗳️</span>
                      <span>TRE (Justiça Eleitoral)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualCategoriaAusencia("atestado");
                        setManualAbonada(true);
                        setManualImpactoBanco(false);
                        if (manualObservacao.includes("TRE")) {
                          setManualObservacao("");
                        }
                      }}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 text-center ${
                        manualCategoriaAusencia !== "tre"
                          ? "bg-[#edf3e4] dark:bg-[#29341e] border-[#3d5028] dark:border-[#6c8849] text-[#2b391c] dark:text-[#c2df9e] shadow-2xs"
                          : "bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#3b4437] text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50"
                      }`}
                    >
                      <span>🏥</span>
                      <span>Atestado / Outra Falta</span>
                    </button>
                  </div>
                </div>

                {manualCategoriaAusencia === "tre" ? (
                  <div className="p-2.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/50 space-y-2 text-xs">
                    <div className="flex items-start gap-2">
                      <span className="text-base leading-none mt-0.5">🗳️</span>
                      <div className="text-[11px] leading-relaxed text-indigo-950 dark:text-indigo-200">
                        <strong>Ausência Justificada por Convocação do TRE:</strong> Dispensa legal nos termos do art. 98 da Lei Federal nº 9.504/97. 
                        <span className="font-semibold block mt-0.5 text-emerald-800 dark:text-emerald-300">
                          ✓ Falta Justificada / Abonada — sem débito no banco de horas.
                        </span>
                      </div>
                    </div>

                    <div className="pt-1 flex items-center gap-2">
                      <label className="text-[11px] font-semibold text-indigo-900 dark:text-indigo-200">
                        Dias de folga eleitoral:
                      </label>
                      <div className="flex gap-1.5">
                        {[1, 2, 4].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setManualDuracaoDias(d)}
                            className={`px-2.5 py-1 text-xs rounded-lg border transition-all ${
                              manualDuracaoDias === d
                                ? "bg-indigo-600 text-white border-indigo-600 font-bold shadow-2xs"
                                : "bg-white dark:bg-neutral-900 border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-50"
                            }`}
                          >
                            {d} {d === 1 ? "dia" : `${d} dias`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        id="manual-check-abonada"
                        type="checkbox"
                        checked={manualAbonada}
                        onChange={(e) => setManualAbonada(e.target.checked)}
                        className="rounded text-[#3d5028]"
                      />
                      <span>Falta Abonada (atestado médico / licença comprovada)</span>
                    </label>

                    {manualAbonada && (
                      <div className="space-y-1 pt-1">
                        <label
                          htmlFor="manual-input-duracao"
                          className="block text-[11px] font-medium text-neutral-600 dark:text-neutral-400"
                        >
                          Duração do Atestado (dias corridos):
                        </label>
                        <input
                          id="manual-input-duracao"
                          type="number"
                          min="1"
                          max="90"
                          value={manualDuracaoDias}
                          onChange={(e) => setManualDuracaoDias(Math.max(1, Number(e.target.value) || 1))}
                          className="w-24 p-2 text-xs rounded-lg border bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#3b4437] font-mono text-center"
                        />
                        {manualDuracaoDias > 1 && (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            O sistema irá expandir automaticamente em {manualDuracaoDias} registros de falta abonada, de {formatDateBR(manualData)} até {formatDateBR(addDaysUTC(manualData, manualDuracaoDias - 1))}.
                          </p>
                        )}
                      </div>
                    )}

                    {!manualAbonada && (
                      <div className="flex flex-col gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                        <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-tight">Destino desta Falta:</span>
                        <div className="flex gap-2">
                          <button
                            id="btn-banco-horas"
                            type="button"
                            onClick={() => setManualImpactoBanco(true)}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                              manualImpactoBanco
                                ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 shadow-xs"
                                : "bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#3b4437] text-neutral-500 hover:bg-neutral-50"
                            }`}
                          >
                            Banco de Horas
                          </button>
                          <button
                            id="btn-assumir-falta"
                            type="button"
                            onClick={() => setManualImpactoBanco(false)}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                              !manualImpactoBanco
                                ? "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 shadow-xs"
                                : "bg-white dark:bg-[#1e221b] border-[#ccd8bf] dark:border-[#3b4437] text-neutral-500 hover:bg-neutral-50"
                            }`}
                          >
                            Assumir Falta
                          </button>
                        </div>
                        <p className="text-[10px] text-neutral-500 leading-tight">
                          {manualImpactoBanco 
                            ? "A falta será descontada do banco de horas do servidor." 
                            : "O servidor aceita o desconto em folha; a falta NÃO afetará o banco de horas."}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="manual-input-observacao"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
              >
                Observação (opcional):
              </label>
              <input
                id="manual-input-observacao"
                type="text"
                value={manualObservacao}
                onChange={(e) => setManualObservacao(e.target.value)}
                placeholder="Ex.: Trânsito, Atestado médico, Compensação conselho"
                className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
              />
            </div>

            {manualTipo === "falta" && (
              <div>
                <label
                  htmlFor="manual-input-substituto"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Possível Substituto (opcional):
                </label>
                <input
                  id="manual-input-substituto"
                  type="text"
                  value={manualSubstituto}
                  onChange={(e) => setManualSubstituto(e.target.value)}
                  placeholder="Nome do substituto para esta falta"
                  className="w-full text-xs p-2.5 rounded-xl bg-[#f8f9f6] dark:bg-[#161814] border border-[#ccd8bf] dark:border-[#3b4437] text-neutral-800 dark:text-neutral-100"
                />
              </div>
            )}
          </div>

          <button
            id="btn-salvar-manual"
            type="submit"
            disabled={isSavingManual}
            className="w-full py-3 bg-[#3d5028] hover:bg-[#2f3e1f] text-white font-bold text-xs rounded-xl shadow-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {isSavingManual ? "Salvando..." : "Salvar Registro"}
          </button>
        </form>
      )}

      {/* ========================================================
          HISTÓRICO DE LANÇAMENTOS NO SISTEMA (CONSULTA E APAGAMENTO)
          ======================================================== */}
      <div
        id="secao-historico-recente-lancamentos"
        className="bg-white dark:bg-[#1e221b] p-4 sm:p-5 rounded-2xl border border-[#ccd8bf] dark:border-[#384433] shadow-xs space-y-4 mt-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#3d5028]/10 dark:bg-[#88b056]/20 text-[#3d5028] dark:text-[#88b056] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  Lançamentos Cadastrados (Faltas, Atestados e Ocorrências)
                </h3>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                  {registrosFiltrados.length} registro(s)
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Consulte qualquer falta ou atestado cadastrado e realize a exclusão/cancelamento quando necessário
              </p>
            </div>
          </div>
        </div>

        {/* Filtros por Categoria e Busca */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
            {[
              { id: "todos", label: "Todos", count: registrosRecentes.length },
              {
                id: "faltas",
                label: "Faltas",
                count: registrosRecentes.filter((r) => r.tipo === "falta" && !r.abonada).length,
              },
              {
                id: "atestados",
                label: "Atestados Médicos",
                count: registrosRecentes.filter(
                  (r) =>
                    r.tipo === "falta" &&
                    r.abonada &&
                    !r.observacao?.toLowerCase().includes("tre") &&
                    !r.observacao?.toLowerCase().includes("eleitoral")
                ).length,
              },
              {
                id: "tre",
                label: "TRE / Convocação",
                count: registrosRecentes.filter(
                  (r) =>
                    r.observacao?.toLowerCase().includes("tre") ||
                    r.observacao?.toLowerCase().includes("eleitoral")
                ).length,
              },
              {
                id: "atrasos",
                label: "Atrasos / Saídas",
                count: registrosRecentes.filter(
                  (r) => r.tipo === "atraso" || r.tipo === "saida_antecipada"
                ).length,
              },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltroHistorico(f.id as any)}
                className={`px-2.5 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  filtroHistorico === f.id
                    ? "bg-[#3d5028] dark:bg-[#88b056] text-white dark:text-[#181a15] shadow-xs"
                    : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70"
                }`}
              >
                <span>{f.label}</span>
                <span className="font-mono text-[10px] opacity-80">({f.count})</span>
              </button>
            ))}
          </div>

          <div className="relative min-w-[200px] sm:w-64">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={buscaHistorico}
              onChange={(e) => setBuscaHistorico(e.target.value)}
              placeholder="Buscar por servidor ou motivo..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-neutral-50 dark:bg-[#161814] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#3d5028]"
            />
            {buscaHistorico && (
              <button
                type="button"
                onClick={() => setBuscaHistorico("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Lista de Registros */}
        {registrosFiltrados.length === 0 ? (
          <div className="py-8 text-center bg-neutral-50 dark:bg-[#252b21]/50 rounded-xl border border-neutral-200/80 dark:border-neutral-800 space-y-1">
            <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Nenhum lançamento encontrado
            </p>
            <p className="text-[11px] text-neutral-500">
              {buscaHistorico ? "Tente alterar o termo de busca." : "Nenhum registro ativo para o filtro selecionado."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800 max-h-[520px] overflow-y-auto pr-1">
            {registrosFiltrados.slice(0, 60).map((reg) => {
              const func = state.funcionarios.find((f) => f.id === reg.funcionarioId);
              const nome = func?.nome || "Servidor não identificado";
              const cargo = func?.cargo || "Servidor";
              const turno = func?.turno || "Manhã";
              const isTre = reg.observacao?.toLowerCase().includes("tre") || reg.observacao?.toLowerCase().includes("eleitoral");
              const isAtestado = reg.tipo === "falta" && reg.abonada && !isTre;
              const isFaltaDebito = reg.tipo === "falta" && !reg.abonada && reg.impactoBanco !== false;
              const isFaltaAssumida = reg.tipo === "falta" && !reg.abonada && reg.impactoBanco === false;

              return (
                <div
                  key={reg.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/60 dark:hover:bg-[#252b21]/40 px-2 rounded-xl transition-colors"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-xs text-neutral-900 dark:text-neutral-100 bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded-md">
                        {formatDateBR(reg.data)}
                      </span>
                      <h4 className="font-bold text-xs text-neutral-900 dark:text-neutral-100 truncate">
                        {nome}
                      </h4>

                      {/* Badge do Tipo */}
                      {isAtestado ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 flex items-center gap-1">
                          <Stethoscope className="w-3 h-3" />
                          Atestado Médico (Abonada)
                        </span>
                      ) : isTre ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                          🗳️ TRE / Convocação Eleitoral
                        </span>
                      ) : isFaltaDebito ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Falta (Débito no Banco)
                        </span>
                      ) : isFaltaAssumida ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          📄 Falta Assumida (Desconto em Folha)
                        </span>
                      ) : reg.tipo === "atraso" ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Atraso ({reg.minutos || 0} min)
                        </span>
                      ) : reg.tipo === "saida_antecipada" ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300">
                          Saída Antecipada ({reg.minutos || 0} min)
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300">
                          {reg.tipo}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 flex-wrap">
                      <span>{cargo}</span>
                      <span>•</span>
                      <span>Turno {turno}</span>
                      {reg.substituto && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            Substituto: {reg.substituto}
                          </span>
                        </>
                      )}
                      {reg.origem && (
                        <>
                          <span>•</span>
                          <span className="opacity-70 font-mono text-[10px]">
                            {reg.origem === "voz" ? "🎙️ Voz" : reg.origem === "texto" ? "✨ IA" : "📝 Manual"}
                          </span>
                        </>
                      )}
                    </div>

                    {reg.observacao && (
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-300 italic truncate max-w-xl">
                        "{reg.observacao}"
                      </p>
                    )}
                  </div>

                  {/* Ação de Apagar com Destaque Seguro */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      id={`btn-apagar-registro-${reg.id}`}
                      onClick={() => handleAbrirExclusaoRegistro(reg)}
                      className="py-1.5 px-3 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-xl border border-rose-200 dark:border-rose-900/50 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                      title="Apagar este lançamento de falta, atestado ou atraso"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Apagar Lançamento</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal de Confirmação para Apagar Falta / Atestado */}
      {registroParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#1e221b] text-neutral-800 dark:text-neutral-100 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-neutral-200 dark:border-neutral-700 relative animate-in zoom-in-95 space-y-4">
            <button
              onClick={() => setRegistroParaExcluir(null)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-xl cursor-pointer"
              aria-label="Fechar modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-3">
              <div className="p-2.5 sm:p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold font-serif leading-snug">
                  Apagar {registroParaExcluir.tipoDescricao}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 mt-0.5">
                  Deseja realmente cancelar este lançamento de <strong>{registroParaExcluir.funcionarioNome}</strong>?
                </p>
              </div>
            </div>

            <div className="p-3 bg-neutral-50 dark:bg-[#252b21] rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs space-y-1.5">
              <p>
                <strong>Data de Referência:</strong> {registroParaExcluir.dataBR}
              </p>
              <p>
                <strong>Motivo / Observação:</strong> {registroParaExcluir.motivo || "Sem observação"}
              </p>
              <p className="text-[11px] text-neutral-500">
                💡 O banco de horas e o registro de frequência do servidor serão recalculados imediatamente.
              </p>
            </div>

            {registroParaExcluir.ehMultiDias && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800 text-xs space-y-2">
                <span className="font-bold text-amber-900 dark:text-amber-200 block">
                  Atestado com múltiplos dias detectado:
                </span>
                <p className="text-amber-800 dark:text-amber-300">
                  Este lançamento faz parte de um período com {registroParaExcluir.registrosRelacionadosIds.length} dias cadastrados.
                </p>
                <div className="space-y-1 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name="escopoExclusao"
                      checked={apagarTodosDiasAtestado}
                      onChange={() => setApagarTodosDiasAtestado(true)}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span>Apagar todo o período deste atestado ({registroParaExcluir.registrosRelacionadosIds.length} dias)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name="escopoExclusao"
                      checked={!apagarTodosDiasAtestado}
                      onChange={() => setApagarTodosDiasAtestado(false)}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span>Apagar apenas o registro deste dia ({registroParaExcluir.dataBR})</span>
                  </label>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setRegistroParaExcluir(null)}
                className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmarExclusao}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? "Apagando..." : "Sim, Apagar Lançamento"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
