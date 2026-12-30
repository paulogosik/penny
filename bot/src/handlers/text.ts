import type { Context } from "grammy";
import { formatarResposta, mensagens } from "../messages.js";
import { enviarMensagem } from "../services/api.js";
import { responderErro } from "./errors.js";
import { horarioDeEnvio } from "./sentAt.js";

const TAMANHO_MAXIMO_TEXTO = 1000;

export async function handleText(ctx: Context): Promise<void> {
  const mensagem = ctx.message;
  const texto = mensagem?.text?.trim();
  const from = ctx.from;
  if (!mensagem || !texto || !from) return;

  if (texto.startsWith("/")) {
    await ctx.reply(mensagens.semComandos);
    return;
  }
  if (texto.length > TAMANHO_MAXIMO_TEXTO) {
    await ctx.reply(mensagens.mensagemLonga);
    return;
  }

  await ctx.replyWithChatAction("typing");
  try {
    const resposta = await enviarMensagem(from.id, texto, horarioDeEnvio(mensagem));
    await ctx.reply(formatarResposta(resposta));
  } catch (err) {
    await responderErro(ctx, err);
  }
}
