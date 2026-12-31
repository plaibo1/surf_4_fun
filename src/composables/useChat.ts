import { ref, type Ref } from 'vue'
import type { Socket } from 'socket.io-client'
import limits from '../../server/chatLimits.json'

export interface ChatAttachment {
  id: string
  name: string
  size: number
  type: string
  expired?: boolean
}

export interface ChatMessage {
  id: string
  text: string
  senderId: string
  senderName: string
  timestamp: number
  attachment?: ChatAttachment
}

type SendResult = { ok: true } | {
  ok: false
  error: 'too-large' | 'unsupported' | 'invalid' | 'rate-limited' | 'not-connected' | 'unavailable'
}
type AttachmentResult = { ok: true; data: ArrayBuffer } | { ok: false; error: 'unavailable' | 'not-connected' }

export type SendMessage = (text: string, file?: File) => Promise<SendResult>
export type GetAttachment = (id: string) => Promise<AttachmentResult>

export function useChat(socket: Ref<Socket | null>, roomId: Ref<string>) {
  const messages = ref<ChatMessage[]>([])

  function setupChatListeners(client: Socket) {
    client.on('new-message', (message: ChatMessage) => {
      if (client !== socket.value) return
      messages.value.push(message)
      if (messages.value.length > limits.maxMessages) messages.value.shift()
    })
    client.on('attachment-expired', (id: string) => {
      if (client !== socket.value) return
      const file = messages.value.find(message => message.attachment?.id === id)?.attachment
      if (file) file.expired = true
    })
  }

  const sendMessage: SendMessage = async (text, file) => {
    const client = socket.value
    if (!client?.connected) return { ok: false, error: 'not-connected' }
    const room = roomId.value
    if (!file) {
      // Text messages also work with signaling servers that predate upload acknowledgements.
      client.emit('send-message', { roomId: room, text })
      return { ok: true }
    }
    try {
      const upload = { name: file.name, data: await file.arrayBuffer() }
      if (!client.connected || client !== socket.value || room !== roomId.value) return { ok: false, error: 'not-connected' }
      return await client.timeout(30_000).emitWithAck('send-message', { roomId: room, text, file: upload })
    } catch {
      return { ok: false, error: 'unavailable' }
    }
  }

  const getAttachment: GetAttachment = async (id) => {
    const client = socket.value
    if (!client?.connected) return { ok: false, error: 'not-connected' }
    try {
      return await client.timeout(30_000).emitWithAck('get-attachment', id)
    } catch {
      return { ok: false, error: 'not-connected' }
    }
  }

  function clearMessages() {
    messages.value = []
  }

  function setMessages(msgs: ChatMessage[]) {
    messages.value = msgs
  }

  return { messages, setupChatListeners, sendMessage, getAttachment, clearMessages, setMessages }
}
