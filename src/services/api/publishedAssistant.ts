import type { AssistantAnswer, AssistantAskRequest } from '@/types/domain';

/** Fail closed until the assistant can use published research rather than sample records. */
export async function askAssistant(_request: AssistantAskRequest): Promise<AssistantAnswer> {
  throw new Error('The assistant is not connected to published research yet. Please browse published services instead.');
}
