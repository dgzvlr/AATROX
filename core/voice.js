// ═══════════════════════════════════════════════════════════
//  AATROX — Voice Engine
//  STT via Web Speech API + TTS via SpeechSynthesis
// ═══════════════════════════════════════════════════════════

export class VoiceEngine {
  constructor(config) {
    this.cfg          = config.voice;
    this.recognition  = null;
    this.synth        = window.speechSynthesis;
    this.isListening  = false;
    this.isSpeaking   = false;
    this.voices       = [];

    // Callbacks
    this.onStart      = null;
    this.onResult     = null;   // (finalText) => {}
    this.onInterim    = null;   // (interimText) => {}
    this.onEnd        = null;
    this.onError      = null;
    this.onSpeakStart = null;
    this.onSpeakEnd   = null;
  }

  // ── Init ─────────────────────────────────────────────────
  init() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { console.warn('[Voice] SpeechRecognition not available'); return false; }

    this.recognition = new SR();
    this.recognition.lang            = this.cfg.lang;
    this.recognition.interimResults  = true;
    this.recognition.continuous      = false;
    this.recognition.maxAlternatives = 1;

    this.recognition.onstart  = () => { this.isListening = true;  this.onStart?.(); };
    this.recognition.onend    = () => { this.isListening = false; this.onEnd?.(); };
    this.recognition.onerror  = e  => { this.isListening = false; this.onError?.(e.error); };

    this.recognition.onresult = e => {
      const last = e.results[e.results.length - 1];
      const text = last[0].transcript.trim();

      if (last.isFinal) {
        this.onResult?.(text);
      } else {
        this.onInterim?.(text);
      }
    };

    // Load TTS voices
    this.synth.onvoiceschanged = () => { this.voices = this.synth.getVoices(); };
    this.voices = this.synth.getVoices();

    return true;
  }

  // ── STT ──────────────────────────────────────────────────
  startListening() {
    if (!this.recognition) return;
    if (this.isListening)  { this.stopListening(); return; }
    if (this.isSpeaking)   { this.synth.cancel(); }
    try { this.recognition.start(); } catch {}
  }

  stopListening() {
    if (this.recognition && this.isListening) {
      try { this.recognition.stop(); } catch {}
    }
  }

  // ── TTS ──────────────────────────────────────────────────
  speak(text) {
    if (!this.cfg.tts_enabled || !text) return;
    this.synth.cancel();

    const utt     = new SpeechSynthesisUtterance(text);
    utt.lang      = this.cfg.lang;
    utt.rate      = this.cfg.tts_rate;
    utt.pitch     = this.cfg.tts_pitch;
    utt.volume    = this.cfg.tts_volume;

    // Prefer a Portuguese voice if available
    const ptVoice = this.voices.find(v => v.lang.startsWith('pt'));
    if (ptVoice) utt.voice = ptVoice;

    utt.onstart = () => { this.isSpeaking = true;  this.onSpeakStart?.(); };
    utt.onend   = () => { this.isSpeaking = false; this.onSpeakEnd?.(); };

    this.synth.speak(utt);
  }

  stopSpeaking() { this.synth.cancel(); this.isSpeaking = false; }

  // ── Wake word check ───────────────────────────────────────
  hasWakeWord(text) {
    return text.toLowerCase().includes(this.cfg.wake_word.toLowerCase());
  }

  stripWakeWord(text) {
    return text.replace(new RegExp(this.cfg.wake_word, 'gi'), '').trim();
  }
}
