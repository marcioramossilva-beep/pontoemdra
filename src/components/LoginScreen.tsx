import React, { useState } from "react";
import { 
  Lock, 
  ShieldCheck, 
  KeyRound, 
  Eye, 
  EyeOff, 
  AlertCircle, 
  Sparkles,
  School
} from "lucide-react";
import { 
  ADMIN_EMAIL, 
  ADMIN_NAME, 
  signInWithGoogleAdmin, 
  verifyMasterPassword 
} from "../lib/auth";
import { AuthSession } from "../types";

interface LoginScreenProps {
  configuredPasswordHash?: string;
  onLoginSuccess: (session: AuthSession) => void;
  isDarkMode?: boolean;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  configuredPasswordHash,
  onLoginSuccess,
}) => {
  const [senhaInput, setSenhaInput] = useState<string>("");
  const [mostrarSenha, setMostrarSenha] = useState<boolean>(false);
  const [lembrarDispositivo, setLembrarDispositivo] = useState<boolean>(true);
  const [carregandoGoogle, setCarregandoGoogle] = useState<boolean>(false);
  const [carregandoSenha, setCarregandoSenha] = useState<boolean>(false);
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);

  const handleLoginGoogle = async () => {
    setMensagemErro(null);
    setCarregandoGoogle(true);
    try {
      const session = await signInWithGoogleAdmin(lembrarDispositivo);
      onLoginSuccess(session);
    } catch (err: any) {
      setMensagemErro(err.message || "Falha ao autenticar com a conta Google.");
    } finally {
      setCarregandoGoogle(false);
    }
  };

  const handleLoginSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensagemErro(null);

    if (!senhaInput.trim()) {
      setMensagemErro("Por favor, informe a Senha Master da Direção.");
      return;
    }

    setCarregandoSenha(true);
    try {
      const session = await verifyMasterPassword(
        senhaInput,
        configuredPasswordHash,
        lembrarDispositivo
      );
      onLoginSuccess(session);
    } catch (err: any) {
      setMensagemErro(err.message || "Senha incorreta. Tente novamente.");
    } finally {
      setCarregandoSenha(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9f6] dark:bg-[#121411] text-[#242921] dark:text-[#eaece8] flex flex-col justify-center items-center px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        {/* Cabeçalho Institucional */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#165131] text-white shadow-md mb-1">
            <School className="w-7 h-7 text-[#88b056]" />
          </div>
          <h1 className="text-2xl font-serif font-bold tracking-tight text-[#165131] dark:text-[#7ad48f]">
            Ponto da EMDRA
          </h1>
          <p className="text-xs text-[#646d5f] dark:text-[#9aa494]">
            Escola Municipal Deputado Renato Azeredo • 1986–2026
          </p>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-[#1a2f20] border border-emerald-200 dark:border-[#2f5c3a] text-emerald-800 dark:text-emerald-300 text-[11px] font-medium mt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Sistema com Controle de Acesso Restrito</span>
          </div>
        </div>

        {/* Card Principal de Autenticação */}
        <div className="bg-white dark:bg-[#1a1d18] border border-[#e2e6dd] dark:border-[#2d3329] rounded-2xl p-6 shadow-sm space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#1e221b] dark:text-[#f0f2ee] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#165131] dark:text-[#7ad48f]" />
              Identificação do Gestor
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              O acesso aos registros, espelhos e banco de horas é exclusivo do administrador{" "}
              <strong className="text-neutral-700 dark:text-neutral-200 font-semibold">{ADMIN_NAME}</strong>{" "}
              (<span className="font-mono text-[11px]">{ADMIN_EMAIL}</span>).
            </p>
          </div>

          {/* Mensagem de Erro (se houver) */}
          {mensagemErro && (
            <div
              id="alerta-erro-login"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5 animate-fadeIn"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              <div className="leading-snug">{mensagemErro}</div>
            </div>
          )}

          {/* Opção 1: Login com Google */}
          <div className="space-y-2">
            <button
              id="btn-login-google"
              type="button"
              disabled={carregandoGoogle || carregandoSenha}
              onClick={handleLoginGoogle}
              className="w-full py-2.5 px-4 bg-white dark:bg-[#232720] hover:bg-neutral-50 dark:hover:bg-[#2b3027] text-neutral-700 dark:text-neutral-200 border border-neutral-300 dark:border-neutral-700 rounded-xl font-medium text-xs flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
            >
              {carregandoGoogle ? (
                <div className="w-4 h-4 border-2 border-[#165131] border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
              )}
              <span>{carregandoGoogle ? "Autenticando..." : "Entrar com Google"}</span>
            </button>
            <div className="text-[10px] text-center text-neutral-400 dark:text-neutral-500">
              Permitido apenas para {ADMIN_EMAIL}
            </div>
          </div>

          {/* Divisor */}
          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800"></div>
            <span className="flex-shrink mx-3 text-[10px] uppercase font-semibold tracking-wider text-neutral-400 dark:text-neutral-500">
              ou use a senha master
            </span>
            <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800"></div>
          </div>

          {/* Opção 2: Senha Master da Direção */}
          <form onSubmit={handleLoginSenha} className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="input-senha-master"
                className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#165131] dark:text-[#7ad48f]" />
                <span>Senha Master da Direção</span>
              </label>

              <div className="relative">
                <input
                  id="input-senha-master"
                  type={mostrarSenha ? "text" : "password"}
                  value={senhaInput}
                  onChange={(e) => setSenhaInput(e.target.value)}
                  placeholder="Digite a Senha Master..."
                  autoComplete="current-password"
                  className="w-full pl-3 pr-10 py-2.5 bg-neutral-50 dark:bg-[#232720] border border-neutral-300 dark:border-neutral-700 rounded-xl text-xs text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#165131]/30 focus:border-[#165131] transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1 cursor-pointer"
                  title={mostrarSenha ? "Ocultar senha" : "Exibir senha"}
                >
                  {mostrarSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Checkbox Lembrar Dispositivo */}
            <label className="flex items-center gap-2 cursor-pointer select-none py-1">
              <input
                id="check-lembrar-acesso"
                type="checkbox"
                checked={lembrarDispositivo}
                onChange={(e) => setLembrarDispositivo(e.target.checked)}
                className="w-3.5 h-3.5 rounded text-[#165131] focus:ring-[#165131] border-neutral-300 dark:border-neutral-700 dark:bg-[#232720]"
              />
              <span className="text-xs text-neutral-600 dark:text-neutral-400">
                Lembrar meu acesso neste dispositivo
              </span>
            </label>

            {/* Botão Entrar com Senha */}
            <button
              id="btn-entrar-senha-master"
              type="submit"
              disabled={carregandoSenha || carregandoGoogle}
              className="w-full py-2.5 px-4 bg-[#165131] hover:bg-[#124228] text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm disabled:opacity-50"
            >
              {carregandoSenha ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#88b056]" />
              )}
              <span>{carregandoSenha ? "Verificando Senha..." : "Acessar Sistema"}</span>
            </button>
          </form>

          {/* Dica de Segurança */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-neutral-500 dark:text-neutral-400 space-y-1 leading-normal">
            <div className="flex items-center gap-1.5 font-medium text-[#165131] dark:text-[#7ad48f]">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>Dica de Segurança:</span>
            </div>
            <p>
              Você pode alterar a Senha Master a qualquer momento na aba <strong>Configurações</strong> após realizar o login.
            </p>
          </div>
        </div>

        {/* Rodapé Informativo */}
        <p className="text-center text-[10px] text-neutral-400 dark:text-neutral-500">
          Proteção de Dados Escolares EMDRA • Belo Horizonte / MG
        </p>
      </div>
    </div>
  );
};
