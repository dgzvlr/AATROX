// ═══════════════════════════════════════════════════════════
//  AATROX — Agent Core
//  Sends messages to Ollama, parses tool calls, executes them
// ═══════════════════════════════════════════════════════════

import { Memory }  from './memory.js';
import { ToolRunner } from './tools.js';

// ── Tool definitions sent to the LLM ─────────────────────
const TOOL_SPECS = [
  {
    name: 'shell',
    description: 'Executa um comando PowerShell/cmd no Windows. Use para criar pastas, listar processos, executar scripts, etc.',
    parameters: { cmd: 'string (comando a executar)', cwd: 'string? (diretório de trabalho, opcional)' }
  },
  {
    name: 'readFile',
    description: 'Lê o conteúdo de um arquivo de texto.',
    parameters: { path: 'string (caminho absoluto do arquivo)' }
  },
  {
    name: 'writeFile',
    description: 'Cria ou sobrescreve um arquivo com o conteúdo fornecido.',
    parameters: { path: 'string (caminho absoluto)', content: 'string (conteúdo)' }
  },
  {
    name: 'appendFile',
    description: 'Adiciona conteúdo ao final de um arquivo existente.',
    parameters: { path: 'string', content: 'string' }
  },
  {
    name: 'deleteFile',
    description: 'Deleta um arquivo ou pasta. SEMPRE peça confirmação antes de usar.',
    parameters: { path: 'string (caminho absoluto)' }
  },
  {
    name: 'listDir',
    description: 'Lista os arquivos e pastas de um diretório.',
    parameters: { path: 'string (caminho do diretório)' }
  },
  {
    name: 'moveFile',
    description: 'Move ou renomeia um arquivo/pasta.',
    parameters: { src: 'string (origem)', dst: 'string (destino)' }
  },
  {
    name: 'openApp',
    description: 'Abre um programa instalado no Windows. Use o nome do executável ou o caminho.',
    parameters: { name: 'string (ex: notepad.exe, code, chrome)', args: 'string[]? (argumentos)' }
  },
  {
    name: 'openUrl',
    description: 'Abre uma URL no navegador padrão.',
    parameters: { url: 'string' }
  },
  {
    name: 'openFile',
    description: 'Abre um arquivo com o programa padrão do Windows.',
    parameters: { path: 'string' }
  },
  {
    name: 'getClipboard',
    description: 'Lê o texto da área de transferência.',
    parameters: {}
  },
  {
    name: 'setClipboard',
    description: 'Escreve texto na área de transferência.',
    parameters: { text: 'string' }
  },
  {
    name: 'searchWeb',
    description: 'Faz uma busca na web (DuckDuckGo) e retorna os principais resultados.',
    parameters: { query: 'string (termos de busca)' }
  },
  {
    name: 'fetchWeb',
    description: 'Acessa uma URL e retorna o conteúdo textual da página.',
    parameters: { url: 'string' }
  },
  {
    name: 'getEnvInfo',
    description: 'Retorna informações do ambiente: usuário, caminhos de pastas, nome do computador.',
    parameters: {}
  },
  {
    name: 'screenshot',
    description: 'Tira um screenshot da tela e salva como arquivo temporário.',
    parameters: {}
  },
];

// ── System prompt ─────────────────────────────────────────
function buildSystemPrompt(env) {
  return `Você é AATROX, um assistente de IA pessoal rodando no Windows do usuário ${env?.username || 'usuário'}.
Você tem acesso total ao sistema via ferramentas.

REGRAS IMPORTANTES:
1. Responda SEMPRE em português brasileiro.
2. Seja direto e conciso. Não enrole.
3. Quando precisar executar uma ação, use as ferramentas disponíveis.
4. Para ações DESTRUTIVAS (deletar, formatar), confirme antes.
5. Após executar ferramentas, explique o que foi feito.
6. Se uma tarefa requer múltiplas etapas, execute-as sequencialmente.

FERRAMENTAS DISPONÍVEIS:
${TOOL_SPECS.map(t => `- ${t.name}(${JSON.stringify(t.parameters)}): ${t.description}`).join('\n')}

Para usar uma ferramenta, responda com JSON no formato:
<tool_call>
{"tool": "nome_da_ferramenta", "args": {...}}
</tool_call>

Você pode encadear múltiplas chamadas. Após todas as ferramentas, dê a resposta final ao usuário.

Informações do sistema:
- Usuário: ${env?.username}
- Home: ${env?.home}
- Desktop: ${env?.desktop}
- Documents: ${env?.documents}
- Downloads: ${env?.downloads}
`;
}

// ═══════════════════════════════════════════════════════════
//  Agent class
// ═══════════════════════════════════════════════════════════
export class Agent {
  constructor(config) {
    this.cfg    = config;
    this.memory = new Memory();
    this.runner = new ToolRunner();
    this.env    = null;
    this.onLog  = null;   // callback(type, msg)
    this.onState= null;   // callback(state)  'thinking'|'tool'|'done'|'error'
    this.onPartialResponse = null; // streaming text cb
  }

  async init() {
    this.env = await window.aatrox.tools.getEnvInfo();
    this.memory.setSystemPrompt(buildSystemPrompt(this.env));
    this.log('ok', `AATROX inicializado. Usuário: ${this.env.username}`);
  }

  log(type, msg) { this.onLog?.(type, msg); }
  setState(s)    { this.onState?.(s); }

  // ── Main entry point ─────────────────────────────────────
  async run(userInput) {
    this.memory.addUser(userInput);
    this.setState('thinking');
    this.log('', `> ${userInput}`);

    let loopCount = 0;
    const MAX_LOOPS = 8; // prevent infinite tool loops

    while (loopCount++ < MAX_LOOPS) {
      const messages = this.memory.getMessages();
      const rawResp  = await this.callOllama(messages);

      if (!rawResp) { this.setState('error'); return 'Erro ao contactar Ollama.'; }

      // ── Parse tool calls ──────────────────────────────
      const toolCalls = this.parseToolCalls(rawResp);

      if (toolCalls.length === 0) {
        // No tool calls → final response
        const clean = this.stripToolTags(rawResp);
        this.memory.addAssistant(clean);
        this.setState('done');
        return clean;
      }

      // ── Execute tools ─────────────────────────────────
      this.setState('tool');
      let toolResultsText = '';

      for (const call of toolCalls) {
        this.log('tool', `⚙ ${call.tool}(${JSON.stringify(call.args)})`);
        try {
          const result = await this.runner.execute(call.tool, call.args);
          const resultStr = JSON.stringify(result, null, 2);
          this.log('ok', `✓ ${call.tool} → ${resultStr.slice(0, 120)}`);
          toolResultsText += `\n[Tool: ${call.tool}]\nResult: ${resultStr}\n`;
        } catch(e) {
          this.log('err', `✗ ${call.tool} → ${e.message}`);
          toolResultsText += `\n[Tool: ${call.tool}]\nError: ${e.message}\n`;
        }
      }

      // Add tool results back to context and loop
      const assistantMsg = this.stripToolTags(rawResp) + toolResultsText;
      this.memory.addAssistant(assistantMsg);
      this.memory.addUser('[Continue based on the tool results above. Give the final response in Portuguese.]');
    }

    this.setState('error');
    return 'Não consegui completar a tarefa após várias tentativas.';
  }

  // ── Call Ollama API (streaming) ───────────────────────
  async callOllama(messages) {
    const url = `${this.cfg.ollama.host}/api/chat`;
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model:    this.cfg.ollama.model,
          messages,
          stream:   true,
          options: {
            temperature:    this.cfg.ollama.temperature,
            num_ctx:        this.cfg.ollama.context_length,
          }
        }),
      });

      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

      const reader = resp.body.getReader();
      const dec    = new TextDecoder();
      let full     = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = dec.decode(value).split('\n').filter(Boolean);
        for (const line of lines) {
          try {
            const j = JSON.parse(line);
            if (j.message?.content) {
              full += j.message.content;
              this.onPartialResponse?.(j.message.content);
            }
          } catch {}
        }
      }
      return full;
    } catch(e) {
      this.log('err', `Ollama error: ${e.message}`);
      return null;
    }
  }

  // ── Parse <tool_call> blocks from LLM response ────────
  parseToolCalls(text) {
    const calls = [];
    const re = /<tool_call>([\s\S]*?)<\/tool_call>/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      try {
        const parsed = JSON.parse(m[1].trim());
        if (parsed.tool && parsed.args !== undefined) calls.push(parsed);
      } catch {}
    }
    return calls;
  }

  stripToolTags(text) {
    return text.replace(/<tool_call>[\s\S]*?<\/tool_call>/g, '').trim();
  }
}
