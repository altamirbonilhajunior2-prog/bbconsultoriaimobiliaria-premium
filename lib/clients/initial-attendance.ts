export const initialAttendanceNote = "Mandei msg inicial, aguardando retorno.";
export const initialAttendancePrefix = `Conversa\n\n${initialAttendanceNote}\n\nMensagem inicial pelo WhatsApp (envio confirmado pelo consultor):\n`;

export function parseInitialAttendance(form: FormData) {
  if (form.get("confirmed") !== "yes") throw new Error("Confirme o envio da mensagem pelo WhatsApp.");
  const value = form.get("message");
  if (typeof value !== "string" || !value.trim() || value.length > 5000) {
    throw new Error("Confira a mensagem enviada, com até 5.000 caracteres.");
  }
  return value.trim();
}
