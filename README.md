# ⚡ AATROX — AI Desktop Assistant

Interface holográfica com IA local (Ollama) + acesso total ao Windows.

---

## 🚀 Requisitos

- **Node.js** v18+ → https://nodejs.org
- **Ollama** instalado e rodando → https://ollama.ai
- **Modelo baixado**: `ollama pull llama3.2`

---

## ⚡ Instalação

```bash
# 1. Entre na pasta
cd aatrox

# 2. Instale dependências
npm install

# 3. Certifique-se que o Ollama está rodando
ollama serve

# 4. Inicie o AATROX
npm start
```

---

## 🎮 Como usar

| Ação | Como |
|---|---|
| **Ativar** | `Ctrl+Space` ou clique no microfone |
| **Falar** | Clique no microfone e fale |
| **Digitar** | Use o campo de texto na parte inferior |
| **Parar fala** | Clique no microfone enquanto fala |
| **Limpar histórico** | Botão ⌫ |
| **Minimizar na bandeja** | Botão ▾ ou fechar janela |
| **Sair** | Botão ✕ ou menu da bandeja → Sair |

---

## 💬 Exemplos de comandos

```
"Abre o VS Code"
"Cria um arquivo chamado notas.txt na área de trabalho com o conteúdo: reunião amanhã às 10h"
"Lista os arquivos da minha pasta Downloads"
"Pesquisa na web sobre previsão do tempo em São Paulo"
"Qual o meu nome de usuário e onde está minha pasta de documentos?"
"Abre o site github.com"
"Copia o texto 'olá mundo' para a área de transferência"
"Tira um screenshot da tela"
"Executa o comando: dir C:\Users"
"Lê o conteúdo do arquivo C:\Users\SeuNome\notas.txt"
```

---

## ⚙️ Configuração (`config.json`)

```json
{
  "ollama": {
    "model": "llama3.2",      ← Troque pelo modelo que você tem
    "temperature": 0.7
  },
  "voice": {
    "lang": "pt-BR",          ← Idioma do reconhecimento
    "tts_enabled": true,      ← Falar respostas em voz
    "wake_word": "aatrox"
  },
  "hotkey": "Control+Space",  ← Atalho global
  "confirm_destructive": true ← Pede confirmação antes de deletar
}
```

### Outros modelos Ollama

```bash
ollama pull llama3.1:8b    # Mais capaz, mais lento
ollama pull qwen2.5:14b    # Excelente para tarefas complexas
ollama pull mistral        # Alternativa rápida
```

Depois edite `config.json`:
```json
"model": "llama3.1:8b"
```

---

## 📁 Estrutura

```
aatrox/
├── main.js              ← Electron (janela, IPC, ferramentas do sistema)
├── preload.js           ← Bridge segura
├── config.json          ← Configurações
├── aatrox_actions.log   ← Log de ações (criado automaticamente)
├── core/
│   ├── agent.js         ← Cérebro (Ollama + tool calling)
│   ├── tools.js         ← Roteador de ferramentas
│   ├── memory.js        ← Histórico de conversa
│   └── voice.js         ← STT + TTS
└── src/
    ├── index.html
    ├── style.css
    └── renderer.js      ← Interface + orquestração
```

---

## 🔧 Ferramentas disponíveis

| Ferramenta | O que faz |
|---|---|
| `shell` | Executa PowerShell/cmd |
| `readFile` | Lê arquivo |
| `writeFile` | Cria/edita arquivo |
| `appendFile` | Adiciona ao arquivo |
| `deleteFile` | Deleta (pede confirmação) |
| `listDir` | Lista diretório |
| `moveFile` | Move/renomeia |
| `openApp` | Abre programa |
| `openUrl` | Abre URL no browser |
| `openFile` | Abre com app padrão |
| `getClipboard` | Lê área de transferência |
| `setClipboard` | Escreve na área de transferência |
| `searchWeb` | Busca no DuckDuckGo |
| `fetchWeb` | Lê conteúdo de uma página |
| `getEnvInfo` | Info do sistema |
| `screenshot` | Captura a tela |

---

## ⚠️ Segurança

- Ações destrutivas (deletar arquivos/pastas) abrem uma caixa de confirmação
- Todas as ações ficam registradas em `aatrox_actions.log`
- Para desabilitar confirmações: `"confirm_destructive": false` no config

---

> AATROX roda 100% local. Nenhum dado sai da sua máquina.
