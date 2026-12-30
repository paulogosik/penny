import type { Message } from "grammy/types";

export function horarioDeEnvio(mensagem: Message): string {
  return new Date(mensagem.date * 1000).toISOString();
}
