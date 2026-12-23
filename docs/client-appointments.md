# Agendamentos de atendimento

Na ficha do cliente, a seção Atendimentos reúne Registrar atendimento (histórico) e Agendar atendimento (data futura, horário de Brasília, observações opcionais).

- O agendamento aparece na linha do tempo e na agenda pendente. Não altera a etapa do lead e não envia mensagens.
- `/admin` e `/admin/clientes` exibem os próximos cinco pendentes, com totais de hoje e atrasados. `/admin/agenda` mostra todos os pendentes.
- Os painéis visíveis atualizam a cada minuto e ao retornar à aba. Este recurso é um lembrete dentro do CRM, não uma notificação push ou mensagem de WhatsApp.
- Concluir exige um resumo. Cancelar pede confirmação e permite motivo. Ambas as ações preservam o agendamento original na linha do tempo e registram a data da baixa.
- Administradores acessam toda a agenda; corretores acessam somente clientes da própria carteira. A restrição também é aplicada nas ações do servidor.
- Um cliente não pode receber dois agendamentos no mesmo instante. A baixa só é permitida de PENDENTE para REALIZADO ou CANCELADO.

## Publicação

Aplicar a migration aditiva `20261223193000_client_appointments` antes de publicar o código. Não altera tabelas ou registros de clientes, leads, atendimentos, visitas ou propostas existentes. A chave do cliente usa a mesma política de exclusão definitiva do restante do histórico.

Se a migration tiver sido aplicada pelo integrador de banco, registrar sua aplicação com `prisma migrate resolve --applied 20261223193000_client_appointments` antes de executar futuros deploys de migrations.

Validação: testes em `lib/clients/appointments.test.ts`, regressão de `attendance.test.ts`, TypeScript e lint. A migration foi testada em uma branch isolada do banco, incluindo conversão do fuso, bloqueio de duplicidade, baixa única e preservação dos eventos antigos.

A conferência visual depende do acesso ao navegador. Não há testes de envio de WhatsApp, porque o fluxo não deve enviar mensagens.
