export interface WhatsAppSendResult {
  ok: boolean;
  provider: 'evolution' | 'meta_cloud' | 'simulado';
  messageId?: string;
  erro?: string;
}

export interface WhatsAppProvider {
  enviarMensagem(destinoE164: string, texto: string): Promise<WhatsAppSendResult>;
}

class EvolutionWhatsAppProvider implements WhatsAppProvider {
  async enviarMensagem(destinoE164: string, texto: string): Promise<WhatsAppSendResult> {
    const baseUrl = process.env.EVOLUTION_API_URL;
    const apiKey = process.env.EVOLUTION_API_KEY;
    const instance = process.env.EVOLUTION_INSTANCE_NAME;

    if (!baseUrl || !apiKey || !instance) {
      return {
        ok: true,
        provider: 'simulado',
        messageId: `sim-${Date.now()}`,
      };
    }

    try {
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}/message/sendText/${instance}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: apiKey,
        },
        body: JSON.stringify({
          number: destinoE164,
          text: texto,
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        return { ok: false, provider: 'evolution', erro: `HTTP ${res.status}` };
      }

      const data = (await res.json()) as { key?: { id?: string } };
      return { ok: true, provider: 'evolution', messageId: data.key?.id };
    } catch (err) {
      return { ok: false, provider: 'evolution', erro: (err as Error).message };
    }
  }
}

class MetaCloudWhatsAppProvider implements WhatsAppProvider {
  async enviarMensagem(destinoE164: string, texto: string): Promise<WhatsAppSendResult> {
    const token = process.env.META_WHATSAPP_TOKEN;
    const phoneNumberId = process.env.META_WHATSAPP_PHONE_NUMBER_ID;

    if (!token || !phoneNumberId) {
      return {
        ok: true,
        provider: 'simulado',
        messageId: `sim-${Date.now()}`,
      };
    }

    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: destinoE164,
          type: 'text',
          text: { body: texto },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        return { ok: false, provider: 'meta_cloud', erro: `HTTP ${res.status}` };
      }

      const data = (await res.json()) as { messages?: Array<{ id?: string }> };
      return { ok: true, provider: 'meta_cloud', messageId: data.messages?.[0]?.id };
    } catch (err) {
      return { ok: false, provider: 'meta_cloud', erro: (err as Error).message };
    }
  }
}

export function getWhatsAppProvider(): WhatsAppProvider {
  const mode = (process.env.WHATSAPP_PROVIDER || 'evolution').toLowerCase();
  if (mode === 'meta_cloud') {
    return new MetaCloudWhatsAppProvider();
  }
  return new EvolutionWhatsAppProvider();
}