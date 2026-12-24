import type { MessageRow } from './messageApi';

export function mergeMessages(previous: MessageRow[], incoming: MessageRow[]): MessageRow[] {
  const messages = new Map(previous.map(message => [message.id, message]));
  for (const message of incoming) messages.set(message.id, message);
  return [...messages.values()].sort((a, b) => {
    if (a.created_at < b.created_at) return -1;
    if (a.created_at > b.created_at) return 1;
    return a.id.localeCompare(b.id);
  });
}
