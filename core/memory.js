// ═══════════════════════════════════════════════════════════
//  AATROX — Memory
//  Manages conversation history with context window limit
// ═══════════════════════════════════════════════════════════

export class Memory {
  constructor(maxMessages = 40) {
    this.systemPrompt = '';
    this.messages     = [];
    this.maxMessages  = maxMessages;
  }

  setSystemPrompt(prompt) { this.systemPrompt = prompt; }

  addUser(content)      { this._add('user',      content); }
  addAssistant(content) { this._add('assistant', content); }

  _add(role, content) {
    this.messages.push({ role, content });
    // Trim old messages but always keep the last N
    if (this.messages.length > this.maxMessages) {
      this.messages = this.messages.slice(-this.maxMessages);
    }
  }

  getMessages() {
    return [
      { role: 'system', content: this.systemPrompt },
      ...this.messages,
    ];
  }

  clear() { this.messages = []; }

  // Save/load from localStorage for persistence
  save() {
    try {
      localStorage.setItem('aatrox_memory', JSON.stringify(this.messages));
    } catch {}
  }

  load() {
    try {
      const raw = localStorage.getItem('aatrox_memory');
      if (raw) this.messages = JSON.parse(raw);
    } catch {}
  }

  getSummary() {
    return `${this.messages.length} mensagens no contexto`;
  }
}
