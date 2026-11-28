import React, { useState } from "react";
import { 
  Lock, 
  ShieldCheck, 
  AlertCircle, 
  Sparkles,
  School,
  MailCheck,
  CheckCircle2,
  ExternalLink
} from "lucide-react";
import { 
  ADMIN_EMAIL, 
  ADMIN_NAME, 
  signInWithGoogleAdmin 
} from "../lib/auth";
import { AuthSession } from "../types";

interface LoginScreenProps {
  configuredPasswordHash?: string;
  onLoginSuccess: (session: AuthSession) => void;
  isDarkMode?: boolean;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
}) => {
  const [lembrarDispositivo, setLembrarDispositivo] = useState<boolean>(true);
  const [carregandoGmail, setCarregandoGmail] = useState<boolean>(false);
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);

  const handleLoginGmail = async () => {
    setMensagemErro(null);
    setCarregandoGmail(true);
    try {
      const session = await signInWithGoogleAdmin(lembrarDispositivo);
      onLoginSuccess(session);
    } catch (err: any) {
      setMensagemErro(err.message || "Falha ao autenticar com a conta Gmail.");
    } finally {
      setCarregandoGmail(false);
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
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-[#1a2f20] border border-emerald-200 dark:border-[#2f5c3a] text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold mt-1">
            <MailCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Acesso Exclusivo via Gmail (@gmail.com)</span>
          </div>
        </div>

        {/* Card Principal de Autenticação */}
        <div className="bg-white dark:bg-[#1a1d18] border border-[#e2e6dd] dark:border-[#2d3329] rounded-2xl p-6 shadow-sm space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#1e221b] dark:text-[#f0f2ee] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#165131] dark:text-[#7ad48f]" />
              Identificação Institucional
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Para maior segurança e integridade das folhas e do banco de horas, o acesso é restrito e autenticado exclusivamente via <strong>Gmail</strong>.
            </p>
          </div>

          {/* Mensagem de Erro (se houver) */}
          {mensagemErro && (
            <div
              id="alerta-erro-login"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5 animate-fadeIn"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              <div className="leading-snug space-y-1">
                <span className="font-semibold block">Não foi possível acessar:</span>
                <span>{mensagemErro}</span>
              </div>
            </div>
          )}

          {/* Regras e Detalhes de Acesso */}
          <div className="p-3 bg-[#f8f9f6] dark:bg-[#232720] rounded-xl border border-neutral-200/80 dark:border-neutral-800 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[#165131] dark:text-[#7ad48f]">
              <ShieldCheck className="w-4 h-4" />
              <span>Diretrizes de Segurança:</span>
            </div>
            <ul className="space-y-1.5 text-[11px] text-neutral-600 dark:text-neutral-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Permitido somente para contas com terminação <strong>@gmail.com</strong>.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Gestor institucional principal: <strong className="font-mono">{ADMIN_EMAIL}</strong> ({ADMIN_NAME}).</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Autenticação OAuth 2.0 segura fornecida pelo Google.</span>
              </li>
            </ul>
          </div>

          {/* Opção Única de Acesso: Login com Gmail */}
          <div className="space-y-3 pt-1">
            {/* Checkbox Lembrar Dispositivo */}
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                id="check-lembrar-acesso"
                type="checkbox"
                checked={lembrarDispositivo}
                onChange={(e) => setLembrarDispositivo(e.target.checked)}
                className="w-3.5 h-3.5 rounded text-[#165131] focus:ring-[#165131] border-neutral-300 dark:border-neutral-700 dark:bg-[#232720]"
              />
              <span className="text-xs text-neutral-600 dark:text-neutral-400">
                Manter meu acesso salvo neste dispositivo
              </span>
            </label>

            <button
              id="btn-login-google"
              type="button"
              disabled={carregandoGmail}
              onClick={handleLoginGmail}
              className="w-full py-3 px-4 bg-white hover:bg-neutral-50 dark:bg-[#232720] dark:hover:bg-[#2a2f26] text-neutral-800 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-xl font-bold text-xs flex items-center justify-center gap-3 transition-all cursor-pointer shadow-sm hover:shadow active:scale-[0.99] disabled:opacity-50"
            >
              {carregandoGmail ? (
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
              <span>{carregandoGmail ? "Conectando ao Gmail..." : "Entrar com Gmail"}</span>
            </button>

            <div className="text-[11px] text-center text-neutral-400 dark:text-neutral-500 flex items-center justify-center gap-1">
              <MailCheck className="w-3 h-3 text-[#165131] dark:text-[#7ad48f]" />
              <span>Acesso restrito exclusivamente a endereços @gmail.com</span>
            </div>
          </div>

          {/* Dica de Segurança */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-neutral-500 dark:text-neutral-400 space-y-1 leading-normal">
            <div className="flex items-center gap-1.5 font-medium text-[#165131] dark:text-[#7ad48f]">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>Política Institucional:</span>
            </div>
            <p>
              Por determinação de segurança da escola, o acesso por senha comum está desativado. O sistema aceita unicamente a validação oficial via Google/Gmail.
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
